import { Tabs } from "expo-router/js-tabs";
import { router } from "expo-router";
import { View } from "react-native";
import I from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import {
  Button,
  c,
  Circle,
  EmptyState,
  Icon,
  s,
  Sheet,
  T,
  UserAvatar,
  useWideScreen,
} from "@/components/ui";
import { useApp } from "@/store";
import { people } from "@/data";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";
const tabs = ["Feed", "Chats", "Blind Date", "Profile"];
const icons: Icon[] = ["layers", "chatbubble-ellipses", "eye-off", "person"];
function Brand() {
  return (
    <View style={[s.row, { gap: 6 }]}>
      <View style={{ transform: [{ rotate: "-12deg" }] }}>
        <I name="happy" size={39} color={c.pink} />
      </View>
      <T b size={29} style={{ letterSpacing: -1.65 }}>
        giggle
      </T>
    </View>
  );
}
function Actions() {
  const [open, set] = useState(false),
    { unread, blocked, alerts, matches } = useApp(),
    ids = unread.filter((i) => matches.includes(i) && !blocked.includes(i));
  return (
    <View style={s.row}>
      <View>
        <Circle
          label="Notifications"
          icon="notifications-outline"
          onPress={() => set(true)}
        />
        {alerts && !!ids.length && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 9,
              right: 11,
              width: 9,
              height: 9,
              borderRadius: 6,
              backgroundColor: c.pink,
            }}
          />
        )}
      </View>
      <Button label="My profile" onPress={() => router.navigate("/profile")}>
        <UserAvatar id={0} size={42} />
      </Button>
      {open && (
        <Sheet title="Notifications" close={() => set(false)}>
          {alerts && ids.length ? (
            ids.map((i) => (
              <Button
                key={i}
                style={s.row}
                onPress={() => {
                  set(false);
                  router.push(("/chat/" + i) as any);
                }}
              >
                <UserAvatar id={i} />
                <T>New message from {people[i].name}</T>
              </Button>
            ))
          ) : (
            <EmptyState
              text={
                alerts ? "All caught up!" : "Message notifications are off."
              }
            />
          )}
        </Sheet>
      )}
    </View>
  );
}
export function MobileHeader() {
  return (
    <View
      style={[
        s.row,
        { paddingHorizontal: 20, height: 72, justifyContent: "space-between" },
      ]}
    >
      <Brand />
      <Actions />
    </View>
  );
}
function BottomTabBar({
  state,
  navigateToTab,
}: import("expo-router/js-tabs").BottomTabBarProps) {
  const wide = useWideScreen(),
    reduce = useReducedMotion();
  return (
    <View
      style={[
        s.row,
        {
          backgroundColor: "white",
          justifyContent: "space-between",
          paddingHorizontal: wide ? "5%" : 8,
          height: wide ? 82 : 72,
          borderColor: c.line,
        },
        wide
          ? {
              position: "absolute",
              top: 0,
              width: "100%",
              borderBottomWidth: 1,
            }
          : { borderTopWidth: 1 },
      ]}
    >
      {wide && <Brand />}
      <View style={[s.row, { gap: wide ? 34 : 0 }, !wide && { flex: 1 }]}>
        {state.routes.map((r, i) => {
          const active = i === state.index,
            color = active ? c.ink : "#82828e";
          return (
            <Button
              key={r.key}
              label={tabs[i]}
              onPress={() => navigateToTab(r.key)}
              style={wide ? { height: 82 } : { flex: 1, height: 68 }}
            >
              <Animated.View
                key={String(active)}
                entering={reduce ? undefined : FadeIn.duration(180)}
                style={[
                  s.center,
                  { gap: wide ? 9 : 4, flexDirection: wide ? "row" : "column" },
                ]}
              >
                <I
                  name={(icons[i] + (active ? "" : "-outline")) as Icon}
                  size={24}
                  color={color}
                />
                <T size={wide ? 16 : 12} color={color} b={active}>
                  {tabs[i]}
                </T>
              </Animated.View>
              {wide && active && (
                <View
                  style={{
                    position: "absolute",
                    bottom: 0,
                    height: 3,
                    borderRadius: 3,
                    width: "100%",
                    backgroundColor: c.ink,
                  }}
                />
              )}
            </Button>
          );
        })}
      </View>
      {wide && <Actions />}
    </View>
  );
}
export default function Layout() {
  const wide = useWideScreen(),
    reduce = useReducedMotion();
  return (
    <Tabs
      tabBar={(p) => <BottomTabBar {...p} />}
      screenOptions={{
        headerShown: false,
        animation: reduce ? "none" : "fade",
        sceneStyle: { backgroundColor: "white", paddingTop: wide ? 82 : 0 },
      }}
    >
      {["index", "chats", "blind-date", "profile"].map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
