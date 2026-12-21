import { examples } from "./profile";
const photos = [
  require("../assets/images/0.jpg"),
  require("../assets/images/1.jpg"),
  require("../assets/images/2.jpg"),
  require("../assets/images/3.jpg"),
  require("../assets/images/4.jpg"),
  require("../assets/images/5.jpg"),
  require("../assets/images/6.jpg"),
  require("../assets/images/7.jpg"),
  require("../assets/images/8.jpg"),
  require("../assets/images/9.jpg"),
  require("../assets/images/10.jpg"),
  require("../assets/images/11.jpg"),
];
export const people = [
  "Alex",
  "Maya",
  "Leo",
  "Zoe",
  "Noah",
  "Ava",
  "Finn",
  "Jade",
  "Eli",
  "Luna",
  "Mia",
  "Sam",
].map((name, id) => ({
  id,
  name,
  distance: [0, 4, 7, 3, 8, 6, 5, 12, 3, 15, 9, 2][id],
  favourites: [
    ["Relatable", "Dating"],
    ["Dating", "Sarcasm"],
    ["Absurd", "Brainrot"],
    ["Relatable", "Wholesome"],
    ["Desi", "Food"],
    ["Sarcasm", "Work"],
  ][id % 6],
  photo: photos[id],
  age: [25, 24, 26, 23, 27, 25, 24, 26, 25, 23, 24, 27][id],
  score: [100, 95, 87, 93, 81, 89, 92, 96, 90, 94, 97, 91][id],
  online: id % 3 !== 0,
  interests: [
    "Live music, coffee",
    "Climbing, vinyl",
    "Cinema, baking",
    "Travel, dogs",
  ][id % 4],
}));
export type Card = {
  id: number;
  caption: string;
  tags: string[];
  image: string;
};
export let catalog: Card[] = [];
export let memes: Record<number, Card> = {};
export let filters = ["All"];
export function installCatalog(rows: Card[]) {
  catalog = rows;
  memes = Object.fromEntries(rows.map((m) => [m.id, m]));
  filters = ["All", ...new Set(rows.flatMap((m) => m.tags))];
}
export type Message = {
  id?: number;
  attachment?: string;
  kind?: "voice" | "photo";
  quote?: { mine: boolean; text: string; id?: number };
  myReaction?: string;
  theirReaction?: string;
  mine: boolean;
  text: string;
  time: string;
  sentAt?: number;
  meme?: number;
  reply?: import("./matches").ProfileReply;
};
export const threads: Record<number, Message[]> = {};
[
  "Okay that cat is literally me 😂",
  "Coffee this weekend?",
  "Send me your best one 👀",
  "That playlist was perfect!",
  "Wait, you climb too?",
].forEach(
  (text, i) =>
    (threads[i + 1] = [
      {
        mine: true,
        text: [
          "Found your spirit animal",
          "We need to settle this in person",
          "I have an entire folder of dog memes",
          "Did you listen yet?",
          "Just got back from the climbing gym",
        ][i],
        time: "9:02 AM",
      },
      {
        mine: false,
        text,
        time: ["10:42 AM", "10:15 AM", "9:58 AM", "9:36 AM", "9:21 AM"][i],
      },
    ]),
);
export const replies = [
  "Okay, we’re on the same wavelength 😂",
  "This is going straight in the group chat",
  "What’s your most controversial food opinion?",
  "I have a feeling we’d get along 👀",
];
export const prompts = [
  "What’s your most useless talent?",
  "Which meme sums up your week?",
  "Your biggest green flag?",
];
export const initial = {
  categories: [] as string[],
  photos: ["default"],
  voice: "",
  answers: [examples[0], examples[1]],
  profile: {
    name: "Alex",
    age: "25",
    bio: "Here for bad puns and good coffee.",
    location: "Bengaluru",
    school: "",
    job: "",
    workplace: "",
    interests: "Photography, indie music, dogs",
  },
  preferences: { min: "21", max: "32", distance: "30" },
  alerts: true,
  visible: true,
  activity: true,
  matches: [5, 4, 3, 2, 1],
  unread: [1, 3],
  threads,
  blocked: [] as number[],
  reports: {} as Record<number, string>,
  history: [] as { id: number; like: boolean; match?: number }[],
  date: 0,
  revealed: false,
};
