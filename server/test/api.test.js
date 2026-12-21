import { streamChat } from "../src/stream.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { sandbox } from "../src/sandbox.js";
async function setup(t, stream, onboardingUser) {
  const app = await sandbox(stream, onboardingUser, true);
  t.after(() => app.close());
  return async (
    user,
    path = "/state",
    payload,
    method = payload === undefined ? "GET" : "POST",
    expected = 200,
  ) => {
    const headers = { authorization: "Bearer " + user };
    if (Buffer.isBuffer(payload))
      headers["content-type"] = "application/octet-stream";
    const res = await app.inject({
      url: "/v1" + path,
      method,
      headers,
      payload,
    });
    assert.equal(res.statusCode, expected, path + " " + res.body.slice(0, 140));
    return res.json();
  };
}
test("mutual matching, access boundaries, shared memes and safety", async (t) => {
  const call = await setup(t);
  await call("fake", "/state", undefined, "GET", 401);
  for (const user of ["alice", "bob"])
    for (const meme of [0, 1])
      await call(user, "/reactions", { meme, like: true });
  const {
    rooms: [r],
  } = await call("alice");
  assert.equal(r.profile.name, "Bob");
  const path = "/rooms/" + r.id;
  await call("carol", path + "/messages", { text: "oops" }, "POST", 404);
  await call(
    "alice",
    path + "/messages",
    { text: "meme", meme: 3 },
    "POST",
    403,
  );
  await call("alice", path + "/messages", {
    text: "hello",
    reply: { kind: "prompt", item: r.profile.answers[0] },
  });
  assert.equal((await call("bob")).rooms[0].messages[0].mine, false);
  await call("bob", path + "/read", {});
  await call("bob", "/reactions/latest", undefined, "DELETE");
  assert.equal((await call("alice")).rooms[0].messages[0].seen, true);
  await call("alice", path + "/safety", { blocked: true, report: "Spam" });
  assert.equal((await call("bob")).rooms.length, 0);
  await call("bob", path + "/messages", { text: "x" }, "POST", 404);
});
test("blind matches conceal identity until mutual reveal", async (t) => {
  const call = await setup(t);
  await call("alice", "/blind", {});
  const { room } = await call("bob", "/blind", {});
  const path = "/rooms/" + room;
  assert.equal((await call("bob")).rooms[0].profile, null);
  await call("alice", path + "/reveal", {});
  assert.equal((await call("bob")).rooms[0].profile, null);
  await call(
    "bob",
    path + "/messages",
    { text: "hey", reply: { kind: "photo", index: 0 } },
    "POST",
    403,
  );
  await call("bob", path + "/reveal", {});
  assert.equal((await call("alice")).rooms[0].profile.name, "Bob");
  await call("bob", path, undefined, "DELETE");
  assert.equal((await call("alice")).rooms.length, 0);
});
test("media ownership and profile validation", async (t) => {
  const call = await setup(t);
  const { profile } = await call("alice");
  const bytes = await readFile(
    new URL("../../assets/images/0.jpg", import.meta.url),
  );
  const { id } = await call("alice", "/media/photo", bytes);
  const update = { ...profile, photos: [id], voice: null };
  await call("bob", "/profile", update, "PUT", 400);
  await call("alice", "/profile", { ...update, age: "17" }, "PUT", 400);
  await call("alice", "/profile", update, "PUT");
  assert.equal((await call("alice")).media.photos[0], id);
  await call("alice", "/settings", { visible: false }, "PATCH");
  await call("alice", "/blind", {}, "POST", 409);
});
test("photo quotes follow the photo owner and disappear when removed", async (t) => {
  const call = await setup(t);
  const { profile } = await call("alice");
  const bytes = await readFile(
    new URL("../../assets/images/1.jpg", import.meta.url),
  );
  const { id } = await call("alice", "/media/photo", bytes);
  await call(
    "alice",
    "/profile",
    { ...profile, photos: [id], voice: null },
    "PUT",
  );
  for (const user of ["alice", "bob"])
    for (const meme of [0, 1])
      await call(user, "/reactions", { meme, like: true });
  const path = "/rooms/" + (await call("alice")).rooms[0].id;
  await call("bob", path + "/messages", {
    text: "Hi",
    reply: { kind: "photo", index: 0 },
  });
  for (const user of ["alice", "bob"])
    assert.deepEqual((await call(user)).rooms[0].messages[0].reply, {
      kind: "photo",
      index: 0,
    });
  await call("alice", "/profile", { ...profile, voice: null }, "PUT");
  assert.equal((await call("bob")).rooms[0].messages[0].reply, undefined);
});
test("queue cancellation, discovery and concurrent matching", async (t) => {
  const call = await setup(t);
  await call("alice", "/blind", {});
  await call("alice", "/blind", undefined, "DELETE");
  assert.equal((await call("bob", "/blind", {})).room, null);
  await call(
    "alice",
    "/settings",
    { preferences: { min: "35", max: "40", distance: "10" } },
    "PATCH",
  );
  assert.equal((await call("alice", "/blind", {})).room, null);
  await call(
    "alice",
    "/settings",
    { preferences: { min: "18", max: "40", distance: "10" } },
    "PATCH",
  );
  await Promise.all(["alice", "bob"].map((name) => call(name, "/blind", {})));
  assert.equal((await call("bob")).rooms.length, 1);
  assert.equal((await call("alice")).rooms.length, 1);
});
test("browser roles cannot read private data and runtime role has access", async (t) => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { migration } = await import("../src/db.js");
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    "create role anon;create role authenticated;create role giggle_api;create schema auth;create table auth.users(id uuid primary key);",
  );
  await db.exec(await migration());
  const doc = await readFile(new URL("../README.md", import.meta.url), "utf8");
  await db.exec(doc.split("```sql")[1].split("```")[0]);
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    await assert.rejects(
      db.query("select * from giggle.profiles"),
      /permission denied/,
    );
    await db.exec("reset role");
  }
  await db.exec(
    "insert into auth.users values('00000000-0000-4000-8000-000000000000');set role giggle_api;",
  );
  await db.exec(
    "insert into giggle.profiles(uid,profile) values('00000000-0000-4000-8000-000000000000','{}')",
  );
  assert.equal(
    (await db.query("select * from giggle.profiles")).rows.length,
    1,
  );
});

