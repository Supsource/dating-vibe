import { live, mutate, connection } from "@/store/live";
import { scrollProps } from "@/components/Viewport";
import { useState, useEffect } from "react";
import { View, ScrollView, ActivityIndicator } from "react-native";
import Animated, { ZoomIn, useReducedMotion } from "react-native-reanimated";
import I from "@expo/vector-icons/Ionicons";
import { rank, liked, useApp, patch, useTyping } from "@/store";
import { people, memes } from "@/data";
import {
  s,
  c,
  T,
  UserAvatar,
  CompatibilityIndicator,
  PrimaryButton,
  EmptyState,
} from "@/components/ui";
import { Conversation } from "@/components/Conversation";
type Stage =
  "intro" | "search" | "match" | "chat" | "waiting" | "reveal" | "empty";
function BlindDateCard({ id, reveal }: { id: number; reveal: boolean }) {
  const { profile } = useApp(),
    reduce = useReducedMotion();
  return (
    <Animated.View
      entering={reduce ? undefined : ZoomIn.duration(420)}
      style={[s.center, { gap: 20 }]}
    >
      <View style={s.row}>
        {reveal && <UserAvatar id={0} size={116} />}
        <UserAvatar id={id} size={reveal ? 116 : 155} hidden={!reveal} />
      </View>
      <T center size={27} b>
        {reveal
          ? profile.name +
            ", " +
            profile.age +
            " & " +
            people[id].name +
            ", " +
            people[id].age
          : "Secret Toast"}
      </T>
      {reveal && (
        <T center color={c.grey}>
          {profile.interests}
          {"\n"}
          {people[id].interests}
        </T>
      )}
      <CompatibilityIndicator id={id} />
    </Animated.View>
  );
}
export default function Blind() {
  const { date: id, revealed, blocked, matches, visible } = useApp();
  const [stage, set] = useState<Stage>(id ? "chat" : "intro");
  const { searching, requested } = connection();
  useEffect(() => {
    if (!live) return;
    if (!id) {
      set(searching ? "search" : "intro");
      return;
    }
    if (revealed) set("reveal");
    else if (requested) set("waiting");
    else set("match");
  }, [id, searching, requested, revealed]);
  function end() {
    if (live) {
      void mutate("/rooms/" + id, undefined, "DELETE");
      return;
    }
    const threads = { ...useApp.getState().threads };
    delete threads[id];
    useTyping.setState({ [id]: false });
    patch({
      date: 0,
      revealed: false,
      threads,
      unread: useApp.getState().unread.filter((n) => n !== id),
      matches: matches.filter((n) => n !== id),
    });
    set("intro");
  }
  useEffect(() => {
    if (live) return;
    if (stage === "search" || stage === "waiting") {
      const timer = setTimeout(() => {
        const state = useApp.getState();
        if (stage === "waiting") {
          patch({ revealed: true });
          set("reveal");
          return;
        }
        const found = rank(
          [10, 11, 9, 8],
          liked().flatMap((n) => memes[n].tags),
        ).find((i) => !state.matches.includes(i));
        if (!found || !state.visible) {
          set("empty");
          return;
        }
        patch({ date: found });
        set("match");
      }, 1800);
      return () => clearTimeout(timer);
    }
  }, [stage]);
  if (id && blocked.includes(id))
    return (
      <View style={s.page}>
        <EmptyState text="This person is blocked." />
        <PrimaryButton title="End date" onPress={end} />
      </View>
    );
  if (id && (stage === "chat" || stage === "waiting"))
    return (
      <Conversation
        id={id}
        anonymous={!revealed}
        onExit={() => set(revealed ? "reveal" : "match")}
        actions={
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <PrimaryButton
                disabled={stage === "waiting"}
                title={
                  revealed
                    ? "View profiles"
                    : stage === "waiting"
                      ? "Waiting for consent…"
                      : "Request Profile Reveal"
                }
                onPress={() =>
                  live && !revealed
                    ? void mutate("/rooms/" + id + "/reveal")
                    : set(revealed ? "reveal" : "waiting")
                }
              />
            </View>
            <PrimaryButton light title="End date" onPress={end} />
          </View>
        }
      />
    );
  return (
    <ScrollView
      {...scrollProps}
      style={{ flex: 1 }}
      contentContainerStyle={[
        s.page,
        { flexGrow: 1, justifyContent: "center", maxWidth: 470, gap: 22 },
      ]}
    >
      {stage === "intro" ? (
        <>
          <View style={[s.center, { height: 244 }]}>
            {["#b5d7ff", "#ffb09e"].map((bg, i) => (
              <View
                key={bg}
                style={[
                  s.center,
                  {
                    position: "absolute",
                    height: 202,
                    width: 151,
                    left: i ? "46%" : "12%",
                    backgroundColor: bg,
                    borderRadius: 24,
                    transform: [{ rotate: i ? "13deg" : "-13deg" }],
                  },
                ]}
              >
                <I name={i ? "heart" : "happy"} size={80} color="white" />
              </View>
            ))}
          </View>
          <T center b size={35}>
            Blind date
          </T>
          <T center color={c.grey} size={18}>
            Meet someone who laughs at the same memes. Chat under a nickname
            until you both agree to reveal your profiles.
          </T>
          <PrimaryButton
            title="Find My Blind Date"
            onPress={() => (live ? void mutate("/blind") : set("search"))}
          />
        </>
      ) : stage === "search" ? (
        <>
          <ActivityIndicator size="large" color={c.pink} />
          <T b center size={25}>
            Comparing senses of humour…
          </T>
          <PrimaryButton
            light
            title="Cancel"
            onPress={() =>
              live ? void mutate("/blind", undefined, "DELETE") : set("intro")
            }
          />
        </>
      ) : stage === "empty" ? (
        <>
          <EmptyState
            text={
              visible
                ? "No dates available. Try widening your preferences."
                : "Turn discovery on in privacy settings to find a date."
            }
          />
          <PrimaryButton title="Back" onPress={() => set("intro")} />
        </>
      ) : id ? (
        <>
          <T center b size={30}>
            {revealed ? "You both said yes!" : "Blind match found!"}
          </T>
          <BlindDateCard id={id} reveal={revealed} />
          <PrimaryButton
            title={revealed ? "Continue chatting" : "Start Conversation"}
            onPress={() => {
              if (!live && revealed && !matches.includes(id))
                patch({ matches: [id, ...matches] });
              set("chat");
            }}
          />
          <PrimaryButton light title="End date" onPress={end} />
        </>
      ) : null}
    </ScrollView>
  );
}
