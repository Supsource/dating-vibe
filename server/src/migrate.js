import { migration, postgres } from "./db.js";
const db = postgres(process.env.DATABASE_URL);
try {
  const sql = await migration();
  await db.transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(777008)");
    const { rows } = await tx.query(
      "select to_regclass('giggle.profiles') as installed",
    );
    if (!rows[0].installed) await tx.query(sql);
  });
  console.log("Giggle schema ready");
} finally {
  await db.close();
}
