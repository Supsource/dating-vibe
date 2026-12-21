import { readFile } from "node:fs/promises";
import pg from "pg";
export const migration = () =>
  readFile(
    new URL(
      "../../supabase/migrations/202612190001_giggle.sql",
      import.meta.url,
    ),
    "utf8",
  );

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
