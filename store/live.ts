import { ReactionQueue, type Change } from "@/utils/reactions";
import Constants from "expo-constants";
import { create } from "zustand";
import { Platform } from "react-native";
import {
  initial,
  Message,
  memes,
  people,
  installCatalog,
  type Card,
} from "@/data";
import { liveProfiles } from "@/data/matches";

function apiBase() {
  const configured = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");
  if (!__DEV__ || Platform.OS === "web" || !configured) return configured;
  // In Expo Go localhost is the phone. Follow Metro on private Wi-Fi only.
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  if (
    !host ||
    !/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(host) ||
    !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
  )
    return configured;
  return configured.replace(
    /^http:\/\/(?:127\.0\.0\.1|localhost)(?=[:/]|$)/,
    "http://" + host,
  );
}
export const base = apiBase();
export const live = !!base;
export const sandbox = live && process.env.EXPO_PUBLIC_SANDBOX === "true";
export const connection = create(() => ({
  feedKey: "offline",
  ready: false,
  setup: false,
  error: "",
  searching: false,
  requested: false,
}));
type Profile = typeof initial.profile &
  Pick<typeof initial, "answers" | "voice" | "photos">;
type Room = {
  id: number;
  blind: boolean;
  revealed: boolean;
  requested: boolean;
  tags?: string[];
  common: number[];
  score: number;
  online: boolean;
  profile: Profile | null;
  messages: (Message & { sent: string; seen: boolean })[];
};
type Snapshot = Pick<
  typeof initial,
  | "preferences"
  | "alerts"
  | "activity"
  | "visible"
  | "blocked"
  | "reports"
  | "history"
> & {
  profile: Profile | null;
  categories?: string[];
  catalog: number;
  rooms: Room[];
  searching: boolean;
  media: { voice: string | null; photos: string[] };
};
let getToken: (() => Promise<string>) | undefined;
let apply: (s: typeof initial) => void;
let epoch = 0,
  serial = 0,
  applied = 0;
