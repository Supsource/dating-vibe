import { createHmac, randomInt, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireThat } from "./validation.js";

// Development codes are displayed on screen. They must never authenticate
// a real phone identity or select a user from unverified profile data.
export function developmentPhoneAuth(env) {
  if (env.NODE_ENV !== "development" || !env.GIGGLE_TEST_PHONE_SECRET) return;
  const derive = (value) =>
    createHmac("sha256", env.GIGGLE_TEST_PHONE_SECRET)
      .update(value)
      .digest("hex");
  return async (phone, signup) => {
    const { auth } = createClient(
      env.SUPABASE_URL,
      env.SUPABASE_PUBLISHABLE_KEY,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      },
    );
    const credentials = {
      email:
        "giggle-dev-" + derive("id:" + phone).slice(0, 36) + "@example.com",
      password: derive("test:" + phone) + "!2Q",
    };
    let result = await auth.signInWithPassword(credentials);
    if (result.error?.code === "invalid_credentials") {
      requireThat(
        signup,
        404,
        "No test account for this number. Choose Create account.",
      );
      result = await auth.signUp(credentials);
    }
    requireThat(
      result.data.session,
      503,
      "Test login unavailable. Please try again later.",
    );
    const { access_token, refresh_token } = result.data.session;
    return { access_token, refresh_token };
  };
}

export function phoneRoutes(app, authenticate) {
  const pending = new Map();
  const phone = z.string().regex(/^\+[1-9]\d{6,14}$/);
  const options = {
    config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
  };
  app.post("/v1/auth/otp", options, async (req, res) => {
    res.header("Cache-Control", "no-store");
    const number = phone.parse(req.body?.phone);
    if (!authenticate) return { sms: true };
    for (const [key, item] of pending)
      if (item.expires <= Date.now()) pending.delete(key);
    const code = String(randomInt(100000, 1000000)),
      challenge = randomUUID();
    pending.set(number, {
      code,
      challenge,
      attempts: 0,
      expires: Date.now() + 300000,
    });
    return { challenge, code };
  });
  if (!authenticate) return;
  app.post("/v1/auth/verify", options, async (req, res) => {
    res.header("Cache-Control", "no-store");
    const number = phone.parse(req.body?.phone);
    const item = pending.get(number);
    requireThat(
      item &&
        item.challenge === req.body.challenge &&
        item.expires > Date.now(),
      400,
      "Code expired. Request a new code.",
    );
    if (++item.attempts >= 5) pending.delete(number);
    requireThat(
      item.code === req.body.code,
      400,
      item.attempts >= 5 ? "Request a new code." : "Incorrect code. Try again.",
    );
    pending.delete(number);
    return authenticate(number, req.body.signup === true);
  });
}
