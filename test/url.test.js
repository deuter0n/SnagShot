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


// --- story addresses ----------------------------------------------------

test("Scenario: Story address is recognized", () => {
  assert.deepEqual(recognizePostUrl("https://www.instagram.com/stories/someuser/"), {
    supported: true,
    kind: "story",
    username: "someuser",
  });
});

test("Scenario: Story address naming one story is recognized", async (t) => {
  // Both forms resolve to the whole tray; the id is recognised then dropped.
  const bare = recognizePostUrl("https://www.instagram.com/stories/someuser/");
  for (const href of [
    "https://www.instagram.com/stories/someuser/3511122233344455566/",
    "https://www.instagram.com/stories/someuser/3511122233344455566/?igsh=abc",
  ]) {
    await t.test(href.slice(30), () => {
      assert.deepEqual(recognizePostUrl(href), bare);
    });
  }
});

test("a story address carries a username, never a shortcode", () => {
  const result = recognizePostUrl("https://www.instagram.com/stories/someuser/");
  assert.equal(result.shortcode, undefined, "a username must not masquerade as a shortcode");
  assert.equal(result.username, "someuser");
});

test("a post address still carries a shortcode, never a username", () => {
  const result = recognizePostUrl("https://www.instagram.com/p/ABC123/");
  assert.equal(result.username, undefined);
  assert.equal(result.shortcode, "ABC123");
});

test("Scenario: Highlight address is recognized", async (t) => {
  // /stories/highlights/<id>/ shares a first segment with a story address
  // but is a different thing: one saved collection with its own id. Without
  // an explicit rule it reads as a user named "highlights".
  for (const href of [
    "https://www.instagram.com/stories/highlights/17900848927100074/",
    "https://www.instagram.com/stories/Highlights/17900848927100074/",
  ]) {
    await t.test(href.slice(30), () => {
      assert.deepEqual(recognizePostUrl(href), {
        supported: true,
        kind: "highlight",
        highlightId: "17900848927100074",
      });
    });
  }
});

test("Scenario: A highlight is not mistaken for a story", () => {
  const highlight = recognizePostUrl(
    "https://www.instagram.com/stories/highlights/17900848927100074/");
  const story = recognizePostUrl("https://www.instagram.com/stories/someuser/");

  assert.equal(highlight.username, undefined, "a highlight names no user");
  assert.equal(highlight.shortcode, undefined);
  assert.equal(story.highlightId, undefined, "a story names no collection");
  assert.notEqual(highlight.kind, story.kind);
});

test("Scenario: A highlight address with no identifier is unsupported", async (t) => {
  for (const [label, href] of Object.entries({
    "no id at all": "https://www.instagram.com/stories/highlights/",
    "an id that is not one": "https://www.instagram.com/stories/highlights/not-an-id/",
    "an id with letters": "https://www.instagram.com/stories/highlights/179abc/",
  })) {
    await t.test(label, () => {
      assert.deepEqual(recognizePostUrl(href), {
        supported: false,
        reason: UNSUPPORTED.NOT_A_POST,
      });
    });
  }
});

test("a bare /stories/ path names no user", () => {
  assert.deepEqual(recognizePostUrl("https://www.instagram.com/stories/"), {
    supported: false,
    reason: UNSUPPORTED.NOT_A_POST,
  });
});
