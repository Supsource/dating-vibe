import test from "node:test";
import assert from "node:assert/strict";
import { nextCards } from "../utils/feed.ts";
const cards = Array.from({ length: 120 }, (_, id) => ({
  id,
  caption: String(id),
  tags: id % 2 ? ["Cats", "Pets"] : ["Pizza", "Food"],
}));
test("shuffle is stable across refresh, distinct across accounts and reversible", () => {
  const first = nextCards(cards, [], "a");
  assert.notDeepEqual(first, nextCards(cards, [], "b"));
  const history = [{ id: first[0], like: true }];
  const next = nextCards(cards, history, "a");
  assert.deepEqual(next, nextCards(cards, structuredClone(history), "a"));
  assert.deepEqual(first, nextCards(cards, history.slice(0, -1), "a"));
});
test("likes and skips independently change exposure", () => {
  function exposure(like) {
    let count = 0;
    for (let i = 0; i < 300; i++) {
      const [id] = nextCards(cards, [{ id: 1, like }], String(i));
      if (id % 2) count++;
    }
    return count;
  }
  assert.ok(exposure(true) > 190);
  assert.ok(exposure(false) < 110);
});
test("filters share history, exhaust without recycling, and never duplicate a swipe", () => {
  const history = [];
  for (const filter of ["Cats", "All"]) {
    while (true) {
      const ids = nextCards(cards, history, "a", filter);
      if (!ids.length) break;
      assert.equal(new Set(ids).size, ids.length);
      for (const id of ids) {
        assert.ok(!history.some((h) => h.id === id));
        if (filter !== "All") assert.ok(cards[id].tags.includes(filter));
      }
      history.push({ id: ids[0], like: history.length % 3 === 0 });
    }
    if (filter === "Cats") assert.equal(history.length, 60);
  }
  assert.equal(history.length, cards.length);
});
test("repeated lines wait until fresh combinations run out", () => {
  const deck = cards
    .slice(0, 4)
    .map((card) => ({ ...card, punchline: card.caption }));
  deck[1].caption = deck[0].caption;
  deck[2].punchline = deck[0].punchline;
  assert.equal(nextCards(deck, [{ id: 0, like: true }], "a")[0], 3);
});
