import Fastify from "fastify";
import { registerLibrary } from "./library.js";
import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { publish } from "./upload.js";
import { sandbox } from "../server/src/sandbox.js";
test("empty feed to uploaded cards to different-image match", async (t) => {
  let db, store;
  const app = await sandbox(undefined, undefined, false, (d, s) => {
    db = d;
    store = s;
  });
  t.after(() => app.close());
  async function call(user, path, payload) {
    const r = await app.inject({
      url: "/v1/" + path,
      headers: { authorization: "Bearer " + user },
      payload,
      method: payload ? "POST" : "GET",
    });
    assert.equal(r.statusCode, 200);
    return r.json();
  }
  assert.deepEqual(await call("alice", "catalog"), []);
  const ids = [];
  for (const background of ["red", "green", "blue", "white"]) {
    const bytes = await sharp({
      create: { width: 100, height: 150, channels: 3, background },
    })
      .png()
      .toBuffer();
    const send = () =>
      publish(db, store, bytes, { tags: "Dating,Pets", title: background });
    ids.push((await send()).id);
    await assert.rejects(send, /already/);
  }
  const cards = await call("alice", "catalog");
  assert.deepEqual(
    cards.map((m) => m.id),
    ids,
  );
  assert.ok(cards.every((m) => m.image.startsWith("data:image/webp")));
  for (const [i, meme] of ids.entries())
    await call(i < 2 ? "alice" : "bob", "reactions", { meme, like: true });
  const result = await call("alice", "state");
  assert.equal(result.catalog, 4);
  assert.equal(result.rooms[0].score, 75);
  assert.equal(result.rooms[0].profile.name, "Bob");
  const panel = Fastify();
  registerLibrary(panel, db, store);
  t.after(() => panel.close());
  const change = (method, edits, tags) =>
    panel.inject({ method, url: "/memes/" + ids[0], payload: { edits, tags } });
  assert.equal((await change("PATCH", 0, ["Pets", "Pets"])).statusCode, 400);
  assert.equal((await change("PATCH", 0, ["Pets", "Dating"])).statusCode, 200);
  assert.deepEqual((await call("alice", "catalog"))[0].tags, [
    "Pets",
    "Dating",
  ]);
  assert.equal((await change("DELETE", 0)).statusCode, 409);
  assert.equal((await change("DELETE", 1)).statusCode, 200);
  assert.equal((await call("alice", "catalog")).length, 3);
  assert.equal((await call("alice", "state")).catalog, 6);
  assert.ok((await panel.inject("/memes")).json().some((m) => m.removed));
  assert.equal((await change("PUT", 2)).statusCode, 200);
  assert.equal((await call("alice", "catalog")).length, 4);
});
