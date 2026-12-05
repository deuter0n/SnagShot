import test from "node:test";
import assert from "node:assert/strict";

import { normalizeTray, normalizePost } from "../src/normalize.js";
import { postSummary } from "../src/grid.js";
import { itemKey, isAvailable } from "../src/media.js";
import { fileNameFor, downloadPathFor, ROOT_FOLDER } from "../src/naming.js";
import { findStoryTray } from "../src/lookup.js";
import { storyTray, storyPage, photoCarouselPost } from "./fixtures/posts.js";

const ok = (tray) => {
  const result = normalizeTray(tray);
  assert.equal(result.ok, true);
  return result.post;
};

test("Scenario: A story tray returns every current story", () => {
  assert.equal(ok(storyTray()).items.length, 4);
});

test("Scenario: A story's author is taken from its tray", () => {
  // The item's own `user` holds only numeric ids, so this can only come from
  // the tray. Getting it wrong yields "unknown" or a number in every filename.
  const post = ok(storyTray("charuwat"));
  assert.equal(post.author, "charuwat");
  assert.doesNotMatch(post.author, /^\d+$/);
});

test("a story's identity is its own code, not a position", () => {
  const [first, second] = ok(storyTray()).items;
  assert.equal(first.identity, "S101xyz");
  assert.equal(second.identity, "S102xyz");
  assert.doesNotMatch(first.identity, /_\d\d$/);
});

test("stories keep an index so they can still be selected", () => {
  // Selection and range-extension are keyed on index, not identity.
  assert.deepEqual(ok(storyTray()).items.map((i) => i.index), [1, 2, 3, 4]);
});

test("Scenario: A story is named without a position", () => {
  const post = ok(storyTray());
  assert.equal(fileNameFor(post, post.items[0]), "ig_someuser_S101xyz.jpg");
  assert.doesNotMatch(fileNameFor(post, post.items[0]), /_01\./);
});

test("Scenario: Two stories by one author do not collide", () => {
  const post = ok(storyTray());
  const names = post.items.map((item) => fileNameFor(post, item));
  assert.equal(new Set(names).size, names.length);
});

test("a story video is named with its own extension", () => {
  const post = ok(storyTray());
  assert.match(fileNameFor(post, post.items[2]), /\.mp4$/);
  assert.match(fileNameFor(post, post.items[0]), /\.jpg$/);
});

test("stories land in the same flat folder as everything else", () => {
  const post = ok(storyTray());
  const path = downloadPathFor(post, post.items[0]);
  assert.ok(path.startsWith(`${ROOT_FOLDER}/`));
  assert.equal(path.split("/").length, 2);
});

test("the already-downloaded record keys a story on its own code", () => {
  const post = ok(storyTray());
  assert.equal(itemKey(post, post.items[0]), "S101xyz");
  const keys = post.items.map((item) => itemKey(post, item));
  assert.equal(new Set(keys).size, keys.length);
});

test("story photos and videos are classified and sized as any other media", () => {
  const items = ok(storyTray()).items;
  assert.deepEqual(items.map((i) => i.kind), ["photo", "photo", "video", "photo"]);
  for (const item of items) {
    assert.ok(isAvailable(item), "every story in this tray is downloadable");
    assert.ok(item.max.width > 0 && item.max.height > 0);
    assert.ok(item.poster, "a poster for the grid");
  }
});

test("a tray with nothing in it is unreadable, not an empty post", () => {
  for (const bad of [null, {}, { items: null }, { items: [] }]) {
    const result = normalizeTray(bad);
    assert.equal(result.ok, false);
    assert.equal(result.reason, "unreadable");
  }
});

// --- choosing the tray the address names --------------------------------

test("Scenario: The named user's tray is chosen", () => {
  const page = storyPage();
  assert.equal(findStoryTray(page, "someuser").user.username, "someuser");
  assert.equal(findStoryTray(page, "otheruser").user.username, "otheruser");
});

test("the tray is found inside the wrapper the page actually uses", () => {
  // The real payload is buried under Meta's module-loader bookkeeping.
  const wrapped = { require: [["X", "h", null, [{ __bbox: { result: { data: {
    xdt_api__v1__feed__reels_media: storyPage(),
  } } } }]]] };
  assert.equal(findStoryTray(wrapped, "someuser").items.length, 4);
});

test("Scenario: The named user has no tray on the page", () => {
  // Returning someone else's stories would be worse than failing.
  assert.equal(findStoryTray(storyPage(), "nobody"), null);
});

test("matching a username ignores case", () => {
  assert.ok(findStoryTray(storyPage(), "SomeUser"));
});

test("a tray without items is not accepted as a match", () => {
  const page = { reels_media: [{ user: { username: "someuser" }, items: null }] };
  assert.equal(findStoryTray(page, "someuser"), null);
});

test("a payload with no trays at all yields nothing", () => {
  for (const root of [null, {}, { reels_media: [] }, []]) {
    assert.equal(findStoryTray(root, "someuser"), null);
  }
});

// --- how a tray is presented --------------------------------------------

test("Scenario: Stories are labelled as stories", () => {
  // "3 photos, 1 video" would read the same for a four-slide carousel, and
  // the two behave differently - one expires.
  const summary = postSummary(ok(storyTray()));
  assert.equal(summary.author, "@someuser");
  assert.equal(summary.count, "4 stories");
});

test("one story reads as singular", () => {
  const tray = storyTray();
  tray.items = tray.items.slice(0, 1);
  assert.equal(postSummary(ok(tray)).count, "1 story");
});

test("Scenario: A post is not labelled as stories", () => {
  const post = normalizePost(photoCarouselPost()).post;
  assert.equal(postSummary(post).count, "3 photos");
  assert.doesNotMatch(postSummary(post).count, /stor/);
});

// --- a story's video -----------------------------------------------------
//
// Captured from a live story page: `video_versions` entries carry ONLY `type`
// and `url`. Posts size their renditions individually; stories size nothing
// and publish `original_width`/`original_height` on the item instead.

const storyVideo = (username = "someuser") =>
  ok(storyTray(username)).items.find((item) => item.kind === "video");

test("Scenario: A story's video is downloadable", () => {
  // It reported "Stream only" in the popup while every test passed, because
  // the fixture had invented the dimensions the real payload omits.
  const video = storyVideo();
  assert.equal(isAvailable(video), true, "a story video must be downloadable");
  assert.equal(video.max.format, "mp4");
});

test("an unsized story rendition takes the item's own dimensions", () => {
  const video = storyVideo();
  assert.equal(video.max.width, 1080);
  assert.equal(video.max.height, 1920);
  assert.ok(Math.abs(video.aspect - 1080 / 1920) < 0.001,
    "a 9:16 story must not be drawn square");
});

test("every story video rendition survives normalization", () => {
  // Dropping the unsized ones silently would leave a shorter ladder and a
  // worse pick, with nothing failing.
  assert.equal(storyVideo().renditions.length, 3);
});

test("where renditions tie on size, Instagram's own order decides", () => {
  // All three are the same dimensions, so area cannot rank them. The first is
  // Instagram's best. See largestRendition - a tie keeps the earlier.
  const video = storyVideo();
  assert.equal(video.max.url, video.renditions[0].url);
});

test("a story video's poster is not a square crop", () => {
  const video = storyVideo();
  assert.ok(video.poster, "a video needs a poster frame");
  assert.doesNotMatch(video.poster, /150x150|240x240/);
});
