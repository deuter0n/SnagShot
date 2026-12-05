import test from "node:test";
import assert from "node:assert/strict";

import { normalizePost } from "../src/normalize.js";
import { UNAVAILABLE, isAvailable } from "../src/media.js";
import {
  singlePhotoPost,
  singleVideoPost,
  photoCarouselPost,
  mixedCarouselPost,
  unevenCarouselPost,
  storyPage,
} from "./fixtures/posts.js";

const ok = (raw) => {
  const result = normalizePost(raw);
  assert.equal(result.ok, true, "expected normalization to succeed");
  return result.post;
};

// --- Complete media item enumeration -------------------------------------

test("Scenario: Single-media post", () => {
  const post = ok(singlePhotoPost());
  assert.equal(post.items.length, 1);
  assert.equal(post.items[0].index, 1);
});

test("Scenario: Carousel returns all slides", () => {
  const post = ok(photoCarouselPost());
  assert.equal(post.items.length, 3);
  assert.deepEqual(
    post.items.map((i) => i.index),
    [1, 2, 3],
    "items keep the post's display order",
  );
});

test("post identity comes from the post, never from a slide", () => {
  const post = ok(mixedCarouselPost());
  assert.equal(post.shortcode, "ABC123xyz_");
  // Slides carry only a partial `user`; the username exists solely on the post.
  assert.equal(post.author, "someuser");
  assert.equal(post.takenAt.toISOString(), "2025-11-14T14:30:25.000Z");
});

test("a post without a usable date still normalizes", () => {
  const raw = singlePhotoPost();
  delete raw.taken_at;
  assert.equal(ok(raw).takenAt, null);
});

// --- Rendition ladder ----------------------------------------------------

test("Scenario: Largest rendition is identified", () => {
  const [item] = ok(singlePhotoPost()).items;
  assert.equal(item.renditions.length, 6, "four aspect-correct sizes plus two square crops");
  assert.deepEqual(
    { width: item.max.width, height: item.max.height },
    { width: 1080, height: 1350 },
  );
});

test("Scenario: Smaller-than-usual item reports its real size", () => {
  const items = ok(unevenCarouselPost()).items;
  assert.equal(items[0].max.width, 1080);
  assert.equal(items[2].max.width, 640, "reports its own ceiling, not the post's");
});

test("format is read from the URL path, ignoring the query string", () => {
  const [photo] = ok(singlePhotoPost()).items;
  assert.equal(photo.max.format, "jpg");
  const [video] = ok(singleVideoPost()).items;
  assert.equal(video.max.format, "mp4");
});

test("thumbnails use the smallest rendition OF THE RIGHT SHAPE", () => {
  const [item] = ok(singlePhotoPost()).items;

  // 320x400 is the smallest that is still 4:5. The 240 and 150 entries below
  // it are square crops - cheaper, and the wrong picture.
  assert.match(item.poster, /320x400/, "opening the popup should not fetch full-size images");
  assert.doesNotMatch(item.poster, /150x150|240x240/, "a square crop is not this photo");
});

test("a poster is always the same shape as what will be downloaded", () => {
  // The invariant the bug broke: an aspect-correct frame filled with an
  // already-cropped picture crops it twice over.
  for (const raw of [singlePhotoPost(), singleVideoPost(), mixedCarouselPost(), unevenCarouselPost()]) {
    for (const item of ok(raw).items) {
      if (!item.poster || !item.aspect) continue;
      const [, w, h] = /p(\d+)x(\d+)/.exec(item.poster) ?? [];
      if (!w) continue;

      assert.ok(
        Math.abs(Number(w) / Number(h) - item.aspect) < 0.02,
        `poster ${w}x${h} does not match the item's ${item.aspect.toFixed(3)}`,
      );
    }
  }
});

// --- Media type classification -------------------------------------------

test("Scenario: Video item carries a poster", () => {
  const [item] = ok(singleVideoPost()).items;
  assert.equal(item.kind, "video");
  assert.ok(item.poster, "poster frame comes from image_versions2");
});

