export const questions = [
  "A hill I’ll die on",
  "The way to win me over is",
  "Teach me something about",
  "My most irrational fear",
  "Two truths and a lie",
  "Our first date should cost ₹500. What’s the plan?",
  "The meme I’d frame in my living room",
  "I’ll pick the place if you pick",
  "The most chaotic thing on my camera roll",
  "Let’s settle this once and for all",
  "My friends would give me a trophy for",
  "A tiny green flag I always notice",
];
export type Prompt = { question: string; answer: string };
export const examples = [
  "The corner piece of a brownie is the only one worth fighting for.",
  "Send me a song and tell me which ten seconds to listen for.",
  "Your most niche hobby. I want the full lore.",
  "My headphones disconnecting mid voice note on the metro.",
  "I’ve met a penguin, won a dance battle and never tried coffee.",
  "I’m voting for a used bookstore and two masala dosas. Can you beat that?",
  "The dog in the burning room. Right above my work desk.",
  "The snack we’re sneaking into the cinema.",
  "A 14-minute video of a pigeon trying to ride an escalator.",
  "Is a samosa a dumpling? Bring evidence.",
  "Finding the best street food within five minutes of arriving anywhere.",
  "You slow down when someone stops to tie their shoes.",
].map((answer, i) => ({ question: questions[i], answer }));
export const matchPrompts = (id: number) => [
  examples[id % 12],
  examples[(id + 5) % 12],
];
