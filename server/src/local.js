import { sandbox } from "./sandbox.js";
if (process.env.NODE_ENV === "production")
  throw Error("Sandbox disabled in production");
const app = await sandbox();
console.log(
  "Ephemeral local demo only",
  await app.listen({ host: "127.0.0.1", port: 4000 }),
);
