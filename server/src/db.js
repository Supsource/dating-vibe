import { readFile } from "node:fs/promises";
import pg from "pg";
const sql = (name) =>
  readFile(
    new URL("../../supabase/migrations/" + name, import.meta.url),
    "utf8",
  );
export const catalogMigration = () => sql("202612210001_catalog.sql");
export const chatMigration = () => sql("202612220001_chat.sql");
export const libraryMigration = () => sql("202612240001_library.sql");
export const uploadsMigration = () => sql("202612230001_uploads.sql");
export const migration = async () =>
  (await sql("202612190001_giggle.sql")) +
  "\n" +
  (await catalogMigration()) +
  "\n" +
  (await chatMigration()) +
  "\n" +
  (await uploadsMigration()) +
  "\n" +
  (await libraryMigration());
export function postgres(url) {
  if (!url) throw Error("DATABASE_URL required");
  const pool = new pg.Pool({
    connectionString: url,
    max: 8,
    connectionTimeoutMillis: 8000,
  });
  return {
    async transaction(run) {
      const client = await pool.connect();
      try {
        await client.query("begin");
        const result = await run(client);
        await client.query("commit");
        return result;
      } catch (e) {
        await client.query("rollback");
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
