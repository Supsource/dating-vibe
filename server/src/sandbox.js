import { PGlite } from "@electric-sql/pglite";
import { migration } from "./db.js";
import { build } from "./api.js";

// Test identities are isolated from the hosted entrypoint.
export async function sandbox(stream) {
  const db = new PGlite();
  const users = new Map(
    ["alice", "bob", "carol"].map((name, i) => [
      name,
      "00000000-0000-4000-8000-00000000000" + i,
    ]),
  );
  await db.exec(
    "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);",
  );
  await db.exec(await migration());
  for (const [name, id] of users) {
    await db.query("insert into auth.users values($1)", [id]);
    await db.query("insert into giggle.profiles(uid,profile) values($1,$2)", [
      id,
      {
        name: name[0].toUpperCase() + name.slice(1),
        age: "25",
        bio: "Tell me your best pun.",
        location: "Bengaluru",
        job: "",
        school: "",
        interests: "Live music",
        workplace: "",
        photos: [],
        voice: null,
        answers: [
          { question: "A hill I’ll die on", answer: "Cold pizza is better." },
        ],
      },
    ]);
  }
  const assets = new Map();
  const app = build({
    db,
    stream,
    verify: (token) => users.get(token),
    origins: [
      "http://localhost:8111",
      "http://127.0.0.1:8111",
      "http://localhost:8081",
      "http://127.0.0.1:8081",
    ],
    storage: {
      put: async (id, bytes, mime) =>
        assets.set(id, "data:" + mime + ";base64," + bytes.toString("base64")),
      url: async (id) => assets.get(id),
      remove: async (id) => assets.delete(id),
    },
  });
  app.addHook("onClose", () => db.close());
  return app;
}
