import test from "node:test";
import assert from "node:assert/strict";

import { normalizeTray } from "../src/normalize.js";
import { findHighlightTray } from "../src/lookup.js";
import { postSummary } from "../src/grid.js";
import { fileNameFor } from "../src/naming.js";
import { itemKey, isAvailable } from "../src/media.js";
import { recognizePostUrl } from "../src/url.js";
import {
  HIGHLIGHT_ID, highlightPage, highlightPageWithout, storyTray,
} from "./fixtures/posts.js";

const trayOf = (page = highlightPage(), id = HIGHLIGHT_ID) =>
  findHighlightTray(page, id);

const ok = (tray) => {
  const result = normalizeTray(tray, "highlight");
  assert.equal(result.ok, true);
  return result.post;
};

// --- finding it ----------------------------------------------------------

test("Scenario: The matching highlight is chosen", () => {
  const page = highlightPage({ alsoHolding: ["17911111111111111", "17922222222222222"] });
  const tray = trayOf(page);
  assert.ok(tray, "the addressed highlight must be found");
  assert.equal(tray.id, `highlight:${HIGHLIGHT_ID}`);
});

test("Scenario: The address identifier is matched against the published form", () => {
  // The address carries a bare number; the payload prefixes it.
  const tray = trayOf();
  assert.equal(tray.id, `highlight:${HIGHLIGHT_ID}`);
  assert.doesNotMatch(HIGHLIGHT_ID, /highlight:/);
});

test("Scenario: An absent highlight is not substituted", () => {
  // The page holds highlights, just not this one. Returning another would
  // hand back a collection nobody asked for.
  assert.equal(findHighlightTray(highlightPageWithout(), HIGHLIGHT_ID), null);
});

test("the first edge is not taken on trust", () => {
  const page = highlightPage({ alsoHolding: ["17911111111111111"] });
  const first = page.data.xdt_api__v1__feed__reels_media__connection.edges[0].node;
  assert.notEqual(first.id, `highlight:${HIGHLIGHT_ID}`, "fixture must list another first");
  assert.equal(trayOf(page).id, `highlight:${HIGHLIGHT_ID}`);
});

test("Scenario: Paging over collections does not truncate one", () => {
  // page_info's cursor pages over HIGHLIGHTS, not over one highlight's
  // items. A further page means more collections, never a partial one.
  const page = highlightPage({ hasNextPage: true });
  const tray = trayOf(page);
  assert.ok(tray);
  assert.equal(ok(tray).items.length, 3, "items arrive whole");
});

test("a story page's payload is not mistaken for a highlight", () => {
  assert.equal(findHighlightTray({ reels_media: [storyTray()] }, HIGHLIGHT_ID), null);
});

// --- normalizing it ------------------------------------------------------

test("Scenario: Every item is returned", () => {
  assert.equal(ok(trayOf()).items.length, 3);
});

test("a highlight's author is its tray's username, not a numeric id", () => {
  const post = ok(trayOf());
  assert.equal(post.author, "someuser");
  assert.doesNotMatch(post.author, /^\d+$/);
});

test("a highlight item's identity is its own code", () => {
  const [first] = ok(trayOf()).items;
  assert.equal(first.identity, first.identity.replace(/_\d\d$/, ""),
    "no position suffix: a highlight item is not the Nth of anything");
  assert.doesNotMatch(fileNameFor(ok(trayOf()), first), /_01\./);
});

test("a highlight's video is downloadable, like a story's", () => {
  // Same payload shape: video_versions entries carrying only type and url.
  const video = ok(trayOf()).items.find((i) => i.kind === "video");
  assert.ok(video, "the fixture holds a video");
  assert.equal(isAvailable(video), true);
  assert.equal(video.max.format, "mp4");
  assert.equal(video.max.width, 1080);
});

test("two items of one highlight do not share a key", () => {
  const post = ok(trayOf());
  const keys = post.items.map((item) => itemKey(post, item));
  assert.equal(new Set(keys).size, keys.length);
});

// --- showing it ----------------------------------------------------------

test("Scenario: A highlight is named", () => {
  const summary = postSummary(ok(trayOf()));
  assert.equal(summary.author, "@someuser");
  assert.equal(summary.title, "Japan 2024");
  assert.match(summary.count, /stories/, "a highlight's items are stories");
});

test("Scenario: A highlight with no title is still shown", () => {
  const tray = trayOf(highlightPage({ title: "" }));
  const summary = postSummary(ok(tray));
  assert.equal(summary.title, null, "null, so the popup can omit it outright");
  assert.equal(summary.author, "@someuser");
});

test("a story tray still reports no title", () => {
  const summary = postSummary(normalizeTray(storyTray()).post);
  assert.equal(summary.title, null);
  assert.match(summary.count, /stories/);
});

// --- addressing it -------------------------------------------------------

test("a highlight address reaches the highlight the payload holds", () => {
  // The two halves meet here: what recognition extracts is what lookup
  // matches against.
  const address = recognizePostUrl(
    `https://www.instagram.com/stories/highlights/${HIGHLIGHT_ID}/`);
  assert.equal(address.kind, "highlight");
  assert.ok(findHighlightTray(highlightPage(), address.highlightId));
});
