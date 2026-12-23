import { deliver } from "./stream.js";
import { compareTaste } from "../../utils/compatibility.ts";
import { tastes } from "./tastes.js";
import { requireThat } from "./validation.js";

// Serialize pair creation and undo so simultaneous likes and searches cannot
// create duplicate pairs or put one person in two blind conversations.
export const lock = (tx) => tx.query("select pg_advisory_xact_lock(777009)");
export async function pair(tx, uid, blind, cause = null) {
  const { rows } = await tx.query(
    `
 select other.uid
 from giggle.profiles me join giggle.profiles other on other.uid<>me.uid
 where me.uid=$1 and me.visible and other.visible
 and (me.profile->>'age')::int between (other.preferences->>'min')::int and (other.preferences->>'max')::int
 and (other.profile->>'age')::int between (me.preferences->>'min')::int and (me.preferences->>'max')::int
 and not exists(select from giggle.rooms where a=least(me.uid,other.uid) and b=greatest(me.uid,other.uid))
 and (not $2 or (other.queued>now()-interval '2 minutes' and not exists(
 select from giggle.rooms where blind and not ended and (a=other.uid or b=other.uid))))
 order by other.queued nulls last,other.uid`,
    [uid, blind],
  );
  if (!rows.length) return null;
  const profiles = await tastes(tx, [uid, ...rows.map((r) => r.uid)]);
  let peer = null,
    best = -1;
  for (const candidate of rows) {
    const { qualifies, score } = compareTaste(
      profiles.get(uid),
      profiles.get(candidate.uid),
    );
    if ((blind || qualifies) && score > best) {
      peer = candidate.uid;
      best = score;
    }
  }
  if (!peer) return null;
  const result = await tx.query(
    "insert into giggle.rooms(a,b,blind,cause) values(least($1::uuid,$2::uuid),greatest($1::uuid,$2::uuid),$3,$4) returning id",
    [uid, peer, blind, cause],
  );
  if (blind)
    await tx.query(
      "update giggle.profiles set queued=null where uid in ($1,$2)",
      [uid, peer],
    );
  return result.rows[0].id;
}
export async function search(tx, uid) {
  await lock(tx);
  const { rows } = await tx.query(
    "select id from giggle.rooms where blind and not ended and $1 in (a,b)",
    [uid],
  );
  if (rows.length) return { room: rows[0].id };
  const queued = await tx.query(
    "update giggle.profiles set queued=now() where uid=$1 and visible returning uid",
    [uid],
  );
  requireThat(queued.rows.length, 409, "Enable discovery first");
  return { room: await pair(tx, uid, true) };
}
export async function react(tx, uid, { meme, like }) {
  requireThat(
    (
      await tx.query(
        "select id from giggle.memes where id=$1 and asset is not null and not removed",
        [meme],
      )
    ).rows.length,
    400,
    "Meme unavailable",
  );
  await lock(tx);
  const { rows } = await tx.query(
    "insert into giggle.reactions(uid,meme,liked) values($1,$2,$3) on conflict do nothing returning seq",
    [uid, meme, like],
  );
  return {
    room: rows.length ? await pair(tx, uid, false, rows[0].seq) : null,
  };
}
export async function undo(tx, uid, stream, expected) {
  await lock(tx);
  const { rows } = await tx.query(
    "select seq,meme from giggle.reactions join giggle.memes on meme=id where asset is not null and not removed and uid=$1 order by seq desc limit 1",
    [uid],
  );
  if (!rows.length) return;
  requireThat(
    expected === undefined || rows[0].meme === expected,
    409,
    "Swipe history changed. Please try again.",
  );
  const seq = rows[0].seq;
  const removed = await tx.query(
    "delete from giggle.rooms r where cause=$1 and not exists(select from giggle.messages where room=r.id) and not exists(select from giggle.safety where room=r.id) returning *",
    [seq],
  );
  if (stream)
    for (const r of removed.rows) await deliver(() => stream.close(r));
  await tx.query("delete from giggle.reactions where seq=$1", [seq]);
}
export async function roomFor(tx, uid, id, moderation = false) {
  const { rows } = await tx.query(
    `select *,case when a=$1 then b else a end peer from giggle.rooms where id=$2 and $1 in(a,b) for update`,
    [uid, id],
  );
  const room = rows[0];
  requireThat(room, 404, "Conversation unavailable");
  if (!moderation) {
    const safety = await tx.query(
      "select from giggle.safety where room=$1 and blocked",
      [id],
    );
    requireThat(
      !room.ended && !safety.rows.length,
      404,
      "Conversation unavailable",
    );
  }
  return room;
}
export async function send(tx, uid, id, body) {
  const room = await roomFor(tx, uid, id);
  const { meme, reply, attachment, quoted } = body;
  if (quoted)
    requireThat(
      (
        await tx.query(
          "select id from giggle.messages where room=$1 and id=$2",
          [id, quoted],
        )
      ).rows.length,
      400,
      "Invalid reply",
    );
  if (attachment) {
    await tx.query("select uid from giggle.profiles where uid=$1 for update", [
      uid,
    ]);
    const { rows } = await tx.query(
      "select kind from giggle.media where owner=$1 and id=$2",
      [uid, attachment],
    );
    requireThat(rows.length, 403, "Attachment unavailable");
    body.kind = rows[0].kind;
    body.text = body.kind === "voice" ? "Voice note" : "Photo";
  }
  if (meme !== undefined) {
    const liked = await tx.query(
      "select from giggle.reactions join giggle.memes on meme=id where asset is not null and not removed and uid=$1 and meme=$2 and liked",
      [uid, meme],
    );
    requireThat(liked.rows.length, 403, "Only liked memes can be shared");
  }
  if (reply) {
    requireThat(
      !room.blind || (room.reveal_a && room.reveal_b),
      403,
      "Profiles are hidden",
    );
    const {
      rows: [{ profile }],
    } = await tx.query("select profile from giggle.profiles where uid=$1", [
      room.peer,
    ]);
    if (reply.kind === "photo") {
      requireThat(profile.photos[reply.index]);
      reply.asset = profile.photos[reply.index];
    } else
      requireThat(
        profile.answers.some(
          (p) =>
            p.answer === reply.item.answer &&
            p.question === reply.item.question,
        ),
      );
  }
  const { rows } = await tx.query(
    "insert into giggle.messages(room,sender,body,meme,reply,attachment,quoted) values($1,$2,$3,$4,$5,$6,$7) returning id",
    [
      id,
      uid,
      body.text,
      meme ?? null,
      reply ?? null,
      attachment ?? null,
      quoted ?? null,
    ],
  );
  return rows[0];
}
export async function moderate(tx, uid, id, { blocked, report }) {
  const room = await roomFor(tx, uid, id, true);
  await tx.query(
    `insert into giggle.safety(room,actor,blocked,report) values($1,$2,coalesce($3,false),$4)
 on conflict(room,actor) do update set blocked=coalesce($3,giggle.safety.blocked),report=coalesce($4,giggle.safety.report),updated=now()`,
    [id, uid, blocked ?? null, report ?? null],
  );
  if (blocked && room.blind)
    await tx.query("update giggle.rooms set ended=true where id=$1", [id]);
}
