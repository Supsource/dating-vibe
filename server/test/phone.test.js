import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import { phoneRoutes, developmentPhoneAuth } from "../src/phone.js";
test("test codes are phone-bound, replaced on resend and single use", async (t) => {
  const app = Fastify();
  t.after(() => app.close());
  app.setErrorHandler((e, req, res) => res.code(e.http || 500).send({}));
  phoneRoutes(app, async () => ({ ok: true }));
  const phone = "+12025550123";
  const post = (path, data = {}) =>
    app.inject({
      url: "/v1/auth/" + path,
      method: "POST",
      payload: { phone, ...data },
    });
  const first = (await post("otp")).json();
  const second = (await post("otp")).json();
  assert.match(second.code, /^\d{6}$/);
  assert.equal((await post("verify", first)).statusCode, 400);
  assert.equal(
    (await post("verify", { ...second, phone: "+12025550124" })).statusCode,
    400,
  );
  assert.equal((await post("verify", second)).statusCode, 200);
  assert.equal((await post("verify", second)).statusCode, 400);
  assert.equal(
    developmentPhoneAuth({
      NODE_ENV: "production",
      GIGGLE_TEST_PHONE_SECRET: "test",
    }),
    undefined,
  );
});
