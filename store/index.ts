import { live, mutate } from "./live";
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
export function rank(ids: number[], tags: string[]) {
  const score = (id: number) =>
    tags.filter((t) => people[id].favourites.includes(t)).length;
  return ids.filter(eligible).sort((a, b) => score(b) - score(a));
}
export function swipe(id: number, like: boolean) {
  const { history, matches, visible, date } = useApp.getState();
  const match =
    like && visible && liked().length % 2 === 1
      ? rank([6, 7, 8, 9], memes[id].tags).find(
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
    void mutate("/reactions/latest", undefined, "DELETE");
    return;
  }
  const { history, matches, threads } = useApp.getState(),
    last = history.at(-1);
  patch({
    history: history.slice(0, -1),
    matches: matches.filter((i) => i !== last?.match || threads[i]),
  });
}
export function shared(id: number) {
  if (live) return people[id].favourites;
  const h = useApp.getState().history.find((h) => h.match === id);
  return h ? memes[h.id].tags : people[id].favourites;
}
export const useTyping = create<Record<number, boolean>>(() => ({}));
export async function send(
  id: number,
  text: string,
  meme?: number,
  reply?: Message["reply"],
) {
  if (live)
    return Boolean(
      await mutate("/rooms/" + id + "/messages", { text, meme, reply }),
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
    { ...message(true, text, meme), reply },
  ];
  patch((s) => ({ threads: { ...s.threads, [id]: thread } }));
  useTyping.setState({ [id]: true });
  setTimeout(() => {
    const s = useApp.getState();
    if (s.threads[id] !== thread) return;
    useTyping.setState({ [id]: false });
    if (!s.blocked.includes(id))
      patch({
        threads: {
          ...s.threads,
          [id]: [...thread, message(false, replies[thread.length % 4])],
        },
        unread: s.unread.includes(id) ? s.unread : [id, ...s.unread],
      });
  }, 1600);
  return true;
}
