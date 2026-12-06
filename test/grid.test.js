import test from "node:test";
import assert from "node:assert/strict";

import { postSummary } from "../src/grid.js";
import { normalizePost } from "../src/normalize.js";
import {
  singlePhotoPost, singleVideoPost, photoCarouselPost, mixedCarouselPost,
} from "./fixtures/posts.js";

const post = (raw) => normalizePost(raw).post;
const counts = (raw) => postSummary(post(raw)).count;

test("header carries the author and what the post holds", () => {
  assert.deepEqual(postSummary(post(mixedCarouselPost())), {
    author: "@someuser",
    title: null,
    count: "1 photo, 2 videos",
  });
});

test("a single-type post names only that type", () => {
  assert.equal(counts(photoCarouselPost()), "3 photos");
  assert.equal(counts(singleVideoPost()), "1 video");
});

test("a zero is left out rather than printed", () => {
  for (const raw of [photoCarouselPost(), singleVideoPost(), singlePhotoPost()]) {
    assert.doesNotMatch(counts(raw), /\b0 /);
  }
});

test("counts are singular or plural as the number requires", () => {
  assert.equal(counts(singlePhotoPost()), "1 photo");
  assert.equal(counts(photoCarouselPost()), "3 photos");
});

test("an unavailable video is still counted - it is in the post", () => {
  // Item 3 of the mixed carousel has no downloadable rendition. The header
  // describes what the post contains, not what is savable.
  const p = post(mixedCarouselPost());
  assert.equal(p.items.filter((i) => i.unavailable).length, 1);
  assert.match(postSummary(p).count, /2 videos/);
});

test("no time appears in the header at all", () => {
  const summary = postSummary(post(mixedCarouselPost()));
  assert.deepEqual(Object.keys(summary).sort(), ["author", "count", "title"]);
  assert.doesNotMatch(JSON.stringify(summary), /\d{4}-\d{2}-\d{2}|\d{2}:\d{2}/);
});
