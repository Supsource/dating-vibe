import { updateDeck } from "@/utils/feed";
import { connection, live, mutate } from "@/store/live";
import { scrollProps } from "@/components/Viewport";
import { scheduleOnRN } from "react-native-worklets";
import {
  View,
  StyleSheet,
  useWindowDimensions,
  Platform,
  ScrollView,
} from "react-native";
import { useState } from "react";
import { router } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  ZoomIn,
  useReducedMotion,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { MobileHeader } from "./_layout";
import { MemeCard } from "@/components/Meme";
import {
  c,
  s,
  Circle,
  Sheet,
  T,
  PrimaryButton,
  CompatibilityIndicator,
  UserAvatar,
  useWideScreen,
  EmptyState,
  Button,
} from "@/components/ui";
import { filters, catalog, people } from "@/data";
import { useApp, undo, swipe } from "@/store";
function MatchModal({ id, close }: { id: number; close: () => void }) {
  const reduce = useReducedMotion();
  return (
    <Sheet title="It’s a match!" close={close}>
      <Animated.View
        entering={reduce ? undefined : ZoomIn.springify()}
        style={s.center}
      >
        <UserAvatar id={id} size={132} />
      </Animated.View>
      <T center b size={24}>
        {people[id].name}, {people[id].age}
      </T>
      <CompatibilityIndicator id={id} />
      <PrimaryButton
        title="Send a Message"
        onPress={() => {
          close();
          router.push(("/chat/" + id) as any);
        }}
      />
      <PrimaryButton light title="Keep Swiping" onPress={close} />
    </Sheet>
  );
}
function SwipeableCardStack({
  ids,
  w,
  h,
  onMatch,
}: {
  ids: number[];
  w: number;
  h: number;
  onMatch: (id: number) => void;
}) {
  const x = useSharedValue(0),
    y = useSharedValue(0),
    busy = useSharedValue(false),
    reduce = useReducedMotion(),
    screen = useWindowDimensions().width;
  const commit = async (dir: number) => {
    if (live) {
      const result = await mutate("/reactions", {
        meme: ids[0],
        like: dir > 0,
      });
      if (result?.room && useApp.getState().matches.includes(result.room))
        onMatch(result.room);
      if (!useApp.getState().history.some((h) => h.id === ids[0])) {
        busy.value = false;
        x.value = 0;
        y.value = 0;
      }
      return;
    }
    const match = swipe(ids[0], dir > 0);
    if (match) onMatch(match);
    if (Platform.OS !== "web") void Haptics.selectionAsync().catch(() => {});
  };
  function fly(dir: number) {
    "worklet";
    if (busy.value) return;
    busy.value = true;
    x.value = withTiming(
      dir * (screen + w),
      { duration: reduce ? 0 : 260 },
      (done) => {
        if (done) scheduleOnRN(commit, dir);
      },
    );
  }
  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .onUpdate((e) => {
      if (!busy.value) {
        x.value = e.translationX;
        y.value = e.translationY * 0.28;
      }
    })
    .onFinalize((e, ok) => {
      if (busy.value) return;
      if (ok && Math.abs(x.value) > w * 0.23) fly(Math.sign(x.value));
      else {
        x.value = withSpring(0, { damping: 19 });
        y.value = withSpring(0);
      }
    });
  const front = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value },
      { translateY: y.value },
      { rotate: reduce ? "0deg" : x.value / 24 + "deg" },
    ],
  }));
  const next = useAnimatedStyle(() => {
    const t = Math.min(1, Math.abs(x.value) / w);
    return {
      transform: [
        { rotate: 5 * (1 - t) + "deg" },
        { scale: 0.965 + 0.035 * t },
      ],
      opacity: t,
    };
  });
  const like = useAnimatedStyle(() => ({ opacity: x.value / 85 })),
    nope = useAnimatedStyle(() => ({ opacity: -x.value / 85 }));
  return (
    <>
      <View style={{ width: w, height: h }}>
        {ids
          .slice(1, 3)
          .reverse()
          .map((id, i) => (
            <View
              key={id}
              style={[
                StyleSheet.absoluteFill,
                {
                  borderRadius: c.radius,
                  backgroundColor: i ? "#ffcebb" : "#dcd4ff",
                  transform: [
                    { rotate: i ? "5deg" : "-5deg" },
                    { scale: 0.97 },
                  ],
                },
              ]}
            />
          ))}
        {ids.length > 1 && (
          <Animated.View style={[StyleSheet.absoluteFill, next]}>
            <MemeCard id={ids[1]} compact={w < 385} />
          </Animated.View>
        )}
        <GestureDetector gesture={pan} touchAction="pan-y">
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                boxShadow: c.shadow,
                borderRadius: c.radius,
                backgroundColor: "white",
              },
              front,
            ]}
          >
            <MemeCard id={ids[0]} compact={w < 385} />
            {[like, nope].map((a, i) => (
              <Animated.Text
                key={i}
                style={[
                  {
                    position: "absolute",
                    top: "32%",
                    left: i ? undefined : 25,
                    right: i ? 25 : undefined,
                    color: i ? "#e13448" : "#009961",
                    backgroundColor: "white",
                    fontFamily: "Bold",
                    padding: 12,
                    fontSize: 28,
                    borderRadius: 14,
                  },
                  a,
                ]}
              >
                {i ? "NOPE" : "LIKE"}
              </Animated.Text>
            ))}
          </Animated.View>
        </GestureDetector>
      </View>
      <View style={[s.row, { gap: 26 }]}>
        <Circle
          raised
          size={70}
          bg="white"
          n={37}
          icon="close"
          label="Skip meme"
          onPress={() => fly(-1)}
        />
        <Circle
          raised
          size={54}
          bg="white"
          n={26}
          color="#ec9917"
          icon="arrow-undo"
          label="Undo swipe"
          disabled={!useApp.getState().history.length}
          onPress={undo}
        />
        <Circle
          raised
          size={70}
          bg={c.pink}
          n={34}
          color="white"
          icon="heart"
          label="Like meme"
          onPress={() => fly(1)}
        />
      </View>
    </>
  );
}
export default function Feed() {
  const { width, height } = useWindowDimensions(),
    wide = useWideScreen(),
    [match, set] = useState(0),
    [filter, choose] = useState("All"),
    [open, show] = useState(false),
    history = useApp((s) => s.history);
  const categories = useApp((s) => s.categories);
  const feedKey = connection((s) => s.feedKey);
  const [deck, setDeck] = useState(() =>
    updateDeck(catalog, history, feedKey, filter, undefined, categories),
  );
  // Reconcile before rendering children so no intermediate card is painted.
  if (
    deck.cards !== catalog ||
    deck.history !== history ||
    deck.account !== feedKey ||
    deck.filter !== filter
  ) {
    const next = updateDeck(
      catalog,
      history,
      feedKey,
      filter,
      deck,
      categories,
    );
    setDeck(next === deck ? { ...deck, history } : next);
  }
  const { ids } = deck;
  const [viewport, measure] = useState({
    width,
    height: height - (wide ? 82 : 144),
  });
  const w = Math.min(
      viewport.width - 52,
      456,
      Math.max(240, (viewport.height - (wide ? 230 : 214)) * 0.8),
    ),
    h = w * 1.25;
  return (
    <>
      {!wide && <MobileHeader />}
      <ScrollView
        {...scrollProps}
        style={{ flex: 1 }}
        onLayout={({ nativeEvent: { layout } }) =>
          measure({ width: layout.width, height: layout.height })
        }
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: wide ? 36 : 28,
          paddingVertical: 22,
        }}
      >
        <View style={[s.row, { width: w, justifyContent: "space-between" }]}>
          <T b size={30}>
            {filter === "All" ? "For you" : filter}
          </T>
          <Circle
            icon="options-outline"
            label="Filter memes"
            onPress={() => show(true)}
          />
        </View>
        {ids.length ? (
          <SwipeableCardStack key={ids[0]} {...{ ids, w, h }} onMatch={set} />
        ) : (
          <>
            <EmptyState
              text={
                catalog.length
                  ? "You’ve seen every meme here!"
                  : "No memes yet. New uploads will appear here."
              }
            />
            {filter !== "All" && (
              <PrimaryButton
                title="Show all categories"
                onPress={() => choose("All")}
              />
            )}
            {!!history.length && (
              <PrimaryButton
                title="Undo last swipe"
                onPress={() => {
                  choose("All");
                  undo();
                }}
              />
            )}
          </>
        )}
        {open && (
          <Sheet title="Meme categories" close={() => show(false)}>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {filters.map((tag) => (
                <Button
                  key={tag}
                  onPress={() => {
                    choose(tag);
                    show(false);
                  }}
                  style={{
                    padding: 13,
                    borderRadius: 25,
                    backgroundColor: filter === tag ? c.ink : c.soft,
                  }}
                >
                  <T color={filter === tag ? "white" : c.ink}>{tag}</T>
                </Button>
              ))}
            </View>
          </Sheet>
        )}
        {!!match && <MatchModal id={match} close={() => set(0)} />}
      </ScrollView>
    </>
  );
}
