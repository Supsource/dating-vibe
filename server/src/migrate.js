import {
  libraryMigration,
  uploadsMigration,
  chatMigration,
  catalogMigration,
  migration,
  postgres,
} from "./db.js";
const db = postgres(process.env.DATABASE_URL);
try {
  const sql = await migration();
  await db.transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(777008)");
    const { rows } = await tx.query(
      "select to_regclass('giggle.profiles') as installed",
    );
    if (!rows[0].installed) await tx.query(sql);
    else if (
      !(await tx.query("select to_regclass('giggle.memes') as installed"))
        .rows[0].installed
    )
      await tx.query(await catalogMigration());
    if (
      !(
        await tx.query(
          "select 1 from information_schema.columns where table_schema='giggle' and table_name='messages' and column_name='attachment'",
        )
      ).rows.length
    )
      await tx.query(await chatMigration());
    if (
      !(await tx.query("select to_regclass('giggle.upload_ids') as installed"))
        .rows[0].installed
    )
      await tx.query(await uploadsMigration());
    if (
      !(
        await tx.query(
          "select from information_schema.columns where table_schema='giggle' and table_name='memes' and column_name='removed'",
        )
      ).rows.length
    )
      await tx.query(await libraryMigration());
  });
  console.log("Giggle schema ready");
} finally {
  await db.close();
}
