import { Account } from "@/components/Account";
import { AppViewport } from "@/components/Viewport";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import { useEffect, useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useReducedMotion } from "react-native-reanimated";
import { LoadingState } from "@/components/ui";
import { useApp } from "@/store";
export default function Root() {
  const [ready, set] = useState(false),
    reduce = useReducedMotion();
  const [loaded, error] = useFonts({
    DM: require("@expo-google-fonts/dm-sans/500Medium/DMSans_500Medium.ttf"),
    Bold: require("@expo-google-fonts/dm-sans/700Bold/DMSans_700Bold.ttf"),
  });
  useEffect(() => {
    Promise.resolve(useApp.persist.rehydrate()).finally(() => set(true));
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppViewport>
        <StatusBar style="dark" />
        {ready && (loaded || error) ? (
          <Account>
            <Stack
              screenLayout={({ children }) => (
                <SafeAreaView style={{ flex: 1, backgroundColor: "white" }}>
                  {children}
                </SafeAreaView>
              )}
              screenOptions={{
                headerShown: false,
                animation: reduce ? "none" : "fade",
                contentStyle: { backgroundColor: "white" },
              }}
            />
          </Account>
        ) : (
          <LoadingState />
        )}
      </AppViewport>
    </GestureHandlerRootView>
  );
}
