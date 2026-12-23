import test from "node:test";
import assert from "node:assert/strict";
import { ReactionQueue } from "../utils/reactions.ts";

test("slow saves, stale polls and rapid undo keep swipe order", async () => {
  const saved = [],
    a = { id: 1, like: true },
    b = { id: 2, like: false };
  const gate = Promise.withResolvers(),
    finished = Promise.withResolvers();
  const queue = new ReactionQueue(finished.resolve, finished.reject);
  const stale = queue.snapshot();
  queue.enqueue(a, async () => {
    await gate.promise;
    saved.push(a);
  });
  queue.enqueue(b, async () => {
    saved.push(b);
  });
  assert.deepEqual(stale([]).history, [a, b]);
  queue.enqueue({ id: 2, like: null }, async () => {
    assert.deepEqual(saved, [a, b]);
    saved.pop();
  });
  const poll = queue.snapshot();
  gate.resolve();
  await finished.promise;
  assert.deepEqual(poll([a, b]).history, [a]);
  assert.deepEqual(queue.snapshot()(saved).history, [a]);
  assert.deepEqual(queue.snapshot()([]).history, []);
});
test("a failed reaction reconciles without losing the next write or repeating a match", async () => {
  const errors = [],
    finished = Promise.withResolvers();
  const queue = new ReactionQueue(finished.resolve, (e) =>
    errors.push(e.message),
  );
  let matches = 0;
  const good = { id: 3, like: true };
  queue.enqueue({ id: 2, like: false }, async () => {
    throw Error("offline");
  });
  queue.enqueue(good, async () => () => {
    matches++;
  });
  await finished.promise;
  const poll = queue.snapshot(),
    other = queue.snapshot();
  const result = poll([good]);
  assert.deepEqual(result.history, [good]);
  result.notify();
  other([good]).notify();
  assert.equal(matches, 1);
  assert.deepEqual(errors, ["offline"]);
});
