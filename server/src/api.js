import { phoneRoutes } from "./phone.js";
import { deliver } from "./stream.js";
import { gzipSync } from "node:zlib";
import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { ZodError } from "zod";
import * as v from "./validation.js";
import {
  roomFor,
  search,
  send,
  moderate,
  react,
  undo,
  lock,
} from "./dating.js";
import { saveProfile, snapshot } from "./state.js";
import { upload } from "./media.js";

export function build({
  db,
  verify,
  storage,
  stream,
  phoneAuth,
  origins = [],
}) {
  const app = Fastify({ bodyLimit: 32768, requestTimeout: 30000 });
  app.register(cors, {
    origin: origins,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  });
  app.register(rateLimit, { max: 180, timeWindow: "1 minute" });
  app.addContentTypeParser(
    "application/octet-stream",
    { parseAs: "buffer" },
    (_, body, done) => done(null, body),
  );
  app.setErrorHandler((e, req, res) => {
    const status =
      e.http || (e instanceof ZodError ? 400 : e.statusCode || 500);
    if (status >= 500) console.error("API failure", req.id, e.code || e.name);
    res.code(status).send({
      error: e.http
        ? e.message
        : status === 400
          ? "Check your input"
          : status === 429
            ? "Try again later"
            : status === 413
              ? "File too large"
              : "Request failed",
    });
  });
  phoneRoutes(app, phoneAuth);
  app.get("/health", async (_, reply) => {
    reply.header("X-Giggle-Service", "giggle-api");
    return { ok: true };
  });
  app.register(
    async (api) => {
      api.decorateRequest("uid", null);
      api.addHook("onRequest", async (req, res) => {
        res.header("Cache-Control", "private, no-store");
        const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
        req.uid = token && (await verify(token));
        v.requireThat(req.uid, 401, "Sign in required");
      });
      api.get("/catalog", async (req, res) => {
        const { rows } = await db.transaction((tx) =>
          tx.query(
            "select id,caption,tags,asset from giggle.memes where asset is not null and not removed order by id",
          ),
        );
        const text = JSON.stringify(
          await Promise.all(
            rows.map(async ({ asset, ...row }) => ({
              ...row,
              image: await storage.url(asset, 240),
            })),
          ),
        );
        res.type("application/json").header("Vary", "Accept-Encoding");
        if (/\bgzip\b/.test(req.headers["accept-encoding"] ?? ""))
          return res.header("Content-Encoding", "gzip").send(gzipSync(text));
        return res.send(text);
      });
      const route = (method, url, run) =>
        api.route({
          method,
          url,
          handler: async (req) => {
            const result = await db.transaction(async (tx) => {
              if (!["/state", "/profile", "/profile/draft"].includes(url)) {
                const existing = await tx.query(
                  "select uid from giggle.profiles where uid=$1 and not (profile ? 'pending')",
                  [req.uid],
                );
                v.requireThat(
                  existing.rows.length,
                  409,
                  "Create a profile first",
                );
              }
              return run(
                tx,
                req.uid,
                req.body,
                req.params.id ? v.roomId.parse(req.params.id) : null,
              );
            });
            return result ?? { ok: true };
          },
        });
      route("GET", "/state", (tx, uid) => snapshot(tx, uid, storage));
      // Reserve an invisible media owner before the first photo upload.
      route("POST", "/profile/draft", async (tx, uid) => {
        await tx.query(
          "insert into giggle.profiles(uid,profile,visible) values($1,$2,false) on conflict(uid) do nothing",
          [uid, { pending: true, photos: [], voice: null }],
        );
      });
      route("PUT", "/profile", (tx, uid, body) =>
        saveProfile(tx, uid, v.profile.parse(body)),
      );
      route("PATCH", "/settings", async (tx, uid, body) => {
        const s = v.settings.parse(body);
        await tx.query(
          "update giggle.profiles set preferences=coalesce($2,preferences),alerts=coalesce($3,alerts),visible=coalesce($4,visible),activity=coalesce($5,activity),queued=case when $4=false then null else queued end where uid=$1",
          [
            uid,
            s.preferences ?? null,
            s.alerts ?? null,
            s.visible ?? null,
            s.activity ?? null,
          ],
        );
      });
      api.post(
        "/media/:kind",
        {
          bodyLimit: 8 * 1024 * 1024,
          config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
        },
        (req) => upload(db, storage, req.uid, req.params.kind, req.body),
      );
      route("POST", "/reactions", (tx, uid, b) =>
        react(tx, uid, v.reaction.parse(b)),
      );
      route("DELETE", "/reactions/latest", (tx, uid, body) =>
        undo(tx, uid, stream, body?.meme),
      );
      route("POST", "/blind", search);
      route("DELETE", "/blind", async (tx, uid) => {
        await lock(tx);
        await tx.query("update giggle.profiles set queued=null where uid=$1", [
          uid,
        ]);
      });
      route("POST", "/rooms/:id/stream", async (tx, uid, b, id) => {
        const room = await roomFor(tx, uid, id);
        return stream ? stream.session(room, uid) : { enabled: false };
      });
      route("POST", "/rooms/:id/messages", async (tx, uid, b, id) => {
        const body = v.message.parse(b);
        const result = await send(tx, uid, id, body);
        if (stream) {
          const room = await roomFor(tx, uid, id);
          await deliver(() => stream.publish(room, uid, result.id, body));
        }
        return result;
      });
      route("POST", "/rooms/:id/reaction", async (tx, uid, b, id) => {
        const room = await roomFor(tx, uid, id);
        const message = v.roomId.parse(b?.message);
        const type = b?.type;
        v.requireThat(
          ["heart", "laugh", "fire", "wow", "sad", "like", null].includes(type),
        );
        const { rows } = await tx.query(
          "select reactions->>($3::uuid::text) as previous from giggle.messages where room=$1 and id=$2",
          [id, message, uid],
        );
        v.requireThat(rows.length, 404, "Message unavailable");
        await tx.query(
          "update giggle.messages set reactions=jsonb_strip_nulls(reactions||jsonb_build_object($2::text,$3::text)) where id=$1",
          [message, uid, type],
        );
        if (stream)
          await deliver(() =>
            stream.react(room, uid, message, type, rows[0].previous),
          );
      });
      route("POST", "/rooms/:id/read", async (tx, uid, b, id) => {
        await roomFor(tx, uid, id);
        await tx.query(
          "update giggle.messages set seen=true where room=$1 and sender<>$2 and not seen",
          [id, uid],
        );
      });
      route("POST", "/rooms/:id/reveal", async (tx, uid, b, id) => {
        const room = await roomFor(tx, uid, id);
        v.requireThat(room.blind);
        const { rows } = await tx.query(
          "update giggle.rooms set reveal_a=reveal_a or a=$1,reveal_b=reveal_b or b=$1 where id=$2 returning reveal_a and reveal_b as revealed",
          [uid, id],
        );
        return rows[0];
      });
      route("DELETE", "/rooms/:id", async (tx, uid, b, id) => {
        const room = await roomFor(tx, uid, id);
        if (stream) await deliver(() => stream.close(room));
        await tx.query("update giggle.rooms set ended=true where id=$1", [id]);
      });
      route("POST", "/rooms/:id/safety", async (tx, uid, b, id) => {
        const action = v.safety.parse(b);
        await moderate(tx, uid, id, action);
        if (stream && action.blocked) {
          const room = await roomFor(tx, uid, id, true);
          await deliver(() => stream.close(room));
        }
      });
    },
    { prefix: "/v1" },
  );
  return app;
}
