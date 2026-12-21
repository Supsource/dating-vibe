import sharp from "sharp";
import { randomUUID, createHash } from "node:crypto";
import { categories } from "../utils/onboarding.ts";
export const limit = 12 * 1024 * 1024;
function reject(message, statusCode = 400) {
  throw Object.assign(new Error(message), { statusCode });
}
export async function publish(db, storage, bytes, { tags, title }) {
  const pair = tags?.split(",") ?? [];
  if (
    pair.length !== 2 ||
    new Set(pair).size !== 2 ||
    pair.some((t) => !categories.includes(t))
  )
    reject("Select two different categories.");
  if (!title?.trim() || title.length > 100)
    reject("Enter a short image description.");
  if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > limit)
    reject("Choose an image under 12 MB.");
  let image;
  try {
    const input = sharp(bytes, { limitInputPixels: 40000000, failOn: "error" });
    const meta = await input.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format) || meta.pages > 1)
      throw Error();
    image = await input
      .rotate()
      .resize(1080, 1350, { fit: "contain", background: "#fff" })
      .flatten({ background: "#fff" })
      .webp({ quality: 92 })
      .toBuffer();
  } catch {
    reject("Choose a valid JPG, PNG or static WebP under 40 megapixels.");
  }
  const digest = createHash("sha256").update(image).digest("hex"),
    asset = randomUUID();
  const duplicate = () => reject("This image is already in the feed.", 409);
  if (
    (
      await db.transaction((tx) =>
        tx.query("select id from giggle.memes where digest=$1", [digest]),
      )
    ).rows.length
  )
    duplicate();
  await storage.put(asset, image, "image/webp");
  try {
    const { rows } = await db.transaction((tx) =>
      tx.query(
        "insert into giggle.memes(caption,tags,asset,digest,published) values($1,$2,$3,$4,now()) returning id",
        [title.trim(), pair, asset, digest],
      ),
    );
    return rows[0];
  } catch (e) {
    await storage.remove(asset);
    if (e.code === "23505") duplicate();
    throw e;
  }
}
