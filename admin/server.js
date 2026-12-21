import { registerLibrary } from "./library.js";
import Fastify from "fastify";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { postgres } from "../server/src/db.js";
import { s3Store } from "../server/src/media.js";
import { publish, limit } from "./upload.js";
const env = process.env;
const db = postgres(env.DATABASE_URL),
  storage = s3Store(env.S3_BUCKET, env.AWS_REGION);
const app = Fastify({ bodyLimit: limit });
const port = 4173;
const bundle = await build({
  entryPoints: ["main.jsx"],
  bundle: true,
  write: false,
  minify: true,
  jsx: "automatic",
});
const css = await readFile("style.css", "utf8");
app.addHook("onRequest", async (req, res) => {
  res
    .header("Cache-Control", "no-store")
    .header("X-Frame-Options", "DENY")
    .header(
      "Content-Security-Policy",
      "default-src 'self'; img-src 'self' blob: https://*.amazonaws.com; frame-ancestors 'none'; base-uri 'none'",
    );
  if (
    !["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host) ||
    (req.method !== "GET" &&
      (req.headers.origin !== "http://" + req.headers.host ||
        req.headers["x-giggle-admin"] !== "publish"))
  )
    return res.code(403).send({ error: "Open the local admin panel." });
});
app.setErrorHandler((e, req, res) => {
  const status = e.statusCode || 500;
  if (status >= 500) console.error("Admin request failed", e.code || e.name);
  res.code(status).send({
    error:
      status === 413
        ? "File exceeds 12 MB."
        : status < 500
          ? e.message
          : "Couldn’t reach storage or the catalog. Try again.",
  });
});
app.get("/", async (_, res) =>
  res
    .type("text/html")
    .send(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Giggle · Meme studio</title><link rel="stylesheet" href="/style.css"><div id="root"></div><script src="/app.js"></script></html>',
    ),
);
app.get("/style.css", async (_, r) => r.type("text/css").send(css));
app.get("/app.js", async (_, r) =>
  r.type("application/javascript").send(bundle.outputFiles[0].contents),
);
app.addContentTypeParser(
  "application/octet-stream",
  { parseAs: "buffer" },
  (_, b, done) => done(null, b),
);
app.post("/memes", (req) => publish(db, storage, req.body, req.query));
registerLibrary(app, db, storage);
app.addHook("onClose", () => db.close());
console.log(await app.listen({ host: "127.0.0.1", port }));
