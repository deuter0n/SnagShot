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

// Instagram usernames: letters, digits, dots and underscores.
const USERNAME_PATTERN = /^[A-Za-z0-9._]{1,30}$/;

// /stories/highlights/<id>/ is a Highlight: one fixed collection, addressed
// by its own id. Without this rule it would read as a user named
// "highlights" and resolve to nobody's stories.
const HIGHLIGHTS_SEGMENT = "highlights";

// Instagram's highlight ids are long decimal numbers.
const HIGHLIGHT_ID_PATTERN = /^[0-9]{1,30}$/;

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
 * The success shape is discriminated by `kind`, and each kind carries only
 * the identifier it uses: a post or reel a `shortcode`, a story a `username`,
 * a highlight its own `highlightId`. Sharing one field between them would
 * save a line and cost every later reader.
 *
 * @returns {{supported: true, kind: "post"|"reel", shortcode: string}
 *          | {supported: true, kind: "story", username: string}
 *          | {supported: true, kind: "highlight", highlightId: string}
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

  // A story address names a USER, not a media item. Both
  // /stories/<username>/ and /stories/<username>/<story_id>/ resolve to that
  // user's whole tray, so the id is recognised and then discarded.
  if (segments[0] === "stories") {
    // A Highlight lives under the same first segment but is a different
    // thing: one saved collection with its own id, not whatever a user has
    // up right now.
    if (segments[1]?.toLowerCase() === HIGHLIGHTS_SEGMENT) {
      const highlightId = segments[2];
      if (!highlightId || !HIGHLIGHT_ID_PATTERN.test(highlightId)) {
        return { supported: false, reason: UNSUPPORTED.NOT_A_POST };
      }
      return { supported: true, kind: "highlight", highlightId };
    }

    const username = segments[1];
    if (!username || !USERNAME_PATTERN.test(username)) {
      return { supported: false, reason: UNSUPPORTED.NOT_A_POST };
    }
    return { supported: true, kind: "story", username };
  }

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

  return { supported: true, kind, shortcode };
}
