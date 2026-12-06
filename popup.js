// SnagShot popup entry point.
//
// Reads the active tab's URL, looks up the post behind it, and renders either
// the media grid or an explanation of why there isn't one.

import { replace } from "./src/dom.js";
import { recognizePostUrl } from "./src/url.js";
import { renderUnsupported, renderFailure, renderLoading } from "./src/states.js";
import { lookupPost, LOOKUP_ERROR } from "./src/lookup.js";
import { normalizePost, normalizeTray } from "./src/normalize.js";
import { renderGrid, postSummary } from "./src/grid.js";
import {
  emptySelection, toggle, toggleRange, selectAll, clearAll,
  selectedItems, canDownload, downloadLabel,
} from "./src/selection.js";
import { dispatchDownloads } from "./src/download.js";
import { itemKey, isAvailable } from "./src/media.js";
import { loadSaved, rememberSaved, forgetSaved } from "./src/saved.js";

const content = document.getElementById("content");
const footer = document.getElementById("footer");
const postContext = document.getElementById("post-context");
const postAuthor = document.getElementById("post-author");
const postTitle = document.getElementById("post-title");
const downloadLabel_ = document.getElementById("download-label");
const postCount = document.getElementById("post-count");
const allButton = document.getElementById("select-all");
const noneButton = document.getElementById("clear-all");
const downloadButton = document.getElementById("download");

let post = null;
let selection = emptySelection();
let savedPaths = new Set();

/** Where a shift-click measures from: the last click made without shift. */
let anchor = null;

const selectable = (item) => isAvailable(item) && !isSaved(item);

/** Has this exact file already been written to disk? */
function isSaved(item) {
  return item.max ? savedPaths.has(itemKey(post, item)) : false;
}

/** Clicking a saved tile clears its mark, so it can be downloaded again. */
async function onForget(item) {
  savedPaths = await forgetSaved(itemKey(post, item));
  paintGrid();
}

function showContext(summary) {
  if (!summary) {
    postContext.hidden = true;
    postCount.textContent = "";
    postTitle.hidden = true;
    return;
  }
  postAuthor.textContent = summary.author;
  // Author-supplied text: set as text content, never as markup. Hidden
  // outright when absent, so no empty separator is left behind.
  postTitle.textContent = summary.title ?? "";
  postTitle.hidden = !summary.title;
  postCount.textContent = summary.count;
  postContext.hidden = false;
}

function paintFooter() {
  downloadLabel_.textContent = downloadLabel(selection);
  downloadButton.disabled = !canDownload(selection);
}

function paintGrid() {
  replace(
    content,
    renderGrid(post, { selected: selection, onToggle, onExtend, isSaved, onForget }),
  );
}

// Only the footer is repainted here: the checkbox the user just clicked
// already holds the right state, and rebuilding the grid would throw away
// their scroll position and keyboard focus.
function onToggle(index, on) {
  selection = toggle(selection, post.items, index, on);
  anchor = index;
  paintFooter();
}

/**
 * Shift-click: apply this item's new state across the span back to the
 * anchor. The anchor deliberately stays put, so the range can be re-stretched
 * without re-anchoring first.
 */
function onExtend(index, on) {
  if (anchor === null) {
    onToggle(index, on);
  } else {
    selection = toggleRange(selection, post.items, anchor, index, on, selectable);
  }
  paintGrid();
  paintFooter();
}

allButton.addEventListener("click", () => {
  // Already-downloaded items are skipped, the same as unavailable ones.
  selection = selectAll(post.items.filter((item) => !isSaved(item)));
  anchor = null;
  paintGrid();
  paintFooter();
});

noneButton.addEventListener("click", () => {
  selection = clearAll();
  anchor = null;
  paintGrid();
  paintFooter();
});

downloadButton.addEventListener("click", async () => {
  // Every download() call is made before the first await, so none is lost if
  // the popup loses focus mid-flight.
  //
  // The popup is NOT closed afterwards. Closing it hid the outcome, threw away
  // the console, and forced a reopen to save anything else from the same post.
  // Chrome's own download bubble is the confirmation; the button reports here.
  const chosen = selectedItems(selection, post.items);
  const accepted = dispatchDownloads(post, chosen);

  downloadButton.disabled = true;
  downloadLabel_.textContent = "Saving…";

  const results = await accepted;
  const failed = results.filter((r) => r.status === "rejected").length;

  // Only what the browser actually took is recorded, so a failed request can
  // be retried rather than being marked done.
  const written = chosen
    .filter((_, i) => results[i]?.status === "fulfilled")
    .map((item) => itemKey(post, item));

  if (written.length) savedPaths = await rememberSaved(written);

  // Clearing the selection is what stops a second click re-sending the same
  // files; the saved marks are what stop you re-selecting them by accident.
  selection = clearAll();
  paintGrid();
  paintFooter();

  downloadLabel_.textContent = failed
    ? `${failed} of ${chosen.length} failed`
    : `Saved ${written.length}`;
});

/** The tab the user was looking at when they opened the popup. */
async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function fail(reason) {
  showContext(null);
  footer.hidden = true;
  replace(content, renderFailure(reason));
}

async function main() {
  const tab = await activeTab();
  const recognized = recognizePostUrl(tab?.url ?? "");

  if (!recognized.supported) {
    showContext(null);
    footer.hidden = true;
    replace(content, renderUnsupported(recognized.reason));
    return;
  }

  // Reading the document is usually instant. A spinner that appears and
  // vanishes inside a frame reads as a glitch, so it waits to see whether the
  // lookup is actually slow - which it is only when it falls back to fetching
  // the permalink.
  const slow = setTimeout(() => replace(content, renderLoading()), 180);
  const found = await lookupPost(tab.id, recognized);
  clearTimeout(slow);
  console.log("[snagshot] lookup", {
    url: tab?.url,
    target: recognized.shortcode ?? recognized.username ?? recognized.highlightId,
    kind: recognized.kind,
    ok: found.ok,
    reason: found.reason,
    source: found.source,
    complete: found.complete,
    matchedShortcode: found.matchedShortcode,
    candidates: found.candidates,
  });
  // Notes come from the injected function, whose own console is the page's.
  for (const note of found.notes ?? []) console.log("[snagshot]  ·", note);
  if (!found.ok) return fail(found.reason);

  const tray = recognized.kind === "story" || recognized.kind === "highlight";
  const normalized = tray
    ? normalizeTray(found.tray, recognized.kind)
    : normalizePost(found.post);
  if (!normalized.ok) return fail(LOOKUP_ERROR.UNREADABLE);

  post = normalized.post;
  savedPaths = await loadSaved();
  console.log("[snagshot] post", {
    author: post.author,
    shortcode: post.shortcode,
    takenAt: post.takenAt?.toISOString() ?? null,
    items: post.items.map((i) => ({
      i: i.index, kind: i.kind, max: i.max && `${i.max.width}x${i.max.height}.${i.max.format}`,
      unavailable: i.unavailable,
    })),
  });
  showContext(postSummary(post));
  footer.hidden = false;
  paintGrid();
  paintFooter();
}

main();
