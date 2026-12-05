import test from "node:test";
import assert from "node:assert/strict";

import {
  emptySelection, toggle, toggleRange, selectAll, clearAll,
  selectedItems, selectedCount, canDownload, downloadLabel,
} from "../src/selection.js";
import { normalizePost } from "../src/normalize.js";
import { photoCarouselPost, mixedCarouselPost } from "./fixtures/posts.js";

const itemsOf = (raw) => normalizePost(raw).post.items;

test("Scenario: Individual selection", () => {
  const items = itemsOf(photoCarouselPost());
  let selection = emptySelection();
  selection = toggle(selection, items, 1, true);
  selection = toggle(selection, items, 3, true);

  assert.equal(selectedCount(selection), 2);
  assert.deepEqual(selectedItems(selection, items).map((i) => i.index), [1, 3]);
});

test("deselecting removes just that item", () => {
  const items = itemsOf(photoCarouselPost());
  let selection = selectAll(items);
  selection = toggle(selection, items, 2, false);
  assert.deepEqual(selectedItems(selection, items).map((i) => i.index), [1, 3]);
});

test("Scenario: Select all and clear all", () => {
  const items = itemsOf(photoCarouselPost());
  const all = selectAll(items);
  assert.equal(selectedCount(all), 3);
  assert.equal(selectedCount(clearAll()), 0);
});

test("Scenario: Nothing selected", () => {
  assert.equal(canDownload(emptySelection()), false);
  assert.equal(downloadLabel(emptySelection()), "Download");
});

test("the download action becomes available on first selection", () => {
  const items = itemsOf(photoCarouselPost());
  const selection = toggle(emptySelection(), items, 1, true);
  assert.equal(canDownload(selection), true);
  assert.equal(downloadLabel(selection), "Download 1");
});

test("Scenario: Select-all skips unavailable items", () => {
  const items = itemsOf(mixedCarouselPost());
  // Item 3 is a video offering only an adaptive manifest.
  assert.equal(items[2].unavailable, "no-downloadable-rendition");

  const selection = selectAll(items);
  assert.deepEqual([...selection].sort(), [1, 2]);
  assert.equal(selection.has(3), false);
});

test("Scenario: Unavailable item cannot be selected", () => {
  const items = itemsOf(mixedCarouselPost());
  const selection = toggle(emptySelection(), items, 3, true);
  assert.equal(selection.size, 0, "an unavailable item never enters the selection");
});

test("toggling an index that does not exist changes nothing", () => {
  const items = itemsOf(photoCarouselPost());
  assert.equal(toggle(emptySelection(), items, 99, true).size, 0);
});

test("selection operations do not mutate the set handed to them", () => {
  const items = itemsOf(photoCarouselPost());
  const original = emptySelection();
  toggle(original, items, 1, true);
  assert.equal(original.size, 0);
});

// --- shift-click ranges --------------------------------------------------

/** A post of n items, with the given positions offering nothing to download. */
const spread = (n, unavailable = []) =>
  Array.from({ length: n }, (_, i) => {
    const blocked = unavailable.includes(i + 1);
    return {
      index: i + 1,
      max: blocked ? null : { url: "https://x.test/a.jpg", width: 10, height: 10, format: "jpg" },
      unavailable: blocked ? "no-downloadable-rendition" : null,
    };
  });

test("a range fills forward from the anchor", () => {
  const items = spread(8);
  const selection = toggleRange(new Set([2]), items, 2, 6, true);
  assert.deepEqual([...selection].sort((a, b) => a - b), [2, 3, 4, 5, 6]);
});

test("a range fills backward just the same", () => {
  // Shift-clicking above the anchor is the same span, read the other way.
  const items = spread(8);
  assert.deepEqual(
    [...toggleRange(new Set([6]), items, 6, 2, true)].sort((a, b) => a - b),
    [2, 3, 4, 5, 6],
  );
});

test("a range clears when the clicked item is being deselected", () => {
  const items = spread(8);
  const all = new Set([1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual([...toggleRange(all, items, 3, 6, false)].sort((a, b) => a - b), [1, 2, 7, 8]);
});

test("a range steps over items with nothing to download", () => {
  const items = spread(8, [4, 5]);
  const selection = toggleRange(new Set(), items, 2, 7, true);

  assert.deepEqual([...selection].sort((a, b) => a - b), [2, 3, 6, 7]);
  assert.equal(selection.has(4), false, "a stream-only item stays unselected");
});

test("a range honours a caller's own rule about what is selectable", () => {
  // The popup also excludes anything already downloaded.
  const items = spread(8);
  const alreadySaved = new Set([3, 4]);
  const selection = toggleRange(
    new Set(), items, 1, 6, true,
    (item) => !alreadySaved.has(item.index),
  );

  assert.deepEqual([...selection].sort((a, b) => a - b), [1, 2, 5, 6]);
});

test("a range of one touches only that item", () => {
  const items = spread(8);
  assert.deepEqual([...toggleRange(new Set(), items, 4, 4, true)], [4]);
});

test("a range leaves items outside it alone", () => {
  const items = spread(8);
  const selection = toggleRange(new Set([1, 8]), items, 3, 5, true);
  assert.ok(selection.has(1) && selection.has(8), "untouched ends survive");
});

test("toggleRange does not mutate the set it is given", () => {
  const items = spread(8);
  const original = new Set([1]);
  toggleRange(original, items, 1, 5, true);
  assert.deepEqual([...original], [1]);
});
