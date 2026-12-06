// Mapping Instagram's response onto SnagShot's normalized shape.
//
// THIS IS THE FRAGILE FILE (with src/lookup.js). Nothing downstream knows any
// key name used here. See docs/lookup-notes.md.

import { UNAVAILABLE, largestRendition } from "./media.js";

/** Instagram's media_type enum. */
const MEDIA_TYPE = { PHOTO: 1, VIDEO: 2, CAROUSEL: 8 };

/** Pull a file extension off a CDN URL, ignoring its query string. */
function formatFromUrl(url, fallback) {
  try {
    const { pathname } = new URL(url);
    const match = /\.([a-z0-9]{2,5})$/i.exec(pathname);
    return match ? match[1].toLowerCase() : fallback;
  } catch {
    return fallback;
  }
}

/**
 * @param {object[]} list - raw renditions
 * @param {string} fallbackFormat
 * @param {{width: number, height: number}|null} fallbackSize - dimensions to
 *   use for renditions that publish none. A STORY's video renditions carry
 *   only `type` and `url`; without this every one is discarded as unsized and
 *   the story reports itself stream-only.
 */
function renditionsFrom(list, fallbackFormat, fallbackSize = null) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((r) => r && typeof r.url === "string")
    .map((r) => ({
      url: r.url,
      width: Number(r.width ?? fallbackSize?.width),
      height: Number(r.height ?? fallbackSize?.height),
      format: formatFromUrl(r.url, fallbackFormat),
    }))
    .filter((r) => Number.isFinite(r.width) && Number.isFinite(r.height));
}

/**
 * The item's own pixel dimensions, where it publishes them. Stories do;
 * posts generally do not, and do not need to, because their renditions are
 * sized individually.
 */
function sourceSizeOf(node) {
  const width = Number(node?.original_width);
  const height = Number(node?.original_height);
  if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
  return { width, height };
}

function imageCandidates(node) {
  return renditionsFrom(node?.image_versions2?.candidates, "jpg");
}

/**
 * Smallest image rendition that is actually the right shape.
 *
 * Instagram's ladder mixes SQUARE CROPS in with aspect-correct renditions -
 * 150x150 and 240x240 sit beside 1080x1350 - and the smallest by area is
 * nearly always one of the crops. Using it put an already-cropped picture
 * inside an aspect-correct frame, where object-fit cropped it a second time:
 * a portrait photo came out looking landscape.
 *
 * @param {object} node
 * @param {number|null} aspect - the shape of what will be downloaded
 */
function posterFrom(node, aspect) {
  const candidates = imageCandidates(node);
  if (!candidates.length) return null;

  const matchesShape = (c) =>
    c.height > 0 && Math.abs(c.width / c.height - aspect) < 0.02;

  // Fall back to the whole ladder rather than returning nothing: a wrongly
  // shaped thumbnail beats a blank tile.
  const sameShape = aspect ? candidates.filter(matchesShape) : [];
  const pool = sameShape.length ? sameShape : candidates;

  return pool.reduce((a, b) =>
    a.width * a.height <= b.width * b.height ? a : b,
  ).url;
}

/**
 * A slide is video when Instagram says so OR when it carries video renditions.
 * Deriving from the data as well as the enum means a changed enum value does
 * not silently turn videos into photos.
 */
function isVideo(node) {
  return (
    node?.media_type === MEDIA_TYPE.VIDEO ||
    (Array.isArray(node?.video_versions) && node.video_versions.length > 0)
  );
}

/**
 * Width/height ratio of what will actually be downloaded, so the grid can show
 * the item at its true shape instead of cropping it square. Falls back to the
 * poster frame for items with nothing downloadable.
 */
function aspectOf(renditions, node) {
  const source = largestRendition(renditions) ?? largestRendition(imageCandidates(node));
  if (!source || !source.width || !source.height) return null;
  return source.width / source.height;
}

