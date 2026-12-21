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
console.log(
  await app.listen({
    host: env.HOST || "127.0.0.1",
    port: Number(env.PORT || 4000),
  }),
);
