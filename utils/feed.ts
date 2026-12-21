type Meme = { id: number; caption: string; punchline?: string; tags: string[] };
type Reaction = { id: number; like: boolean };

// A reproducible shuffle prevents polling and re-renders from moving a card
// under the user's finger. Undo restores the previous draw.
function randomFor(key: string) {
  let seed = 2166136261;
  for (let i = 0; i < key.length; i++)
    seed = Math.imul(seed ^ key.charCodeAt(i), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return (((x ^ (x >>> 14)) >>> 0) + 1) / 4294967297;
  };
}

export function nextCards(
  cards: Meme[],
  history: Reaction[],
  account: string,
  filter = "All",
) {
  const seen = new Set(history.map((h) => h.id));
  const recent = new Set<string>();
  const scores = new Map<string, number>();
  const last = history.at(-1);
  const random = randomFor(JSON.stringify([account, history.length, last?.id]));
  // Recent swipes have more influence when tastes change.
  for (let i = history.length - 1; i >= 0; i--) {
    const h = history[i],
      card = cards[h.id];
    if (!card) continue;
    const age = history.length - 1 - i;
    if (age < 80) {
      recent.add(card.caption);
      if (card.punchline) recent.add(card.punchline);
    }
    const signal = (h.like ? 1 : -0.7) * Math.pow(0.99, age);
    for (const tag of card.tags)
      scores.set(tag, (scores.get(tag) ?? 0) + signal);
  }
  // Exponential draws sample without replacement. Bound each tag's influence
  // so even skipped categories can occasionally appear.
  const weights = new Map<string, number>();
  for (const [tag, score] of scores) weights.set(tag, Math.tanh(score / 2));
  const top: { id: number; rank: number }[] = [];
  for (const card of cards) {
    if (seen.has(card.id)) continue;
    const draw = random();
    if (filter !== "All" && !card.tags.includes(filter)) continue;
    let affinity = 0;
    for (const tag of card.tags) affinity += weights.get(tag) ?? 0;
    let rank = -Math.log(draw) * Math.exp(-1.25 * affinity);
    // Defer repeated setups and punchlines until fresh ones run out.
    if (
      recent.has(card.caption) ||
      (card.punchline && recent.has(card.punchline))
    )
      rank += 1000;
    if (top.length === 3 && rank >= top[2].rank) continue;
    let i = top.length;
    while (i > 0 && top[i - 1].rank > rank) i--;
    top.splice(i, 0, { id: card.id, rank });
    if (top.length > 3) top.pop();
  }
  return top.map((m) => m.id);
}
