import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { sandbox } from "../src/sandbox.js";
async function setup(t) {
  const app = await sandbox();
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

test("the full catalog is unique and supports matching, sharing and undo", async (t) => {
  const call = await setup(t);
  const rows = await call("alice", "/catalog");
  assert.equal(rows.length, 10000);
  const last = new Map();
  for (const [index, m] of rows.entries()) {
    assert.equal(m.id, index + 20);
    for (const line of [m.caption, m.punchline]) {
      if (last.has(line)) assert.ok(index - last.get(line) > 365);
      last.set(line, index);
    }
  }
  assert.equal(
    new Set(rows.map((m) => m.caption + "\n" + m.punchline)).size,
    10000,
  );
  for (const user of ["alice", "bob"])
    for (const meme of [20, 10019])
      await call(user, "/reactions", { meme, like: true });
  const {
    rooms: [room],
  } = await call("alice");
  assert.equal(room.score, 100);
  await call("alice", "/rooms/" + room.id + "/messages", {
    text: "Shared a meme",
    meme: 10019,
  });
  assert.equal((await call("bob")).rooms[0].messages[0].meme, 10019);
  await call("alice", "/reactions", { meme: 10020, like: true }, "POST", 400);
  await call("alice", "/reactions/latest", undefined, "DELETE");
  assert.deepEqual((await call("alice")).history, [{ id: 20, like: true }]);
});
