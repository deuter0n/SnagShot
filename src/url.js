// Recognizing which Instagram URLs this extension can act on.
//
// Pure logic: no browser APIs, no network. See
// specs/post-media-lookup/spec.md - "Supported post URL recognition".

const INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
]);

// The first path segment that marks a media permalink, mapped to the kind of
// media it introduces.
const PERMALINK_SEGMENTS = new Map([
  ["p", "post"],
  ["reel", "reel"],
  // Instagram serves reel permalinks under the plural too.
  ["reels", "reel"],
]);

// Second segments that follow /reels/ but are not a shortcode. Without this
// the shortcode pattern would happily accept them.
const NOT_SHORTCODES = new Set(["audio", "videos", "trending", "popular", "see_more"]);

// Instagram shortcodes are URL-safe base64.
const SHORTCODE_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * Why a URL is not actionable. These map onto the popup's empty states.
 */
export const UNSUPPORTED = {
  NOT_A_URL: "not-a-url",
  NOT_INSTAGRAM: "not-instagram",
  NOT_A_POST: "not-a-post",
};

/**
 * Decide whether a URL names a post this extension can look up.
 *
 * Trailing path segments, query strings, and fragments are ignored, so
 * `/p/ABC/liked_by/?igsh=x#c` resolves to the same post as `/p/ABC/`.
 *
 * @param {string} href
 * @returns {{supported: true, shortcode: string, kind: "post"|"reel"}
 *          | {supported: false, reason: string}}
 */
export function recognizePostUrl(href) {
  let url;
  try {
    url = new URL(href);
  } catch {
    return { supported: false, reason: UNSUPPORTED.NOT_A_URL };
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return { supported: false, reason: UNSUPPORTED.NOT_A_URL };
  }

  if (!INSTAGRAM_HOSTS.has(url.hostname.toLowerCase())) {
    return { supported: false, reason: UNSUPPORTED.NOT_INSTAGRAM };
  }

  const segments = url.pathname.split("/").filter(Boolean);
  const kind = PERMALINK_SEGMENTS.get(segments[0]);

  if (!kind) {
    return { supported: false, reason: UNSUPPORTED.NOT_A_POST };
  }

  const shortcode = segments[1];
  if (!shortcode
      || !SHORTCODE_PATTERN.test(shortcode)
      || NOT_SHORTCODES.has(shortcode.toLowerCase())) {
    return { supported: false, reason: UNSUPPORTED.NOT_A_POST };
  }

  return { supported: true, shortcode, kind };
}