test("published cards support matching, sharing and undo", async (t) => {
  const call = await setup(t);
  const rows = await call("alice", "/catalog");
  assert.equal(rows.length, 12);
  assert.ok(rows.every((row) => row.id !== 23));
  await call("alice", "/reactions", { meme: 23, like: true }, "POST", 400);
  for (const user of ["alice", "bob"])
    for (const meme of [20, 10019])
      await call(user, "/reactions", { meme, like: true });
  const {
    rooms: [room],
  } = await call("alice");
  assert.equal(room.score, 75);
  await call("alice", "/rooms/" + room.id + "/messages", {
    text: "Shared a meme",
    meme: 10019,
  });
  assert.equal((await call("bob")).rooms[0].messages[0].meme, 10019);
  await call("alice", "/reactions", { meme: 10020, like: true }, "POST", 400);
  await call("alice", "/reactions/latest", undefined, "DELETE");
  assert.deepEqual((await call("alice")).history, [{ id: 20, like: true }]);
});

test("different cards match by category, disagreement lowers the score and undo restores it", async (t) => {
  const call = await setup(t);
  for (const meme of [20, 420])
    await call("alice", "/reactions", { meme, like: true });
  await call("bob", "/reactions", { meme: 820, like: true });
  assert.equal((await call("bob")).rooms.length, 0);
  await call("bob", "/reactions", { meme: 1220, like: true });
  const room = async (user) => (await call(user)).rooms[0];
  const initial = await room("alice");
  assert.deepEqual(initial.common, []);
  assert.deepEqual(initial.tags, ["Dating", "Delulu"]);
  assert.equal(initial.score, 75);
  assert.equal((await room("bob")).score, initial.score);
  await call("bob", "/reactions", { meme: 21, like: false });
  await call("alice", "/reactions", { meme: 421, like: true });
  const conflict = (await room("alice")).score;
  assert.ok(conflict < initial.score);
  await call("alice", "/reactions/latest", undefined, "DELETE");
  await call("alice", "/reactions", { meme: 421, like: false });
  assert.ok((await room("alice")).score > initial.score);
  await call("alice", "/reactions/latest", undefined, "DELETE");
  await call("bob", "/reactions/latest", undefined, "DELETE");
  assert.equal((await room("bob")).score, initial.score);
});

test("shared skips alone cannot qualify people with opposing tastes", async (t) => {
  const call = await setup(t);
  for (const user of ["alice", "bob"]) {
    for (const meme of [22, 422, 822])
      await call(user, "/reactions", { meme, like: false });
    for (const meme of [20, 420, 21, 421])
      await call(user, "/reactions", {
        meme,
        like: (meme % 2 === 0) === (user === "alice"),
      });
  }
  assert.equal((await call("alice")).rooms.length, 0);
});

test("the best category fit wins even when another candidate liked the exact cards", async (t) => {
  const call = await setup(t);
  await call("bob", "/settings", { visible: false }, "PATCH");
  for (const meme of [20, 420])
    await call("bob", "/reactions", { meme, like: true });
  for (const meme of [21, 22])
    await call("bob", "/reactions", { meme, like: false });
  for (const meme of [820, 1220])
    await call("carol", "/reactions", { meme, like: true });
  await call("bob", "/settings", { visible: true }, "PATCH");
  for (const meme of [20, 420])
    await call("alice", "/reactions", { meme, like: true });
  assert.equal((await call("alice")).rooms[0].profile.name, "Carol");
});

