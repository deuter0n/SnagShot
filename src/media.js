// The normalized media item.
//
// This is SnagShot's own shape, not Instagram's. Everything downstream - the
// grid, selection, naming, download dispatch - works only against this, so
// that when Instagram changes its response the blast radius stops at
// src/lookup.js. See design.md - "Version-sensitive logic is isolated".

/** Why an item cannot be downloaded. Shown on the item's cell. */
export const UNAVAILABLE = {
  NO_DOWNLOADABLE_RENDITION: "no-downloadable-rendition",
};

export const UNAVAILABLE_COPY = {
  [UNAVAILABLE.NO_DOWNLOADABLE_RENDITION]: "Stream only",
};

/**
 * @typedef {Object} Rendition
 * @property {string} url
 * @property {number} width
 * @property {number} height
 * @property {string} format - file extension without the dot, e.g. "jpg"
 *
 * @typedef {Object} MediaItem
 * @property {number} index        - 1-based position within the post
 * @property {"photo"|"video"} kind
 * @property {Rendition[]} renditions
 * @property {Rendition|null} max  - largest by pixel area, null if none
 * @property {string|null} poster  - thumbnail URL
 * @property {string|null} unavailable - an UNAVAILABLE reason, or null
 *
 * @typedef {Object} Post
 * @property {string} shortcode
 * @property {string} author
 * @property {Date|null} takenAt
 * @property {MediaItem[]} items
 */

/**
 * Largest rendition by pixel area.
 *
 * A tie keeps the EARLIER rendition, deliberately: where a source publishes
 * several renditions without distinguishing their sizes, its own ordering is
 * the only ranking there is. Do not make this `>=`.
 *
 * @param {Rendition[]} renditions
 * @returns {Rendition|null}
 */
export function largestRendition(renditions) {
  let best = null;
  for (const r of renditions) {
    if (!Number.isFinite(r.width) || !Number.isFinite(r.height)) continue;
    if (!best || r.width * r.height > best.width * best.height) best = r;
  }
  return best;
}

/** An item is selectable only when it has something to download. */
export function isAvailable(item) {
  return !item.unavailable && item.max !== null;
}

/**
 * A media item's identity within its post.
 *
 * Deliberately independent of the filename. Whether something has already
 * been downloaded is a fact about the item, not about what it was called, so
 * a change to the naming scheme must not invalidate the record.
 */
export function itemKey(post, item) {
  return item.identity;
}
