import { updateDeck } from "@/utils/feed";
import { connection, live, saveSwipe } from "@/store/live";
import { scrollProps } from "@/components/Viewport";
import { scheduleOnRN } from "react-native-worklets";
import {
  ActivityIndicator,
  View,
  StyleSheet,
  useWindowDimensions,
  Platform,
  ScrollView,
} from "react-native";
import { useState, useMemo, useCallback, useEffect } from "react";
import { router } from "expo-router";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  makeMutable,
  type SharedValue,
  withSpring,
  withTiming,
  ZoomIn,
  useReducedMotion,
} from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { MobileHeader } from "./_layout";
import { FeedImage } from "@/components/FeedImage";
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
import { filters, catalog, people, memes } from "@/data";
import { useApp, undo, swipe, patch } from "@/store";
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
// Keep each transform attached to the image it moves. Reusing the outgoing
// card's animated style can move the incoming card off screen for a frame.
function CardLayer({
  depth,
  x,
  y,
  w,
  reduce,
  children,
}: React.PropsWithChildren<{
  depth: number;
  x: SharedValue<number>;
  y: SharedValue<number>;
  w: number;
  reduce: boolean;
}>) {
  const like = useAnimatedStyle(() => ({ opacity: x.value / 85 })),
    nope = useAnimatedStyle(() => ({ opacity: -x.value / 85 }));
  const motion = useAnimatedStyle(() => {
    const active = depth === 0;
    const progress = depth === 1 ? Math.min(1, Math.abs(x.value) / w) : 0;
    return {
      opacity: depth > 1 ? 0 : 1,
      transform: [
        { translateX: active ? x.value : 0 },
        { translateY: active ? y.value : 0 },
        { rotate: active && !reduce ? x.value / 24 + "deg" : "0deg" },
        { scale: active ? 1 : 0.965 + 0.035 * progress },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: c.radius,
          backgroundColor: "white",
          overflow: "hidden",
        },
        depth === 0 && { boxShadow: c.shadow },
        motion,
      ]}
    >
      {children}
      {depth === 0 &&
        [like, nope].map((a, i) => (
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
  );
}
function SwipeableCardStack({
  ids,
  w,
  h,
  onMatch,
  onFailed,
}: {
  ids: number[];
  w: number;
  h: number;
  onMatch: (id: number) => void;
  onFailed: (id: number) => void;
}) {
  const id = ids[0];
  const [ready, setReady] = useState(() => new Set<number>());
  const report = useCallback(
    (card: number, status: "ready" | "removed" | "failed") => {
      if (status === "failed") {
        onFailed(card);
        return;
      }
      setReady((previous) => {
        if (previous.has(card) === (status === "ready")) return previous;
        const updated = new Set(previous);
        if (status === "ready") updated.add(card);
        else updated.delete(card);
        return updated;
      });
    },
    [onFailed],
  );
  // Require a displayed front and every available preview on first entry.
  // After that only the visible pair gates the gesture, so the tail can refill.
  const [warmed, warm] = useState(false);
  const loaded = ids.filter((card) => ready.has(card)).length;
  const full = loaded === ids.length;
  useEffect(() => {
    if (full) warm(true);
  }, [full]);
  const canSwipe =
    (warmed || full) &&
    ready.has(id) &&
    (ids.length === 1 || ready.has(ids[1]));

  const { x, y, busy } = useMemo(
    () => ({ x: makeMutable(0), y: makeMutable(0), busy: makeMutable(false) }),
    [id],
  );
  const reduce = useReducedMotion(),
    screen = useWindowDimensions().width;
  // Keep the outgoing keyed image mounted until its animation completes.
  // The newly exposed card gets independent gesture values immediately.
  const [leaving, setLeaving] = useState<
    { card: number; x: typeof x; y: typeof y }[]
  >([]);
  const finish = useCallback((card: number) => {
    setLeaving((old) => old.filter((item) => item.card !== card));
  }, []);
  const last = ids.length === 1;
  const commit = (dir: number) => {
    const { history } = useApp.getState();
    if (history.some((h) => h.id === id)) return;
    if (!last && !reduce) setLeaving((old) => [{ card: id, x, y }, ...old]);
    if (live) {
      const reaction = { id, like: dir > 0 };
      saveSwipe(reaction, (room) => {
        if (useApp.getState().matches.includes(room)) onMatch(room);
      });
      patch({ history: [...history, reaction] });
      return;
    }
    const match = swipe(ids[0], dir > 0);
    if (match) onMatch(match);
    if (Platform.OS !== "web") void Haptics.selectionAsync().catch(() => {});
  };
  function fly(dir: number) {
    "worklet";
    if (!canSwipe || busy.value) return;
    busy.value = true;
    if (!last) scheduleOnRN(commit, dir);
    x.value = withTiming(
      dir * (screen + w),
      { duration: reduce ? 0 : 185 },
      (done) => {
        if (last) {
          if (done) scheduleOnRN(commit, dir);
          else busy.value = false;
        } else if (!reduce) scheduleOnRN(finish, id);
      },
    );
  }
  const pan = Gesture.Pan()
    .activeOffsetX([-6, 6])
    .onUpdate((e) => {
      if (canSwipe && !busy.value) {
        x.value = e.translationX;
        y.value = e.translationY * 0.28;
      }
    })
    .onFinalize((e, ok) => {
      if (busy.value) return;
      if (canSwipe && ok && Math.abs(x.value) > w * 0.23)
        fly(Math.sign(x.value));
      else {
        x.value = withSpring(0, { damping: 19 });
        y.value = withSpring(0);
      }
    });
  const layers = ids.map((card, depth) => ({ card, depth, x, y })).reverse();
  for (const item of leaving) {
    if (!ids.includes(item.card) && memes[item.card])
      layers.push({ ...item, depth: 0 });
  }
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
        <GestureDetector gesture={pan} touchAction="pan-y">
          <View collapsable={false} style={StyleSheet.absoluteFill}>
            {layers.map(({ card, depth, x, y }) => {
              return (
                <CardLayer
                  key={card}
                  depth={depth}
                  x={x}
                  y={y}
                  w={w}
                  reduce={reduce}
                >
                  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                    <FeedImage
                      id={card}
                      uri={memes[card].image}
                      caption={memes[card].caption}
                      report={report}
                    />
                  </View>
                </CardLayer>
              );
            })}
          </View>
        </GestureDetector>
        {!canSwipe && (
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                alignItems: "center",
                justifyContent: ready.has(id) ? "flex-end" : "center",
                padding: 12,
              },
            ]}
          >
            <View
              style={[
                s.row,
                {
                  gap: 8,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 24,
                  backgroundColor: "white",
                },
              ]}
            >
              <ActivityIndicator
                accessibilityLabel="Loading memes"
                color={c.pink}
              />
              <T size={14}>
                {warmed
                  ? "Loading next meme…"
                  : `Loading memes · ${loaded}/${ids.length}`}
              </T>
            </View>
          </View>
        )}
      </View>
      <View style={[s.row, { gap: 26 }]}>
        <Circle
          raised
          size={70}
          bg="white"
          n={37}
          icon="close"
          label="Skip meme"
          disabled={!canSwipe}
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
          disabled={!!leaving.length || !useApp.getState().history.length}
          onPress={() => {
            if (!busy.value) undo();
          }}
        />
        <Circle
          raised
          size={70}
          bg={c.pink}
          n={34}
          color="white"
          icon="heart"
          label="Like meme"
          disabled={!canSwipe}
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
  const [failed, setFailed] = useState(new Map<number, string>());
  const onFailed = useCallback((id: number) => {
    const card = memes[id];
    if (card) setFailed((old) => new Map(old).set(id, card.image));
  }, []);
  // A broken URL should not block the queue or count as a skip.
  const cards = useMemo(
    () =>
      failed.size
        ? catalog.filter((card) => failed.get(card.id) !== card.image)
        : catalog,
    [failed, catalog],
  );
  const [deck, setDeck] = useState(() =>
    updateDeck(cards, history, feedKey, filter, undefined, categories),
  );
  // Reconcile before rendering children so no intermediate card is painted.
  if (
    deck.cards !== cards ||
    deck.history !== history ||
    deck.account !== feedKey ||
    deck.filter !== filter
  ) {
    const next = updateDeck(cards, history, feedKey, filter, deck, categories);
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
          <SwipeableCardStack
            key={JSON.stringify([feedKey, filter])}
            {...{ ids, w, h, onFailed }}
            onMatch={set}
          />
        ) : (
          <>
            <EmptyState
              text={
                cards.length !== catalog.length
                  ? "Some memes couldn’t load."
                  : catalog.length
                    ? "You’ve seen every meme here!"
                    : "No memes yet. New uploads will appear here."
              }
            />
            {cards.length !== catalog.length && (
              <PrimaryButton
                title="Retry images"
                onPress={() => setFailed(new Map())}
              />
            )}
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
