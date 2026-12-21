import { createClient } from "@supabase/supabase-js";
import { base, connect, connection, disconnect, live, sandbox } from "./live";
import { useApp } from "./index";
const url = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const auth =
  live && !sandbox && url && key
    ? createClient(url, key, {
        auth: { persistSession: false, detectSessionInUrl: false },
      }).auth
    : null;
export type Challenge = { sms?: boolean; challenge?: string; code?: string };
async function post(path: string, body: object) {
  const res = await fetch(base + "/v1/auth/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Unable to verify number.");
  return data;
}
export async function requestCode(
  phone: string,
  signup: boolean,
): Promise<Challenge> {
  if (!auth) throw Error("Authentication unavailable.");
  const data = await post("otp", { phone });
  if (data.sms) {
    const { error } = await auth.signInWithOtp({
      phone,
      options: { shouldCreateUser: signup },
    });
    if (error) throw error;
  }
  return data;
}
export async function verifyCode(
  phone: string,
  signup: boolean,
  challenge: Challenge,
  code: string,
) {
  if (!auth) throw Error("Authentication unavailable.");
  const result = challenge.sms
    ? await auth.verifyOtp({ phone, token: code, type: "sms" })
    : await auth.setSession(
        await post("verify", {
          phone,
          signup,
          challenge: challenge.challenge,
          code,
        }),
      );
  if (result.error) throw result.error;
  if (!result.data.session) throw Error("Please request a new code.");
  await connect(
    result.data.session.user.id,
    async () => (await auth.getSession()).data.session?.access_token ?? "",
    useApp.setState,
  );
  const state = connection.getState();
  if (state.error) throw Error(state.error);
  return state.setup;
}
export async function logout() {
  disconnect();
  await auth?.signOut({ scope: "local" });
}
