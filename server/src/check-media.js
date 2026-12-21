import { randomUUID } from "node:crypto";
import { s3Store } from "./media.js";
const storage = s3Store(process.env.S3_BUCKET, process.env.AWS_REGION);
const id = "check-" + randomUUID();
const payload = Buffer.from(randomUUID());
try {
  await storage.put(id, payload, "application/octet-stream");
  const signed = await storage.url(id);
  const privateUrl = new URL(signed);
  privateUrl.search = "";
  const publicRead = await fetch(privateUrl);
  if (publicRead.status !== 403)
    throw Error("Unexpected unsigned read status " + publicRead.status);
  const read = await fetch(signed);
  if (!read.ok || !Buffer.from(await read.arrayBuffer()).equals(payload))
    throw Error("Signed read failed");
  console.log("Unsigned read denied and signed read verified");
} finally {
  await storage.remove(id);
}
const removed = await fetch(await storage.url(id));
if (![403, 404].includes(removed.status)) throw Error("Object still readable");
console.log("Test object removed");
