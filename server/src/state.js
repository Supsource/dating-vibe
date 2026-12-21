import { ageFromDate } from "../../utils/onboarding.ts";
import { compareTaste } from "../../utils/compatibility.ts";
import { tastes } from "./tastes.js";
import { requireThat } from "./validation.js";
export async function saveProfile(tx, uid, profile) {
  const existing = await tx.query(
    "select profile from giggle.profiles where uid=$1 for update",
    [uid],
  );
  const details = existing.rows[0]?.profile.onboarding ?? profile.onboarding;
  if (details) {
    const age = ageFromDate(details.birthDate);
    requireThat(
      age !== null && age >= 18 && age <= 100,
      400,
      "Enter a valid date of birth for ages 18–100.",
    );
    profile.age = String(age);
    profile.onboarding = details;
  }
  const ids = [...profile.photos, ...(profile.voice ? [profile.voice] : [])];
  if (ids.length) {
    const media = await tx.query(
      "select id,kind from giggle.media where owner=$1 and id=any($2::uuid[])",
      [uid, ids],
    );
    requireThat(
      media.rows.length === ids.length &&
        media.rows.every(
          (m) => m.kind === (profile.voice === m.id ? "voice" : "photo"),
        ),
      400,
      "Media unavailable",
    );
  }
  await tx.query(
    "insert into giggle.profiles(uid,profile) values($1,$2) on conflict(uid) do update set profile=$2, visible=case when giggle.profiles.profile ? 'pending' then true else giggle.profiles.visible end",
    [uid, profile],
  );
}
export async function snapshot(tx, uid, storage) {
  const {
    rows: [me],
  } = await tx.query(
    `update giggle.profiles set seen=now() where uid=$1 returning (select coalesce(sum(1+edits),0)::int from giggle.memes where asset is not null) as catalog,profile,preferences,alerts,visible,activity,coalesce(queued>now()-interval '2 minutes',false) as searching`,
    [uid],
  );
  if (!me || me.profile.pending) return { profile: null };
  const hydrate = async ({ onboarding, ...p }) => ({
    ...p,
    ...(onboarding ? { age: String(ageFromDate(onboarding.birthDate)) } : {}),
    photos: await Promise.all(p.photos.map((id) => storage.url(id))),
    voice: p.voice ? await storage.url(p.voice) : "",
  });
  const { rows: history } = await tx.query(
    'select meme as id,liked as "like" from giggle.reactions join giggle.memes on meme=id where uid=$1 and asset is not null and not removed order by seq',
    [uid],
  );
  const { rows: rooms } = await tx.query(
    `
 select p.uid,r.id,r.blind,r.ended,r.reveal_a and r.reveal_b as revealed,
 case when r.a=$1 then r.reveal_a else r.reveal_b end as requested,
 p.profile,p.activity and p.seen>now()-interval '45 seconds' as online,
 mine.blocked,mine.report,
 array(select meme from giggle.reactions join giggle.memes on meme=giggle.memes.id where uid=p.uid and liked and asset is not null and not removed) as likes
 from giggle.rooms r join giggle.profiles p on p.uid=case when r.a=$1 then r.b else r.a end
 left join giggle.safety mine on mine.room=r.id and mine.actor=$1
 where $1 in(r.a,r.b) and (mine.blocked or (not r.ended and not exists(select from giggle.safety where room=r.id and blocked)))
 order by r.id desc`,
    [uid],
  );
  const result = {
    ...me,
    categories: me.profile.onboarding?.categories ?? [],
    profile: await hydrate(me.profile),
    media: { photos: me.profile.photos, voice: me.profile.voice },
    history,
    rooms: [],
    blocked: [],
    reports: {},
  };
  const profiles = rooms.length
    ? await tastes(tx, [
        uid,
        ...rooms.filter((r) => !r.blocked).map((r) => r.uid),
      ])
    : null;
  const myLikes = history.filter((h) => h.like).map((h) => h.id);
  for (const r of rooms) {
    if (r.report) result.reports[r.id] = r.report;
    if (r.blocked) {
      result.blocked.push(r.id);
      continue;
    }
    const hidden = r.blind && !r.revealed;
    const peerLikes = new Set(r.likes);
    const common = myLikes.filter((i) => peerLikes.has(i));
    const { score, tags } = compareTaste(
      profiles.get(uid),
      profiles.get(r.uid),
    );
    const { rows: messages } = await tx.query(
      `select m.id,m.sender=$1 as mine,m.body as text,m.meme,m.reply,m.sent,m.seen,m.attachment,f.kind,
 m.reactions->>($1::uuid::text) as "myReaction",m.reactions->>($3::uuid::text) as "theirReaction",
 case when q.id is not null then json_build_object('id',q.id,'mine',q.sender=$1,'text',left(q.body,120)) end as quote
 from giggle.messages m left join giggle.media f on m.attachment=f.id left join giggle.messages q on m.quoted=q.id and q.room=m.room where m.room=$2 order by m.id desc limit 100`,
      [uid, r.id, r.uid],
    );
    for (const m of messages) {
      if (m.attachment) m.attachment = await storage.url(m.attachment);
      if (m.meme === null) delete m.meme;
      if (!m.reply) delete m.reply;
      else if (m.reply.kind === "photo") {
        // Do not keep disclosing a photo after its owner removes it.
        const index = (m.mine ? r.profile : me.profile).photos.indexOf(
          m.reply.asset,
        );
        m.reply = index < 0 ? undefined : { kind: "photo", index };
      }
    }
    result.rooms.push({
      id: r.id,
      blind: r.blind,
      revealed: r.revealed,
      requested: r.requested,
      common,
      score,
      tags,
      online: !hidden && me.activity && r.online,
      profile: hidden ? null : await hydrate(r.profile),
      messages: messages.reverse(),
    });
  }
  return result;
}
