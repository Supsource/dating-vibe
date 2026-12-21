// IDs 0–19 predate the database catalog and only have tags in the app.
const legacy = [
  ["Relatable", "Dating"],
  ["Dating", "Sarcasm"],
  ["Absurd", "Dating"],
  ["Relatable", "Cringe"],
  ["Relatable", "Friends"],
  ["Sarcasm", "Work"],
  ["Dating", "Food"],
  ["Relatable", "Introvert"],
  ["Wholesome", "Dating"],
  ["Wholesome", "Friends"],
  ["Relatable", "Tech"],
  ["Brainrot", "Relatable"],
  ["Absurd", "Chaos"],
  ["Relatable", "Music"],
  ["Sarcasm", "Introvert"],
  ["Desi", "Food"],
  ["Food", "Dating"],
  ["Wholesome", "Pets"],
  ["Sarcasm", "Pets"],
  ["Relatable", "Chaos"],
];
// Aggregate inside Postgres. No individual skip history leaves the database.
export async function tastes(tx, ids) {
  const result = new Map(ids.map((id) => [id, new Map()]));
  const { rows } = await tx.query(
    `
 select r.uid,t.tag,count(*) filter(where liked)::int as likes,
 count(*) filter(where not liked)::int as skips
 from giggle.reactions r join giggle.memes m on m.id=r.meme
 cross join lateral unnest(coalesce(m.tags,array(select jsonb_array_elements_text($2::jsonb->m.id)))) t(tag)
 where m.asset is not null and not removed and r.uid=any($1::uuid[]) group by r.uid,t.tag`,
    [ids, JSON.stringify(legacy)],
  );
  for (const { uid, tag, likes, skips } of rows)
    result.get(uid).set(tag, { likes, skips });
  return result;
}
