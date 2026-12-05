import test from "node:test";
import assert from "node:assert/strict";

import { mergeSaved, removeSaved } from "../src/saved.js";

// Item keys, not filenames: the record tracks whether an item has been saved,
// which is a fact about the item rather than about what it was called.
const A = "ABC123xyz_#1";
const B = "ABC123xyz_#2";
const C = "XYZ789abc#1";

test("new keys are added to the record", () => {
  assert.deepEqual(mergeSaved([], [A, B]), [A, B]);
  assert.deepEqual(mergeSaved([A], [B]), [A, B]);
});

test("saving the same item twice does not duplicate it", () => {
  assert.deepEqual(mergeSaved([A, B], [A]), [B, A]);
  assert.deepEqual(mergeSaved([], [A, A, A]), [A]);
});

test("re-saving moves an entry to the most recent end", () => {
  // Order is what the cap trims against, so a re-save must not leave the
  // entry sitting near the end that gets dropped.
  assert.deepEqual(mergeSaved([A, B, C], [A]), [B, C, A]);
});

test("the record is capped, dropping the oldest", () => {
  const many = Array.from({ length: 2000 }, (_, i) => `f${i}`);
  const merged = mergeSaved(many, [A]);

  assert.equal(merged.length, 2000);
  assert.equal(merged.at(-1), A, "the newest survives");
  assert.equal(merged[0], "f1", "the oldest is dropped");
});

test("forgetting one key leaves the rest", () => {
  assert.deepEqual(removeSaved([A, B, C], B), [A, C]);
  assert.deepEqual(removeSaved([A], A), []);
});

test("forgetting something absent changes nothing", () => {
  assert.deepEqual(removeSaved([A, B], C), [A, B]);
});

test("merging does not mutate what it was given", () => {
  const existing = [A];
  mergeSaved(existing, [B]);
  assert.deepEqual(existing, [A]);
});