test("Stream sessions require active membership and use anonymous aliases", async (t) => {
  const sent = [],
    created = [],
    removed = [];
  const sdk = {
    upsertUsers: async () => {},
    generateUserToken: ({ user_id, validity_in_seconds }) => {
      assert.equal(validity_in_seconds, 900);
      return "test-" + user_id;
    },
    chat: {
      channel: (type, cid) => ({
        cid,
        getOrCreate: async (data) => created.push(data),
        sendMessage: async (data) => sent.push(data.message),
        delete: async () => removed.push(cid),
      }),
    },
  };
  const stream = streamChat(
    { STREAM_API_KEY: "test", STREAM_API_SECRET: "local-test" },
    sdk,
  );
  const call = await setup(t, stream);
  await call("alice", "/blind", {});
  const { room } = await call("bob", "/blind", {});
  const path = "/rooms/" + room;
  await call("carol", path + "/stream", {}, "POST", 404);
  assert.equal(created.length, 0);
  const a = await call("alice", path + "/stream", {});
  const b = await call("bob", path + "/stream", {});
  assert.notEqual(a.userId, b.userId);
  assert.equal(a.channelId, b.channelId);
  assert.equal(created.length, 1);
  assert.equal(created[0].data.members.length, 2);
  assert.equal(JSON.stringify(a).includes("local-test"), false);
  assert.equal(JSON.stringify(created).includes("00000000-0000"), false);
  await call(
    "alice",
    path + "/messages",
    { text: "Hello", meme: 5 },
    "POST",
    403,
  );
  assert.equal(sent.length, 0);
  await call("alice", path + "/messages", { text: "Hello" });
  assert.equal(sent[0].user_id, a.userId);
  assert.equal(sent[0].text, "Hello");
  await call("alice", path + "/safety", { blocked: true });
  assert.deepEqual(removed, [a.channelId]);
  await call("bob", path + "/stream", {}, "POST", 404);
});

test("chat attachments, scoped quotes and per-user reactions", async (t) => {
  const call = await setup(t);
  await call("alice", "/blind", {});
  const { room } = await call("bob", "/blind", {});
  const path = "/rooms/" + room;
  const { id: attachment } = await call(
    "alice",
    "/media/photo",
    await readFile(new URL("../../assets/images/0.jpg", import.meta.url)),
  );
  await call(
    "bob",
    path + "/messages",
    { text: "Photo", attachment },
    "POST",
    403,
  );
  const { id } = await call("alice", path + "/messages", {
    text: "Photo",
    attachment,
  });
  await call("bob", path + "/messages", { text: "Nice!", quoted: id });
  await call(
    "bob",
    path + "/messages",
    { text: "?", quoted: id + 42 },
    "POST",
    400,
  );
  await call("bob", path + "/reaction", { message: id, type: "heart" });
  await call(
    "carol",
    path + "/reaction",
    { message: id, type: "heart" },
    "POST",
    404,
  );
  const [photo, answer] = (await call("alice")).rooms[0].messages;
  assert.ok(photo.attachment.startsWith("data:image/"));
  assert.equal(photo.theirReaction, "heart");
  assert.deepEqual(answer.quote, { mine: true, text: "Photo", id });
  await call("bob", path + "/reaction", { message: id, type: null });
  assert.equal((await call("bob")).rooms[0].messages[0].myReaction, null);
});

test("onboarding draft stays hidden and private fields never reach matches", async (t) => {
  const call = await setup(t, undefined, "alice");
  const { profile } = await call("bob");
  await call("alice", "/profile/draft", {});
  assert.equal((await call("alice")).profile, null);
  await call("alice", "/blind", {}, "POST", 409);
  const { id } = await call(
    "alice",
    "/media/photo",
    await readFile(new URL("../../assets/images/0.jpg", import.meta.url)),
  );
  const details = {
    gender: "Woman",
    birthDate: "2000-05-21",
    phone: "+12025550123",
    categories: ["Pets"],
  };
  const payload = {
    ...profile,
    name: "Test Name",
    voice: null,
    photos: [id],
    onboarding: details,
  };
  await call(
    "alice",
    "/profile",
    { ...payload, onboarding: { ...details, birthDate: "2020-01-01" } },
    "PUT",
    400,
  );
  await call("alice", "/profile", payload, "PUT");
  const own = await call("alice");
  assert.equal(own.visible, true);
  assert.deepEqual(own.categories, ["Pets"]);
  assert.equal(own.profile.photos.length, 1);
  for (const u of ["alice", "bob"])
    for (const meme of [0, 1])
      await call(u, "/reactions", { meme, like: true });
  const peer = (await call("bob")).rooms[0].profile;
  assert.equal(peer.name, "Test Name");
  assert.equal(peer.onboarding, undefined);
  assert.ok(!JSON.stringify(peer).includes(details.phone));
});
