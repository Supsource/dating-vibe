import { compareTaste, type Taste } from "@/utils/compatibility";
import { live, mutate, media, saveSwipe } from "./live";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { initial, people, memes, Message, replies } from "@/data";
export const useApp = create<typeof initial>()(
  persist(() => initial, {
    name: "giggle-v1",
    storage: createJSONStorage(() =>
      live
        ? {
            getItem: () => null,
            setItem: async () => {},
            removeItem: async () => {},
          }
        : AsyncStorage,
    ),
    merge: (persisted, current) => {
      const saved = persisted as Partial<typeof initial> | undefined;
      return {
        ...current,
        ...saved,
        history: [],
        profile: { ...current.profile, ...saved?.profile },
      };
    },
    skipHydration: true,
  }),
);
export const patch = useApp.setState;
export const liked = () =>
  useApp
    .getState()
    .history.filter((h) => h.like)
    .map((h) => h.id);
export function eligible(id: number) {
  const { preferences: p, blocked } = useApp.getState();
  return (
    !blocked.includes(id) &&
    people[id].age >= +p.min &&
    people[id].age <= +p.max &&
    people[id].distance <= +p.distance
  );
}
function offlineTaste(history: typeof initial.history) {
  const taste: Taste = new Map();
  for (const h of history)
    for (const tag of memes[h.id].tags) {
      const counts = taste.get(tag) ?? { likes: 0, skips: 0 };
      if (h.like) counts.likes++;
      else counts.skips++;
      taste.set(tag, counts);
    }
  return taste;
}
function demoComparison(id: number, taste: Taste) {
  const other: Taste = new Map(
    people[id].favourites.map((tag) => [tag, { likes: 4, skips: 0 }]),
  );
  return compareTaste(taste, other);
}
export function compatibility(id: number) {
  if (live) return { score: people[id].score, tags: people[id].favourites };
  return demoComparison(id, offlineTaste(useApp.getState().history));
}
export function rank(
  ids: number[],
  history = useApp.getState().history,
  regular = false,
) {
  const taste = offlineTaste(history);
  return ids
    .filter(eligible)
    .map((id) => ({ id, ...demoComparison(id, taste) }))
    .filter((p) => !regular || p.qualifies)
    .sort((a, b) => b.score - a.score)
    .map((p) => p.id);
}
export function swipe(id: number, like: boolean) {
  const { history, matches, visible, date } = useApp.getState();
  const match = visible
    ? rank([6, 7, 8, 9], [...history, { id, like }], true).find(
        (i) => !matches.includes(i) && i !== date,
      )
    : undefined;
  patch({
    history: [...history, { id, like, match }],
    matches: match ? [match, ...matches] : matches,
  });
  return match;
}
export function undo() {
  if (live) {
    const { history } = useApp.getState();
    const last = history.at(-1);
    if (last) {
      saveSwipe({ id: last.id, like: null });
      patch({ history: history.slice(0, -1) });
    }
    return;
  }
  const { history, matches, threads } = useApp.getState(),
    last = history.at(-1);
  patch({
    history: history.slice(0, -1),
    matches: matches.filter((i) => i !== last?.match || threads[i]),
  });
}
export const useTyping = create<Record<number, boolean>>(() => ({}));
export async function send(
  id: number,
  text: string,
  meme?: number,
  reply?: Message["reply"],
  quote?: Message["quote"],
  file?: { uri: string; kind: "voice" | "photo" },
) {
  if (live)
    return Boolean(
      await mutate("/rooms/" + id + "/messages", {
        text,
        meme,
        reply,
        quoted: quote?.id,
        attachment: file ? await media(file.uri, file.kind) : undefined,
      }),
    );
  const message = (mine: boolean, text: string, meme?: number): Message => ({
    mine,
    text,
    meme,
    sentAt: Date.now(),
    time: new Date().toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    }),
  });
  const thread = [
    ...(useApp.getState().threads[id] || []),
    {
      ...message(true, text, meme),
      reply,
      quote,
      attachment: file?.uri,
      kind: file?.kind,
    },
  ];
  patch((s) => ({ threads: { ...s.threads, [id]: thread } }));
  useTyping.setState({ [id]: true });
  setTimeout(() => {
    const s = useApp.getState();
    if (s.threads[id]?.length !== thread.length) return;
    useTyping.setState({ [id]: false });
    if (!s.blocked.includes(id))
      patch({
        threads: {
          ...s.threads,
          [id]: [...s.threads[id], message(false, replies[thread.length % 4])],
        },
        unread: s.unread.includes(id) ? s.unread : [id, ...s.unread],
      });
  }, 1600);
  return true;
}
