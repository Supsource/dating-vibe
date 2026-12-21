import { developmentPhoneAuth } from "./phone.js";
import { streamChat } from "./stream.js";
import { createClient } from "@supabase/supabase-js";
import { postgres } from "./db.js";
import { s3Store } from "./media.js";
import { build } from "./api.js";
const env = process.env;
const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const db = postgres(env.DATABASE_URL);
const app = build({
  db,
  stream: streamChat(env),
  phoneAuth: developmentPhoneAuth(env),
  origins: env.WEB_ORIGINS?.split(","),
  storage: s3Store(env.S3_BUCKET, env.AWS_REGION),
  verify: async (token) => {
    const { data, error } = await supabase.auth.getUser(token);
    return !error && data.user?.id;
  },
});
app.addHook("onClose", () => db.close());
for (const event of ["SIGINT", "SIGTERM"])
  process.once(event, () => app.close());
const host = env.HOST || "127.0.0.1";
const port = Number(env.PORT || 4000);
try {
  console.log(await app.listen({ host, port }));
} catch (error) {
  if (error.code !== "EADDRINUSE" || env.NODE_ENV === "production") throw error;
  await db.close();
  const address = host.includes(":") ? `[${host}]` : host;
  const url = `http://${address}:${port}`;
  const existing = await fetch(url + "/health", {
    redirect: "error",
    signal: AbortSignal.timeout(1500),
  }).catch(() => null);
  if (
    existing?.ok &&
    existing.headers.get("x-giggle-service") === "giggle-api" &&
    (await existing.json().catch(() => null))?.ok === true
  ) {
    console.log(`Giggle API is already running at ${url}`);
  } else {
    console.error(
      `Port ${port} is occupied. No healthy Giggle API detected at ${url}.`,
    );
    process.exitCode = 1;
  }
}
