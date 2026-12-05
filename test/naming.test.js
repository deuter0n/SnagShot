import test from "node:test";
import assert from "node:assert/strict";

import { fileNameFor, downloadPathFor, ROOT_FOLDER } from "../src/naming.js";
import { normalizePost } from "../src/normalize.js";
import {
  singlePhotoPost, singleVideoPost, mixedCarouselPost, carouselOf,
} from "./fixtures/posts.js";

const post = (raw) => normalizePost(raw).post;

test("name is ig_<username>_<shortcode>.<ext> for a single-media post", () => {
  const p = post(singlePhotoPost());
  assert.equal(fileNameFor(p, p.items[0]), "ig_someuser_ABC123xyz_.jpg");
});

test("a single-media post carries no position suffix", () => {
  // A reel and a lone photo are the only thing they are. `_01` promised an
  // `_02` that never comes.
  for (const raw of [singlePhotoPost(), singleVideoPost()]) {
    const p = post(raw);
    assert.equal(p.items.length, 1);
    assert.doesNotMatch(fileNameFor(p, p.items[0]), /_01\./);
  }
});

test("Scenario: Name encodes post and position", () => {
  const p = post(mixedCarouselPost());
  assert.deepEqual(
    p.items.map((i) => fileNameFor(p, i)),
    [
      "ig_someuser_ABC123xyz__01.jpg",
      "ig_someuser_ABC123xyz__02.mp4",
      "ig_someuser_ABC123xyz__03.bin",
    ],
  );
});

test("carousel order is zero-padded so files sort in post order", () => {
  // Normalized from a real 12-slide fixture rather than hand-built: an item's
  // identity and its index must come from the same place, or they drift.
  const p = post(carouselOf(12));
  const names = p.items.map((item) => fileNameFor(p, item));

  assert.equal(names.length, 12);
  assert.deepEqual([...names].sort(), names, "lexical order must equal post order");
  assert.match(names[0], /_01\./);
  assert.match(names[11], /_12\./);
});

test("Scenario: Repeat download yields the same name", () => {
  const a = post(mixedCarouselPost());
  const b = post(mixedCarouselPost());
  for (let i = 0; i < a.items.length; i++) {
    assert.equal(fileNameFor(a, a.items[i]), fileNameFor(b, b.items[i]));
  }
});

test("Scenario: Photo extension / Scenario: Video extension", () => {
  const p = post(mixedCarouselPost());
  assert.match(fileNameFor(p, p.items[0]), /\.jpg$/);
  assert.match(fileNameFor(p, p.items[1]), /\.mp4$/);

  const v = post(singleVideoPost());
  assert.match(fileNameFor(v, v.items[0]), /\.mp4$/);
});

test("every item in a post gets a distinct name", () => {
  const p = post(mixedCarouselPost());
  const names = p.items.map((i) => fileNameFor(p, i));
  assert.equal(new Set(names).size, names.length);
});

test("files sit flat in the extension's folder, not under the author", () => {
  const p = post(singlePhotoPost());
  assert.equal(
    downloadPathFor(p, p.items[0]),
    `${ROOT_FOLDER}/ig_someuser_ABC123xyz_.jpg`,
  );
});

test("Scenario: Download root stays clean", () => {
  const p = post(mixedCarouselPost());
  for (const item of p.items) {
    const path = downloadPathFor(p, item);
    assert.ok(path.startsWith(`${ROOT_FOLDER}/`));
    assert.equal(path.split("/").length, 2, "root / file, no author level");
  }
});

test("a hostile author name cannot add path segments", () => {
  // The author is now part of the file name, so an unsanitized separator
  // would silently create a folder.
  const p = post(singlePhotoPost());
  for (const author of ["../../etc", "a/b", "..", ".", "", "  ", "con:/x"]) {
    const path = downloadPathFor({ ...p, author }, p.items[0]);
    const segments = path.split("/");

    assert.equal(segments.length, 2, `"${author}" must not add path segments`);
    assert.ok(path.startsWith(`${ROOT_FOLDER}/`));
    for (const segment of segments) {
      assert.doesNotMatch(segment, /^\.\.?$/, `"${author}" produced a relative segment`);
      assert.doesNotMatch(segment, /\.\./, `"${author}" produced a traversal`);
    }
  }
});

test("a unicode author name degrades to something filesystem-safe", () => {
  const p = post(singlePhotoPost());
  const path = downloadPathFor({ ...p, author: "ユーザー名" }, p.items[0]);
  assert.match(path, new RegExp(`^${ROOT_FOLDER}/[A-Za-z0-9._-]+$`));
});

test("a post's date never reaches the filename", () => {
  // Names carry the shortcode, which identifies the post exactly and does not
  // depend on a clock, a timezone, or where the machine happens to be.
  const p = post(singlePhotoPost());
  const name = fileNameFor(p, p.items[0]);

  assert.doesNotMatch(name, /\d{8,}/, "no date or timestamp digits");
  assert.match(name, /ABC123xyz_/, "the shortcode identifies the post");
});

test("the shortcode survives verbatim, trailing underscore included", () => {
  // Shortcodes are base64url; trimming one would merge two different posts.
  const p = post(singlePhotoPost());
  assert.ok(fileNameFor(p, p.items[0]).includes("ABC123xyz_"));
});
