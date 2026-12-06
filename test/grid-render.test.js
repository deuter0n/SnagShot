import test from "node:test";
import assert from "node:assert/strict";

import { installDom, byClass, byTag, textOf } from "./helpers/dom-stub.js";
import { normalizePost } from "../src/normalize.js";
import { mixedCarouselPost, photoCarouselPost } from "./fixtures/posts.js";

let teardown;
test.beforeEach(() => { teardown = installDom(); });
test.afterEach(() => teardown());

// Imported after the DOM exists, since the module builds elements on call.
const { renderGrid } = await import("../src/grid.js");

const post = (raw) => normalizePost(raw).post;
const render = (p, options = {}) =>
  renderGrid(p, {
    selected: options.selected ?? new Set(),
    onToggle: () => {},
    isSaved: options.isSaved ?? (() => false),
    onForget: () => {},
  });

test("the grid renders without throwing", () => {
  // The guard this file exists for: a function deleted from grid.js once left
  // every other test green while the popup rendered nothing at all.
  const p = post(mixedCarouselPost());
  assert.doesNotThrow(() => render(p));
});

test("one cell per media item, each with a frame and a bar", () => {
  const grid = render(post(photoCarouselPost()));

  assert.equal(byClass(grid, "cell").length, 3);
  assert.equal(byClass(grid, "thumb").length, 3);
  assert.equal(byClass(grid, "cell-bar").length, 3);
});

test("each frame holds an image", () => {
  const grid = render(post(photoCarouselPost()));
  const images = byTag(grid, "img");

  assert.equal(images.length, 3);
  for (const img of images) assert.match(img.attrs.src, /^https:\/\//);
});

test("the frame carries the item's true aspect ratio", () => {
  const [thumb] = byClass(render(post(photoCarouselPost())), "thumb");
  assert.match(thumb.attrs.style, /aspect-ratio: 0\.8/);
});

test("the bar shows dimensions and the served format", () => {
  const grid = render(post(mixedCarouselPost()));
  const [photo, video] = byClass(grid, "cell-bar");

  assert.match(textOf(photo), /1080x1350/);
  assert.match(textOf(photo), /jpg/);
  assert.match(textOf(video), /mp4/);
});

test("available items are selectable, unavailable ones are not", () => {
  const grid = render(post(mixedCarouselPost()));
  const cells = byClass(grid, "cell");

  assert.equal(byTag(cells[0], "input").length, 1);
  assert.equal(byTag(cells[2], "input").length, 0, "no checkbox on a stream-only item");
  assert.match(textOf(cells[2]), /Stream only/);
});

test("a saved item renders as a button, not a checkbox", () => {
  const grid = render(post(photoCarouselPost()), { isSaved: (i) => i.index === 2 });
  const saved = byClass(grid, "cell--saved");

  assert.equal(saved.length, 1);
  assert.equal(byTag(saved[0], "button").length, 1);
  assert.equal(byTag(saved[0], "input").length, 0);
  assert.equal(byClass(saved[0], "mark--saved").length, 1);
});

test("a selected item's checkbox is checked", () => {
  const grid = render(post(photoCarouselPost()), { selected: new Set([2]) });
  const checked = byTag(grid, "input").filter((i) => i.attrs.checked);

  assert.equal(checked.length, 1);
  assert.match(checked[0].attrs["aria-label"], /item 2 of 3/);
});

// --- shift-click wiring --------------------------------------------------

/** Fire a node's click listener with a synthetic event. */
function click(node, { shiftKey = false } = {}) {
  let prevented = false;
  const event = { shiftKey, preventDefault: () => { prevented = true; } };
  for (const handler of node.listeners.click ?? []) handler(event);
  return prevented;
}

test("shift-click asks for a range and stops the box toggling itself", () => {
  const calls = [];
  const grid = renderGrid(post(photoCarouselPost()), {
    selected: new Set(),
    onToggle: () => calls.push("toggle"),
    onExtend: (index, on) => calls.push(["extend", index, on]),
    isSaved: () => false,
    onForget: () => {},
  });

  const frame = byClass(grid, "frame")[1];
  const prevented = click(frame, { shiftKey: true });

  assert.deepEqual(calls, [["extend", 2, true]]);
  assert.equal(prevented, true, "the label must not also toggle its own box");
});

test("a plain click is left to the checkbox", () => {
  const calls = [];
  const grid = renderGrid(post(photoCarouselPost()), {
    selected: new Set(),
    onToggle: () => calls.push("toggle"),
    onExtend: () => calls.push("extend"),
    isSaved: () => false,
    onForget: () => {},
  });

  const prevented = click(byClass(grid, "frame")[1], { shiftKey: false });

  assert.deepEqual(calls, [], "no range handling without shift");
  assert.equal(prevented, false, "the checkbox toggles as normal");
});

test("shift-clicking a selected item asks to clear the range", () => {
  const calls = [];
  // Rendered already selected, so the state it moves to is "off".
  const grid = renderGrid(post(photoCarouselPost()), {
    selected: new Set([1, 2, 3]),
    onToggle: () => {},
    onExtend: (index, on) => calls.push([index, on]),
    isSaved: () => false,
    onForget: () => {},
  });
  click(byClass(grid, "frame")[2], { shiftKey: true });

  assert.deepEqual(calls.at(-1), [3, false]);
});

// --- a story tray renders like any other set of items -------------------

test("a story tray renders one cell per story", async () => {
  const { normalizeTray } = await import("../src/normalize.js");
  const { storyTray } = await import("./fixtures/posts.js");
  const tray = normalizeTray(storyTray()).post;

  const grid = render(tray);

  assert.equal(byClass(grid, "cell").length, 4);
  assert.equal(byClass(grid, "cell-bar").length, 4);
  assert.equal(byTag(grid, "img").length, 4, "each story has a poster");
});

test("a story cell shows its dimensions and served format", async () => {
  const { normalizeTray } = await import("../src/normalize.js");
  const { storyTray } = await import("./fixtures/posts.js");
  const tray = normalizeTray(storyTray()).post;

  const [photo, , video] = byClass(render(tray), "cell-bar");
  assert.match(textOf(photo), /1080x1920/);
  assert.match(textOf(photo), /jpg/);
  assert.match(textOf(video), /mp4/);
});

test("stories are selectable like any other item", async () => {
  const { normalizeTray } = await import("../src/normalize.js");
  const { storyTray } = await import("./fixtures/posts.js");
  const tray = normalizeTray(storyTray()).post;

  const grid = render(tray, { selected: new Set([2]) });
  assert.equal(byTag(grid, "input").length, 4);
  assert.equal(byTag(grid, "input").filter((i) => i.attrs.checked).length, 1);
});

test("a highlight renders one cell per item, as a story tray does", async () => {
  // A highlight node is a story tray in a different wrapper, so the grid
  // should need nothing new. This is what proves it.
  const { normalizeTray } = await import("../src/normalize.js");
  const { findHighlightTray } = await import("../src/lookup.js");
  const { highlightPage, HIGHLIGHT_ID } = await import("./fixtures/posts.js");
  const tray = normalizeTray(
    findHighlightTray(highlightPage(), HIGHLIGHT_ID), "highlight").post;
  const grid = render(tray);

  assert.equal(byClass(grid, "cell").length, tray.items.length);
  assert.equal(byClass(grid, "cell").length, 3);
  for (const cell of byClass(grid, "cell")) {
    assert.match(textOf(cell), /\d+\s*[x×]\s*\d+/i, "each cell shows its size");
  }
});
