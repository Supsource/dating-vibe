import { postgres } from "./db.js";
import { s3Store } from "./media.js";

const storage = s3Store(process.env.S3_BUCKET, process.env.AWS_REGION);
const db = postgres(process.env.DATABASE_URL);
try {
  // Lock the owner before rechecking references. Profile updates take the
  // same lock, so an object cannot be attached while it is being reclaimed.
  const { rows } = await db.transaction((tx) =>
    tx.query(`
 select distinct m.owner from giggle.media m where m.created<now()-interval '1 day'`),
  );
  for (const { owner } of rows)
    await db.transaction(async (tx) => {
      const {
        rows: [user],
      } = await tx.query(
        "select profile from giggle.profiles where uid=$1 for update",
        [owner],
      );
      if (!user) return;
      const used = [...user.profile.photos, user.profile.voice].filter(Boolean);
      const { rows: stale } = await tx.query(
        "select id from giggle.media where owner=$1 and created<now()-interval '1 day' and not exists(select from giggle.messages where attachment=giggle.media.id) and not(id=any($2::uuid[]))",
        [owner, used],
      );
      for (const { id } of stale) {
        await storage.remove(id);
        await tx.query("delete from giggle.media where id=$1", [id]);
      }
    });
} finally {
  await db.close();
}
