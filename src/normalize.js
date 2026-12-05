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

function renditionsFrom(list, fallbackFormat) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((r) => r && typeof r.url === "string")
    .map((r) => ({
      url: r.url,
      width: Number(r.width),
      height: Number(r.height),
      format: formatFromUrl(r.url, fallbackFormat),
    }))
    .filter((r) => Number.isFinite(r.width) && Number.isFinite(r.height));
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

function normalizeItem(node, index) {
  const video = isVideo(node);
  const renditions = video
    ? renditionsFrom(node.video_versions, "mp4")
    : imageCandidates(node);

  const max = largestRendition(renditions);
  const aspect = aspectOf(renditions, node);

  return {
    index,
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
  const items = sources.map((node, i) => normalizeItem(node, i + 1));

  if (!items.length) return { ok: false, reason: "unreadable" };

  const takenAtSeconds = post.taken_at;
  return {
    ok: true,
    post: {
      shortcode: post.code,
      author: post.user?.username ?? "unknown",
      takenAt: Number.isFinite(takenAtSeconds)
        ? new Date(takenAtSeconds * 1000)
        : null,
      items,
    },
  };
}
