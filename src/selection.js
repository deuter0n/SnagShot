// Which items the user has picked.
//
// Pure: a Set of 1-based item indices plus operations on it. See
// specs/media-download/spec.md - "Item selection".

import { isAvailable } from "./media.js";

/** Nothing selected. */
export function emptySelection() {
  return new Set();
}

/**
 * Toggle one item. Unavailable items can never enter the selection, so a stray
 * call cannot select something with nothing to download.
 */
export function toggle(selection, items, index, on) {
  const next = new Set(selection);
  const item = items.find((i) => i.index === index);
  if (!item || !isAvailable(item)) return next;
  if (on) next.add(index);
  else next.delete(index);
  return next;
}

/**
 * Apply one state to every item between two positions, inclusive.
 *
 * The range takes the state the clicked item is moving to, so shift-clicking
 * an unselected item fills the span and shift-clicking a selected one clears
 * it. Items that cannot be selected are stepped over rather than skipped
 * silently at the edges - the span still spans them.
 *
 * @param {Set<number>} selection
 * @param {object[]} items
 * @param {number} anchor - index of the last plain click
 * @param {number} index - index of the shift-clicked item
 * @param {boolean} on
 * @param {(item: object) => boolean} [canSelect]
 */
export function toggleRange(selection, items, anchor, index, on, canSelect = isAvailable) {
  const low = Math.min(anchor, index);
  const high = Math.max(anchor, index);
  const next = new Set(selection);

  for (const item of items) {
    if (item.index < low || item.index > high) continue;
    if (!canSelect(item)) continue;
    if (on) next.add(item.index);
    else next.delete(item.index);
  }

  return next;
}

/** Select everything selectable. Unavailable items are skipped. */
export function selectAll(items) {
  return new Set(items.filter(isAvailable).map((i) => i.index));
}

/** Deselect everything. */
export function clearAll() {
  return new Set();
}

/** The chosen items, in the post's display order. */
export function selectedItems(selection, items) {
  return items.filter((i) => selection.has(i.index));
}

export function selectedCount(selection) {
  return selection.size;
}

/** There is nothing to download until something is chosen. */
export function canDownload(selection) {
  return selection.size > 0;
}

/** Label for the download action, naming how many items it will save. */
export function downloadLabel(selection) {
  const n = selection.size;
  if (n === 0) return "Download";
  return `Download ${n}`;
}