test("no duration is carried, because Instagram publishes none", () => {
  // Measured, not assumed: a scan for any duration-shaped key found none on a
  // reel or on a carousel slide. An earlier version read `video_duration`,
  // a field that never arrives, and its fixture invented the key to match.
  const raw = JSON.stringify([singleVideoPost(), mixedCarouselPost()]);
  assert.doesNotMatch(raw, /duration/i, "fixtures must not invent the field");

  for (const item of ok(singleVideoPost()).items) {
    assert.equal(item.durationMs, undefined);
  }
});

test("a story's video renditions publish no dimensions", () => {
  // The fixture must keep omitting them. Inventing width and height here is
  // precisely what hid the stream-only bug: the code read a field the live
  // payload does not send, and every test agreed with it.
  for (const tray of storyPage().reels_media) {
    for (const item of tray.items) {
      for (const rendition of item.video_versions ?? []) {
        assert.deepEqual(Object.keys(rendition).sort(), ["type", "url"],
          "captured shape is type and url, nothing else");
      }
    }
  }
});

test("Scenario: Mixed carousel classifies each item independently", () => {
  const items = ok(mixedCarouselPost()).items;
  assert.deepEqual(
    items.map((i) => i.kind),
    ["photo", "video", "video"],
  );
});

test("video is detected from its renditions even if media_type drifts", () => {
  const raw = singleVideoPost();
  raw.media_type = 999;
  assert.equal(ok(raw).items[0].kind, "video");
});

// --- Video renditions restricted to downloadable files -------------------

test("Scenario: Self-contained video rendition is exposed", () => {
  const item = ok(mixedCarouselPost()).items[1];
  assert.equal(item.unavailable, null);
  assert.equal(item.max.width, 1080);
  assert.equal(item.max.format, "mp4");
  assert.ok(isAvailable(item));
});

test("Scenario: Segmented-only video is marked unavailable", () => {
  const item = ok(mixedCarouselPost()).items[2];
  assert.equal(item.unavailable, UNAVAILABLE.NO_DOWNLOADABLE_RENDITION);
  assert.equal(item.max, null);
  assert.equal(isAvailable(item), false);
});

test("the DASH manifest never becomes a rendition", () => {
  for (const item of ok(mixedCarouselPost()).items) {
    for (const rendition of item.renditions) {
      assert.match(rendition.url, /^https:\/\//);
      assert.doesNotMatch(rendition.url, /MPD|manifest|\.mpd/i);
    }
  }
});

// --- Unreadable input ----------------------------------------------------

test("Scenario: Unreadable response is reported as such, never as an empty post", () => {
  for (const bad of [null, undefined, {}, [], "nope", 42, { carousel_media: [] }]) {
    const result = normalizePost(bad);
    assert.equal(result.ok, false, `expected failure for ${JSON.stringify(bad)}`);
    assert.equal(result.reason, "unreadable");
  }
});

test("a post whose renditions are all malformed yields unavailable items, not a crash", () => {
  const raw = singlePhotoPost();
  raw.image_versions2 = { candidates: [{ url: null }, { width: "wide" }] };
  const [item] = ok(raw).items;
  assert.equal(item.unavailable, UNAVAILABLE.NO_DOWNLOADABLE_RENDITION);
});

// --- true aspect ratio ---------------------------------------------------

test("items carry the aspect ratio of what will be downloaded", () => {
  const [photo] = ok(singlePhotoPost()).items;
  assert.equal(photo.aspect, 1080 / 1350, "portrait photo keeps its shape");

  const [video] = ok(singleVideoPost()).items;
  assert.equal(video.aspect, 1080 / 1920, "vertical video keeps its shape");
});

test("an unavailable item still has an aspect, taken from its poster", () => {
  const item = ok(mixedCarouselPost()).items[2];
  assert.equal(item.max, null);
  assert.equal(item.aspect, 1080 / 1920, "the tile can still be shaped correctly");
});

test("aspect is null rather than NaN when nothing has dimensions", () => {
  const raw = singlePhotoPost();
  raw.image_versions2 = { candidates: [] };
  assert.equal(ok(raw).items[0].aspect, null);
});
