import test from "node:test";
import assert from "node:assert/strict";

import { recognizePostUrl, UNSUPPORTED } from "../src/url.js";

// Scenario names mirror specs/post-media-lookup/spec.md -
// "Supported post URL recognition".

test("Scenario: Post permalink is recognized", () => {
  const result = recognizePostUrl("https://www.instagram.com/p/ABC123/");
  assert.deepEqual(result, {
    supported: true,
    shortcode: "ABC123",
    kind: "post",
  });
});

test("Scenario: Reel permalink is recognized", async (t) => {
  // Instagram serves reel permalinks under both spellings.
  for (const form of ["reel", "reels"]) {
    await t.test(`/${form}/`, () => {
      assert.deepEqual(
        recognizePostUrl(`https://www.instagram.com/${form}/XYZ789/`),
        { supported: true, shortcode: "XYZ789", kind: "reel" },
      );
    });
  }
});

test("/reels/ sections that are not a post are rejected", async (t) => {
  const sections = {
    "the reels feed": "https://www.instagram.com/reels/",
    audio: "https://www.instagram.com/reels/audio/123456/",
    trending: "https://www.instagram.com/reels/trending/",
  };
  for (const [label, href] of Object.entries(sections)) {
    await t.test(label, () => {
      assert.deepEqual(recognizePostUrl(href), {
        supported: false,
        reason: UNSUPPORTED.NOT_A_POST,
      });
    });
  }
});

test("Scenario: Query strings and fragments are tolerated", async (t) => {
  const bare = recognizePostUrl("https://www.instagram.com/p/ABC123/");

  const variants = {
    "query string": "https://www.instagram.com/p/ABC123/?igsh=NTc4&img_index=2",
    fragment: "https://www.instagram.com/p/ABC123/#comments",
    "trailing segment": "https://www.instagram.com/p/ABC123/liked_by/",
    "no trailing slash": "https://www.instagram.com/p/ABC123",
    "all at once": "https://www.instagram.com/p/ABC123/liked_by/?igsh=NTc4#c",
  };

  for (const [label, href] of Object.entries(variants)) {
    await t.test(label, () => {
      assert.deepEqual(
        recognizePostUrl(href),
        bare,
        `${label} should resolve to the same post as the bare permalink`,
      );
    });
  }
});

test("Scenario: Non-permalink Instagram pages are unsupported", async (t) => {
  const pages = {
    feed: "https://www.instagram.com/",
    profile: "https://www.instagram.com/someuser/",
    explore: "https://www.instagram.com/explore/",
    "saved collection": "https://www.instagram.com/someuser/saved/",
    "stories (out of scope)": "https://www.instagram.com/stories/someuser/123/",
    "permalink with no shortcode": "https://www.instagram.com/p/",
  };

  for (const [label, href] of Object.entries(pages)) {
    await t.test(label, () => {
      assert.deepEqual(recognizePostUrl(href), {
        supported: false,
        reason: UNSUPPORTED.NOT_A_POST,
      });
    });
  }
});

test("Scenario: Non-Instagram pages are unsupported", async (t) => {
  await t.test("another host entirely", () => {
    assert.deepEqual(recognizePostUrl("https://example.com/"), {
      supported: false,
      reason: UNSUPPORTED.NOT_INSTAGRAM,
    });
  });

  await t.test("a host that mimics the permalink shape", () => {
    assert.deepEqual(recognizePostUrl("https://example.com/p/ABC123/"), {
      supported: false,
      reason: UNSUPPORTED.NOT_INSTAGRAM,
    });
  });

  await t.test("a lookalike hostname is not Instagram", () => {
    assert.deepEqual(recognizePostUrl("https://instagram.com.evil.test/p/A1/"), {
      supported: false,
      reason: UNSUPPORTED.NOT_INSTAGRAM,
    });
  });

  await t.test("browser-internal pages", () => {
    assert.deepEqual(recognizePostUrl("chrome://extensions/"), {
      supported: false,
      reason: UNSUPPORTED.NOT_A_URL,
    });
  });

  await t.test("a string that is not a URL", () => {
    assert.deepEqual(recognizePostUrl("not a url at all"), {
      supported: false,
      reason: UNSUPPORTED.NOT_A_URL,
    });
  });
});