/**
 * What this item is, independent of what it will be called.
 *
 * A carousel slide is the Nth of a post, so its identity is the post's
 * shortcode and its position, zero-padded to sort in post order. A story and
 * a single-media post are each the only thing they are, so the position would
 * be noise: a reel is `<shortcode>`, not `<shortcode>_01`.
 *
 * Giving every item an identity is what keeps filenames and the
 * already-downloaded record from having to know which kind they are holding.
 */
function identityOf(node, shortcode, index, total) {
  // A story has no parent to be the Nth of, and carries its own code.
  if (!shortcode) return String(node.code);
  // Nothing to order against.
  if (total === 1) return shortcode;
  return `${shortcode}_${String(index).padStart(2, "0")}`;
}

function normalizeItem(node, index, { shortcode, total }) {
  const video = isVideo(node);
  // Where a story's video renditions are all unsized, they all take the
  // item's own dimensions and so all tie on area. `largestRendition` keeps
  // the earliest of a tie, which is Instagram's best-first ordering.
  const renditions = video
    ? renditionsFrom(node.video_versions, "mp4", sourceSizeOf(node))
    : imageCandidates(node);

  const max = largestRendition(renditions);
  const aspect = aspectOf(renditions, node);

  return {
    index,
    identity: identityOf(node, shortcode, index, total),
    kind: video ? "video" : "photo",
    renditions,
    max,
    aspect,
    poster: posterFrom(node, aspect),
    // A video offering only an adaptive manifest has no file to fetch. The
    // design rules out assembling one. See design.md - "Video is supported
    // only where a self-contained rendition exists".
    unavailable: max ? null : UNAVAILABLE.NO_DOWNLOADABLE_RENDITION,
  };
}

/**
 * @param {object} post - the raw post node from src/lookup.js
 * @returns {{ok: true, post: object} | {ok: false, reason: "unreadable"}}
 */
export function normalizePost(post) {
  if (!post || typeof post !== "object" || typeof post.code !== "string") {
    return { ok: false, reason: "unreadable" };
  }

  // A carousel's slides are the items; anything else is a single item that is
  // the post itself. Author and date always come from the post, never a slide:
  // slides carry only a partial `user`.
  const slides = Array.isArray(post.carousel_media) ? post.carousel_media : null;
  const sources = slides && slides.length ? slides : [post];
  const items = sources.map((node, i) =>
    normalizeItem(node, i + 1, { shortcode: post.code, total: sources.length }));

  if (!items.length) return { ok: false, reason: "unreadable" };

  const takenAtSeconds = post.taken_at;
  return {
    ok: true,
    post: {
      kind: "post",
      shortcode: post.code,
      author: post.user?.username ?? "unknown",
      takenAt: Number.isFinite(takenAtSeconds)
        ? new Date(takenAtSeconds * 1000)
        : null,
      items,
    },
  };
}

/**
 * A user's current stories.
 *
 * The author comes from the TRAY: a story item's `user` carries only numeric
 * identifiers, so the item cannot name its own author. Items keep an index so
 * they can be selected like any others, but their identity is their own code
 * rather than a position, because a story is not the Nth of anything.
 *
 * A highlight node is the same shape and goes through here too, differing
 * only in that it is addressed by id and carries a title.
 *
 * @param {object} tray - a reels_media entry, or a highlight node
 * @param {"story"|"highlight"} kind
 * @returns {{ok: true, post: object} | {ok: false, reason: "unreadable"}}
 */
export function normalizeTray(tray, kind = "story") {
  if (!tray || typeof tray !== "object" || !Array.isArray(tray.items)) {
    return { ok: false, reason: "unreadable" };
  }

  const items = tray.items.map((node, i) =>
    normalizeItem(node, i + 1, { shortcode: null, total: tray.items.length }));

  if (!items.length) return { ok: false, reason: "unreadable" };

  return {
    ok: true,
    post: {
      kind,
      shortcode: null,
      author: tray.user?.username ?? "unknown",
      // A profile holds many highlights; the author alone does not say which.
      title: typeof tray.title === "string" && tray.title ? tray.title : null,
      takenAt: null,
      items,
    },
  };
}
