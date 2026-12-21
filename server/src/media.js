import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { fileTypeFromBuffer } from "file-type";
import { randomUUID } from "node:crypto";
import { requireThat } from "./validation.js";
export function s3Store(Bucket, region) {
  if (!Bucket || !region) throw Error("S3_BUCKET and AWS_REGION are required");
  const s3 = new S3Client({ region });
  const urls = new Map();
  const object = (id) => ({ Bucket, Key: "giggle/" + id });
  return {
    put: (id, Body, ContentType) =>
      s3.send(
        new PutObjectCommand({
          ...object(id),
          Body,
          ContentType,
          CacheControl: "private, no-store",
        }),
      ),
    // Keep playback stable across inbox refreshes, with one minute of headroom.
    async url(id, minLifetimeSeconds = 60) {
      const cached = urls.get(id);
      if (cached && cached.until > Date.now() + minLifetimeSeconds * 1000) return cached.url;
      const url = await getSignedUrl(s3, new GetObjectCommand(object(id)), {
        expiresIn: 300,
      });
      if (urls.size >= 2048) urls.delete(urls.keys().next().value);
      urls.set(id, { until: Date.now() + 300000, url });
      return url;
    },
    remove: (id) => s3.send(new DeleteObjectCommand(object(id))),
  };
}
export async function upload(db, storage, uid, kind, bytes) {
  requireThat(
    Buffer.isBuffer(bytes) && bytes.length > 32,
    415,
    "Media file required",
  );
  const type = await fileTypeFromBuffer(bytes).catch(() => null);
  const formats = {
    photo: [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/heic",
      "image/avif",
    ],
    voice: [
      "audio/mpeg",
      "audio/mp4",
      "audio/x-m4a",
      "audio/ogg",
      "audio/webm",
      "audio/wav",
      "audio/aac",
      "video/webm",
      "video/mp4",
    ],
  };
  requireThat(
    Object.hasOwn(formats, kind) && formats[kind].includes(type?.mime),
    415,
    "Unsupported media format",
  );
  const id = randomUUID();
  const mime =
    kind === "voice" ? type.mime.replace("video/", "audio/") : type.mime;
  await db.transaction(async (tx) => {
    const { rows } = await tx.query(
      "select uid from giggle.profiles where uid=$1 for update",
      [uid],
    );
    requireThat(rows.length, 409, "Create a profile first");
    const count = await tx.query(
      "select count(*) as n from giggle.media m where owner=$1 and not exists(select from giggle.messages where attachment=m.id)",
      [uid],
    );
    requireThat(+count.rows[0].n < 40, 429, "Media limit reached");
    await tx.query(
      "insert into giggle.media(id,owner,kind) values ($1,$2,$3)",
      [id, uid, kind],
    );
  });
  try {
    await storage.put(id, bytes, mime);
  } catch (e) {
    await db.transaction((tx) =>
      tx.query("delete from giggle.media where id=$1", [id]),
    );
    throw e;
  }
  return { id };
}
