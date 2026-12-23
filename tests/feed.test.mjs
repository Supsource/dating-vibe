import test from "node:test";
import assert from "node:assert/strict";
import { nextCards, updateDeck } from "../utils/feed.ts";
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

test("the exposed card becomes the front on every like and skip, even after polling", () => {
  let deck = updateDeck(cards, [], "a", "All");
  const history = [];
  while (deck.ids.length) {
    const [front, preview] = deck.ids;
    history.push({ id: front, like: history.length % 2 === 0 });
    deck = updateDeck(cards, [...history], "a", "All", deck);
    assert.equal(deck.ids[0], preview);
    assert.equal(
      updateDeck(cards, structuredClone(history), "a", "All", deck),
      deck,
    );
  }
  assert.equal(new Set(history.map((h) => h.id)).size, cards.length);
});
test("undo restores the swiped card and filters and accounts reset previews", () => {
  const first = updateDeck(cards, [], "a", "All");
  const history = [{ id: first.ids[0], like: false }];
  const next = updateDeck(cards, history, "a", "All", first);
  assert.deepEqual(
    updateDeck(cards, [], "a", "All", next).ids.slice(0, 2),
    first.ids.slice(0, 2),
  );
  assert.deepEqual(
    updateDeck(cards, history, "a", "Cats", next).ids,
    nextCards(cards, history, "a", "Cats"),
  );
  assert.deepEqual(
    updateDeck(cards, [], "b", "All", next).ids,
    nextCards(cards, [], "b"),
  );
});
test("uploads wake an empty deck and keep the preview stable with sparse IDs", () => {
  const deck = updateDeck([], [], "member", "All");
  const uploads = cards
    .slice(0, 4)
    .map((card, i) => ({ ...card, id: 10021 + 2 * i }));
  const live = updateDeck(uploads, [], "member", "All", deck);
  assert.equal(live.ids.length, uploads.length);
  const updated = updateDeck(
    [...uploads, { ...cards[6], id: 10100 }],
    [],
    "member",
    "All",
    live,
  );
  assert.deepEqual(updated.ids.slice(0, 2), live.ids.slice(0, 2));
  const after = updateDeck(
    uploads,
    [{ id: live.ids[0], like: true }],
    "member",
    "All",
    live,
  );
  assert.equal(after.ids[0], live.ids[1]);
});

test("all five preloaded cards advance in order through rapid swipes", () => {
  let deck = updateDeck(cards, [], "user", "All");
  for (let i = 0; i < 20; i++) {
    const [id, ...preloaded] = deck.ids;
    assert.equal(preloaded.length, 5);
    deck = updateDeck(
      cards,
      [...deck.history, { id, like: i % 2 === 0 }],
      "user",
      "All",
      deck,
    );
    assert.deepEqual(deck.ids.slice(0, 5), preloaded);
  }
});
