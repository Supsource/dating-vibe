import deck from "./deck.json";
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
const pics = [
  require("../assets/memes/0.jpg"),
  require("../assets/memes/1.jpg"),
  require("../assets/memes/2.jpg"),
  require("../assets/memes/3.jpg"),
  require("../assets/memes/4.jpg"),
  require("../assets/memes/5.jpg"),
  require("../assets/memes/6.jpg"),
  require("../assets/memes/7.jpg"),
  require("../assets/memes/8.jpg"),
  require("../assets/memes/9.jpg"),
  require("../assets/memes/10.jpg"),
  require("../assets/memes/11.jpg"),
  require("../assets/memes/12.jpg"),
  require("../assets/memes/13.jpg"),
  require("../assets/memes/14.jpg"),
  require("../assets/memes/15.jpg"),
  require("../assets/memes/16.jpg"),
  require("../assets/memes/17.jpg"),
  require("../assets/memes/18.jpg"),
  require("../assets/memes/19.jpg"),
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
type Card = {
  id: number;
  caption: string;
  tags: string[];
  image?: number;
  punchline?: string;
  prop?: string;
};
export const memes: Card[] = [
  [
    "Me acting mysterious after oversharing my entire life story",
    "Relatable",
    "Dating",
  ],
  ["“We should hang out sometime”\n“Okay, when?”", "Dating", "Sarcasm"],
  ["Mum said it’s my turn on the dating apps", "Absurd", "Dating"],
  [
    "When the waiter says enjoy your meal and I say you too",
    "Relatable",
    "Cringe",
  ],
  ["My face when the group chat finally picks a date", "Relatable", "Friends"],
  [
    "POV you just called me a good boy in front of my colleagues",
    "Sarcasm",
    "Work",
  ],
  ["Me looking up the menu three days before the date", "Dating", "Food"],
  ["My social battery after saying hello", "Relatable", "Introvert"],
  ["I heard you were looking for someone who listens", "Wholesome", "Dating"],
  [
    "When they send a second meme before you reply to the first",
    "Wholesome",
    "Friends",
  ],
  ["Me opening the front camera to scan a QR code", "Relatable", "Tech"],
  ["Halfway downstairs and I forgot why", "Brainrot", "Relatable"],
  ["Me running from the consequences of “it’ll be funny”", "Absurd", "Chaos"],
  [
    "One sad song and suddenly I’m the lead in a music video",
    "Relatable",
    "Music",
  ],
  ["My weekend plans are fully booked", "Sarcasm", "Introvert"],
  ["One more roti won’t hurt, she said", "Desi", "Food"],
  ["When they say they’re too full for fries", "Food", "Dating"],
  ["Free therapy with every kitchen visit", "Wholesome", "Pets"],
  ["Me recovering from a very demanding nap", "Sarcasm", "Pets"],
  ["My alarm and I are in a toxic relationship", "Relatable", "Chaos"],
].map(([caption, ...tags], id) => ({ id, caption, tags, image: pics[id] }));
// Keep IDs stable for saved likes, matches and chat attachments.
for (let n = 0; n < 10000; n++) {
  const r = Math.floor(n / 20),
    idx = ((n % 20) * 7 + r * 3) % 20;
  const theme = deck[idx];
  memes.push({
    id: n + 20,
    caption: theme.first[(r + idx * 3) % 20],
    punchline: theme.last[(r + Math.floor(r / 100) + idx * 11) % 25],
    prop: [...theme.icons][(r + idx) % 7],
    tags: theme.tags,
  });
}
export const filters = ["All", ...new Set(memes.flatMap((m) => m.tags))];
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
