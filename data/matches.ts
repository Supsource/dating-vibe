import { people } from "./index";
import { matchPrompts, type Prompt } from "./profile";
const photos = [
  require("../assets/matches/0.jpg"),
  require("../assets/matches/1.jpg"),
  require("../assets/matches/2.jpg"),
  require("../assets/matches/3.jpg"),
  require("../assets/matches/4.jpg"),
  require("../assets/matches/5.jpg"),
  require("../assets/matches/6.jpg"),
  require("../assets/matches/7.jpg"),
  require("../assets/matches/8.jpg"),
  require("../assets/matches/9.jpg"),
  require("../assets/matches/10.jpg"),
  require("../assets/matches/11.jpg"),
  require("../assets/matches/12.jpg"),
  require("../assets/matches/13.jpg"),
  require("../assets/matches/14.jpg"),
  require("../assets/matches/15.jpg"),
  require("../assets/matches/16.jpg"),
  require("../assets/matches/17.jpg"),
  require("../assets/matches/18.jpg"),
  require("../assets/matches/19.jpg"),
  require("../assets/matches/20.jpg"),
  require("../assets/matches/21.jpg"),
];
const voices = [
  require("../assets/matches/1.mp3"),
  require("../assets/matches/2.mp3"),
  require("../assets/matches/3.mp3"),
  require("../assets/matches/4.mp3"),
  require("../assets/matches/5.mp3"),
  require("../assets/matches/6.mp3"),
  require("../assets/matches/7.mp3"),
  require("../assets/matches/8.mp3"),
  require("../assets/matches/9.mp3"),
  require("../assets/matches/10.mp3"),
  require("../assets/matches/11.mp3"),
];
const details = [
  [
    "Indiranagar",
    "Srishti Manipal",
    "Illustrator",
    "I collect records, climb walls and take the long way home via the sea.",
  ],
  [
    "Koramangala",
    "Christ University",
    "Film editor",
    "I bake sourdough between cuts and always stay for the credits.",
  ],
  [
    "Jayanagar",
    "Mount Carmel College",
    "Travel writer",
    "Weekend train tickets and a camera roll full of dogs I met once.",
  ],
  [
    "HSR Layout",
    "PES University",
    "Sound engineer",
    "I’ll get us to the front row and find us coffee the next morning.",
  ],
  [
    "Ulsoor",
    "National Institute of Design",
    "Product designer",
    "I plan my holidays around hiking trails and tiny music venues.",
  ],
  [
    "Richmond Town",
    "St Joseph’s University",
    "Copywriter",
    "Currently testing the perfect chocolate chip ratio. Applications for taste testers are open.",
  ],
  [
    "Whitefield",
    "Bangalore University",
    "Photographer",
    "I’ll stop for every mountain view and every dog on the way up.",
  ],
  [
    "Domlur",
    "RV College",
    "Developer",
    "I make elaborate playlists for very short walks.",
  ],
  [
    "Malleshwaram",
    "Chitrakala Parishath",
    "Art director",
    "Flowers, climbing gyms and a turntable that’s older than me.",
  ],
  [
    "JP Nagar",
    "Christ University",
    "Architect",
    "I know the best seats in every cinema and the best cinnamon rolls in town.",
  ],
  [
    "Bellandur",
    "PES University",
    "Researcher",
    "My dog picks our walking route. I just carry the treats.",
  ],
];
export type ProfileReply =
  { kind: "photo"; index: number } | { kind: "prompt"; item: Prompt };
export const liveProfiles: Record<
  number,
  (typeof people)[number] & {
    location: string;
    job: string;
    school: string;
    bio: string;
    photos: string[];
    voice: string;
    prompts: Prompt[];
  }
> = {};
export function matchProfile(id: number) {
  if (liveProfiles[id]) return liveProfiles[id];
  const [location, school, job, bio] = details[id - 1];
  return {
    ...people[id],
    location,
    school,
    job,
    bio,
    voice: voices[id - 1],
    photos: [people[id].photo, photos[id * 2 - 2], photos[id * 2 - 1]],
    prompts: matchPrompts(id),
  };
}
