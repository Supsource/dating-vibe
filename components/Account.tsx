import { Onboarding } from "./Onboarding";
import { useEffect, type PropsWithChildren } from "react";
import { View, AppState } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { connect, connection, live, sandbox, refresh } from "@/store/live";
import { logout } from "@/store/phone";
export { logout };
import { useApp } from "@/store";
import { Button, T, PrimaryButton, s } from "./ui";
export function Account({ children }: PropsWithChildren) {
  const { ready, error } = connection();
  useEffect(() => {
    if (!live || !ready) return;
    const timer = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, 4000);
    return () => clearInterval(timer);
  }, [ready]);
  if (!live) return children;
  if (!ready && !sandbox) return <Onboarding />;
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
      <View style={[s.page, { flex: 1, justifyContent: "center" }]}>
        <T b size={32}>
          Local test accounts
        </T>
        {["alice", "bob", "carol"].map((user) => (
          <PrimaryButton
            key={user}
            title={"Continue as " + user}
            onPress={() =>
              void connect(user, async () => user, useApp.setState)
            }
          />
        ))}
        {!!error && <T>{error}</T>}
      </View>
    </SafeAreaView>
  );
}
