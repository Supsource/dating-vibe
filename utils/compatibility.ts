export type Taste = Map<string, { likes: number; skips: number }>;

export function compareTaste(a: Taste, b: Taste) {
  const shared: { tag: string; weight: number }[] = [];
  let agreement = 0,
    energy = 0,
    evidence = 0,
    likesA = 0,
    likesB = 0;
  // Smooth sparse categories and cap the effect of very popular ones.
  function signal(likes: number, skips: number) {
    const net = (likes - skips) / (likes + skips + 1);
    return net < 0 ? net * 0.6 : net;
  }
  for (const tag of new Set([...a.keys(), ...b.keys()])) {
    const left = a.get(tag) ?? { likes: 0, skips: 0 };
    const right = b.get(tag) ?? { likes: 0, skips: 0 };
    likesA += left.likes;
    likesB += right.likes;
    const x = signal(left.likes, left.skips),
      y = signal(right.likes, right.skips);
    energy += x * x + y * y;
    // Even identical skip-only histories should never score like shared enthusiasm.
    agreement += (x < 0 && y < 0 ? 1 : 2) * x * y;
    evidence += Math.min(left.likes + left.skips, right.likes + right.skips);
    if (x > 0 && y > 0) shared.push({ tag, weight: x * y });
  }
  // Each card contributes two tags. Shrink sparse evidence toward neutral.
  const confidence = evidence / (evidence + 4);
  const score = energy
    ? Math.round(50 + (50 * confidence * agreement) / energy)
    : 50;
  const tags = shared
    .sort((x, y) => y.weight - x.weight || x.tag.localeCompare(y.tag))
    .slice(0, 2)
    .map((s) => s.tag);
  return {
    score,
    tags,
    qualifies: likesA >= 4 && likesB >= 4 && tags.length > 0 && score >= 65,
  };
}
