import { StreamClient } from "@stream-io/node-sdk";
import { createHmac } from "node:crypto";

export function streamChat(env, sdk) {
  const { STREAM_API_KEY: key, STREAM_API_SECRET: secret } = env;
  if (!key && !secret) return null;
  if (!secret || !key) throw Error("Set both Stream server credentials");
  const client = sdk ?? new StreamClient(key, secret, { timeout: 10000 });
  const opaque = (value) =>
    createHmac("sha256", secret).update(value).digest("hex").slice(0, 40);
  const user = (room, uid) =>
    opaque(room.blind ? "blind:" + room.id + ":" + uid : "user:" + uid);
  const cid = (room) => opaque("room:" + room.id + ":" + room.a + ":" + room.b);
  const channel = (room) => client.chat.channel("messaging", cid(room));
  const active = new Set();
  async function open(room) {
    const ch = channel(room);
    if (!active.has(ch.cid)) {
      const ids = [user(room, room.a), user(room, room.b)];
      await client.upsertUsers(ids.map((id) => ({ id })));
      await ch.getOrCreate({
        data: {
          created_by_id: ids[0],
          members: ids.map((user_id) => ({ user_id })),
        },
      });
      if (active.size >= 1000) active.delete(active.values().next().value);
      active.add(ch.cid);
    }
    return ch;
  }
  return {
    async session(room, uid) {
      await open(room);
      const userId = user(room, uid);
      return {
        key,
        userId,
        channelId: cid(room),
        token: client.generateUserToken({
          user_id: userId,
          validity_in_seconds: 900,
        }),
      };
    },
    async react(room, uid, message, type, previous) {
      const id = opaque("message:" + room.id + ":" + message),
        user_id = user(room, uid);
      if (type)
        await client.chat.sendReaction({
          id,
          reaction: { type, user_id },
          enforce_unique: true,
          skip_push: true,
        });
      else if (previous)
        await client.chat.deleteReaction({ id, type: previous, user_id });
    },
    async publish(room, uid, id, body) {
      const ch = await open(room);
      await ch.sendMessage({
        message: {
          id: opaque("message:" + room.id + ":" + id),
          user_id: user(room, uid),
          text: body.text || "Shared a meme",
          quoted_message_id: body.quoted
            ? opaque("message:" + room.id + ":" + body.quoted)
            : undefined,
          attachments: body.attachment
            ? [
                {
                  type: body.kind === "voice" ? "voiceRecording" : "image",
                  custom: { giggle_media: body.attachment },
                },
              ]
            : undefined,
          custom: { meme: body.meme, reply_kind: body.reply?.kind },
        },
        skip_push: true,
      });
    },
    async close(room) {
      const ch = channel(room);
      active.delete(ch.cid);
      await ch.delete({ hard_delete: true });
    },
  };
}

// A failed external delivery must not roll back a saved message or a block.
export async function deliver(action) {
  try {
    await action();
  } catch {
    console.warn("Stream unavailable. Giggle chat is using database sync.");
  }
}