const mediaIds = new Map<string, string>();
export function connect(
  feedKey: string,
  token: () => Promise<string>,
  set: typeof apply,
) {
  epoch++;
  writes = newQueue();
  connection.setState({ feedKey });
  getToken = token;
  apply = set;
  return refresh();
}
export function disconnect() {
  epoch++;
  writes = newQueue();
  getToken = undefined;
  mediaIds.clear();
  for (const id of Object.keys(liveProfiles)) delete liveProfiles[+id];
  people.length = 12;
  connection.setState({
    feedKey: "offline",
    ready: false,
    setup: false,
    error: "",
    requested: false,
    searching: false,
  });
}
export async function request(
  path: string,
  method = "GET",
  data?: unknown,
  signal?: AbortSignal,
) {
  const token = await getToken?.();
  if (!token) throw Error("Please sign in again.");
  const file = data instanceof ArrayBuffer;
  const response = await fetch(base + "/v1" + path, {
    method,
    signal,
    headers: {
      Authorization: "Bearer " + token,
      ...(data === undefined
        ? {}
        : {
            "Content-Type": file
              ? "application/octet-stream"
              : "application/json",
          }),
    },
    body: data === undefined ? undefined : file ? data : JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Request failed");
  return result;
}
function fail(error: unknown) {
  connection.setState({
    error: error instanceof Error ? error.message : "Connection failed",
  });
}
let loaded = -1,
  expires = 0;
async function loadCatalog(revision: number, session: number) {
  if (revision === loaded && Date.now() < expires) return;
  const rows: Card[] = await request("/catalog");
  if (
    !Array.isArray(rows) ||
    rows.some((row) => !row.image || !row.tags?.length)
  )
    throw Error("Invalid meme catalog");
  if (session !== epoch || revision < loaded) return;
  installCatalog(rows);
  loaded = revision;
  expires = Date.now() + 180000;
}
function newQueue() {
  const session = epoch;
  return new ReactionQueue(
    () => {
      if (session === epoch) void refresh();
    },
    (e) => {
      if (session === epoch) fail(e);
    },
  );
}
let writes = newQueue();
export function saveSwipe(change: Change, match?: (room: number) => void) {
  const session = epoch;
  writes.enqueue(change, async () => {
    if (session !== epoch) return;
    const { id: meme, like } = change;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const result =
        like === null
          ? await request(
              "/reactions/latest",
              "DELETE",
              { meme },
              controller.signal,
            )
          : await request(
              "/reactions",
              "POST",
              { meme, like },
              controller.signal,
            );
      if (result?.room && match) return () => match(result.room);
    } finally {
      clearTimeout(timeout);
    }
  });
}
export async function refresh() {
  const reconcile = writes.snapshot();
  const version = ++serial,
    session = epoch;
  try {
    const state: Snapshot = await request("/state");
    if (state.profile) await loadCatalog(state.catalog, session);
    if (session !== epoch || version <= applied) return;
    applied = version;
    if (!state.profile) {
      connection.setState({ setup: true });
      return;
    }
    const { photos, answers, voice, ...profile } = state.profile;
    photos.forEach((url, i) => mediaIds.set(url, state.media.photos[i]));
    if (voice && state.media.voice) mediaIds.set(voice, state.media.voice);
    const threads: typeof initial.threads = {},
      matches: number[] = [],
      unread: number[] = [];
    let date = 0,
      revealed = false,
      requested = false;
    for (const id of state.blocked)
      people[id] = {
        ...people[0],
        id,
        name: "Blocked match",
        photo: null,
        online: false,
      };
    for (const room of state.rooms) {
      const { id, common, score, online, profile: p } = room;
      const favourites =
        room.tags ??
        [...new Set(common.flatMap((i) => memes[i]?.tags ?? []))].slice(0, 2);
      people[id] = {
        id,
        name: p?.name ?? "Secret Toast",
        age: Number(p?.age ?? 0),
        photo: p?.photos[0] ?? null,
        online,
        score,
        favourites,
        interests: p?.interests ?? "",
        distance: 0,
      };
      if (p)
        liveProfiles[id] = {
          ...people[id],
          school: p.school,
          location: p.location,
          bio: p.bio,
          job: [p.job, p.workplace].filter(Boolean).join(" at "),
          photos: p.photos,
          voice: p.voice,
          prompts: p.answers,
        };
      if (room.blind) {
        date = id;
        revealed = room.revealed;
        requested = room.requested;
      }
      if (p) matches.push(id);
      if (room.messages.some((m) => !m.mine && !m.seen)) unread.push(id);
      if (room.messages.length)
        threads[id] = room.messages.map((m) => ({
          ...m,
          sentAt: Date.parse(m.sent),
          time: new Date(m.sent).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          }),
        }));
    }
    const {
      preferences,
      alerts,
      visible,
      activity,
      history,
      blocked,
      reports,
      searching,
    } = state;
    const merged = reconcile(history);
    apply({
      categories: state.categories ?? [],
      profile,
      photos,
      answers,
      voice,
      preferences,
      alerts,
      visible,
      activity,
      history: merged.history,
      blocked,
      reports,
      date,
      revealed,
      matches,
      threads,
      unread,
    });
    merged.notify();
    connection.setState({ ready: true, setup: false, searching, requested });
  } catch (e) {
    if (epoch === session) fail(e);
  }
}
export async function mutate(path: string, body?: unknown, method = "POST") {
  const session = epoch;
  try {
    const result = await request(path, method, body);
    if (session !== epoch) return;
    await refresh();
    return result;
  } catch (e) {
    if (session === epoch) fail(e);
  }
}
export async function media(uri: string, kind: "photo" | "voice") {
  if (mediaIds.has(uri)) return mediaIds.get(uri)!;
  if (/^https?:/i.test(uri))
    throw Error("Reopen the profile editor and try again.");
  const session = epoch;
  const bytes =
    Platform.OS === "web"
      ? await (await fetch(uri)).arrayBuffer()
      : await new (require("expo-file-system").File)(uri).arrayBuffer();
  if (epoch !== session) throw Error("Account changed");
  const { id } = await request("/media/" + kind, "POST", bytes);
  if (epoch !== session) throw Error("Account changed");
  mediaIds.set(uri, id);
  return id as string;
}
export async function saveLiveProfile(
  p: Profile & {
    onboarding?: {
      gender: string;
      birthDate: string;
      phone: string;
      categories: string[];
    };
  },
) {
  const session = epoch;
  const photos = [];
  for (const uri of p.photos) photos.push(await media(uri, "photo"));
  const voice = p.voice ? await media(p.voice, "voice") : null;
  if (session !== epoch) return;
  return mutate("/profile", { ...p, photos, voice }, "PUT");
}
