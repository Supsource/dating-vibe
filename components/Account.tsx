import { useEffect, useState, PropsWithChildren } from "react";
import { TextInput, View, AppState } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { createClient } from "@supabase/supabase-js";
import {
  connect,
  connection,
  disconnect,
  live,
  sandbox,
  refresh,
  saveLiveProfile,
} from "@/store/live";
import { useApp } from "@/store";
import { Button, T, PrimaryButton, s, c } from "./ui";
import { FormScroll, scrollProps } from "./Viewport";
const url = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const auth =
  live && !sandbox && url && key
    ? createClient(url, key, {
        auth: { persistSession: false, detectSessionInUrl: false },
      }).auth
    : null;
export async function logout() {
  disconnect();
  if (auth) await auth.signOut({ scope: "local" });
}
export function Account({ children }: PropsWithChildren) {
  const { ready, setup, error } = connection();
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(""),
    [age, setAge] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!live || !ready) return;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, 4000);
    return () => clearInterval(timer);
  }, [ready]);
  async function login(identity: string) {
    if (busy) return;
    setNotice("");
    setBusy(true);
    connection.setState({ error: "" });
    try {
      if (setup) {
        await saveLiveProfile({
          name,
          age,
          school: "",
          job: "",
          workplace: "",
          location: "",
          interests: "",
          bio: "",
          answers: [],
          photos: [],
          voice: "",
        });
        return;
      }
      let feedKey = identity;
      if (!sandbox) {
        if (!auth) throw Error("Supabase configuration missing.");
        const credentials = { email: email.trim(), password };
        if (!credentials.email && !password.trim())
          throw Error("Enter your email and password.");
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(credentials.email))
          throw Error("Enter a valid email address.");
        if (!password.trim()) throw Error("Enter your password.");
        if (identity === "signup" && password.length < 6)
          throw Error("Choose a password with at least 6 characters.");
        const { data, error } =
          identity === "signup"
            ? await auth.signUp(credentials)
            : await auth.signInWithPassword(credentials);
        if (error?.code === "invalid_credentials")
          throw Error(
            "Email or password not recognized. If you’re new, choose Create account.",
          );
        if (error?.code === "email_not_confirmed")
          throw Error(
            "Confirm your email using the link in your inbox, then sign in.",
          );
        if (error) throw error;
        setPassword("");
        if (!data.session) {
          setNotice(
            "Check your inbox for a confirmation link. Confirm your email, then return here to sign in.",
          );
          return;
        }
        feedKey = data.session.user.id;
      }
      await connect(
        feedKey,
        async () =>
          sandbox
            ? identity
            : ((await auth!.getSession()).data.session?.access_token ?? ""),
        useApp.setState,
      );
    } catch (e) {
      connection.setState({
        error: e instanceof Error ? e.message : "Unable to connect",
      });
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!ready) {
      setNotice("");
      setName("");
      setAge("");
      setEmail("");
      setPassword("");
    }
  }, [ready]);
  if (!live) return children;
  if (ready)
    return (
      <>
        {children}
        {!!error && (
          <SafeAreaView edges={["bottom"]}>
            <View style={[s.row, { padding: 12 }]}>
              <T style={{ flex: 1 }} color="#aa2147">
                {error}
              </T>
              <Button onPress={() => connection.setState({ error: "" })}>
                <T b>Dismiss</T>
              </Button>
              <Button onPress={logout}>
                <T b>Sign out</T>
              </Button>
            </View>
          </SafeAreaView>
        )}
      </>
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
      <FormScroll
        {...scrollProps}
        contentContainerStyle={[
          s.page,
          { flexGrow: 1, justifyContent: "center", maxWidth: 450 },
        ]}
      >
        <T b size={36}>
          giggle
        </T>
        <T color={c.grey}>
          {setup
            ? "Create your profile"
            : sandbox
              ? "Local test accounts"
              : "Sign in or create an account"}
        </T>
        {setup ? (
          <>
            <TextInput
              style={s.field}
              placeholder="Name"
              value={name}
              onChangeText={setName}
            />
            <TextInput
              style={s.field}
              placeholder="Age (18+)"
              keyboardType="number-pad"
              value={age}
              onChangeText={setAge}
            />
            <PrimaryButton
              disabled={busy}
              title="Continue"
              onPress={() => login("setup")}
            />
            <Button onPress={logout}>
              <T>Sign out</T>
            </Button>
          </>
        ) : sandbox ? (
          ["alice", "bob", "carol"].map((user) => (
            <PrimaryButton
              key={user}
              title={"Continue as " + user}
              disabled={busy}
              onPress={() => login(user)}
            />
          ))
        ) : (
          <>
            <TextInput
              style={s.field}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              accessibilityLabel="Email"
              keyboardType="email-address"
              placeholder="Email"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={s.field}
              accessibilityLabel="Password"
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={() => login("login")}
              secureTextEntry
              placeholder="Password"
              value={password}
              onChangeText={setPassword}
            />
            <PrimaryButton
              title="Sign in"
              disabled={busy}
              onPress={() => login("login")}
            />
            <PrimaryButton
              light
              title="Create account"
              disabled={busy}
              onPress={() => login("signup")}
            />
          </>
        )}
        {!!notice && (
          <T accessibilityLiveRegion="polite" color={c.grey}>
            {notice}
          </T>
        )}
        {!!error && (
          <T accessibilityRole="alert" color="#aa2147">
            {error}
          </T>
        )}
      </FormScroll>
    </SafeAreaView>
  );
}
