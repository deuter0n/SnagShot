// Overriding the filename Chrome would otherwise take from the CDN.
//
// The `filename` passed to downloads.download() is only a suggestion: when the
// server sends a Content-Disposition header, that header wins and the file
// lands named after the CDN object. Instagram sends one.
//
// onDeterminingFilename is the hook whose suggest() outranks it. It needs a
// background context to listen in, which is the sole reason this worker
// exists - see design.md, "A background worker, for one reason".

import { matchPendingName } from "./src/filename-match.js";

const PENDING = "pendingNames";

/** Names are keyed by download URL, written before the download starts. */
async function remember(names) {
  const stored = await chrome.storage.session.get(PENDING);
  await chrome.storage.session.set({
    [PENDING]: { ...(stored[PENDING] ?? {}), ...names },
  });
}

async function take(item) {
  const stored = await chrome.storage.session.get(PENDING);
  const names = stored[PENDING] ?? {};

  const key = matchPendingName(names, [item.url, item.finalUrl]);
  if (!key) {
    console.warn("[snagshot] no registered name for", item.finalUrl || item.url);
    return null;
  }

  const filename = names[key];
  delete names[key];
  await chrome.storage.session.set({ [PENDING]: names });
  console.log("[snagshot] naming download", filename);
  return filename;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "remember-names") return undefined;
  remember(message.names).then(() => sendResponse({ ok: true }));
  return true; // reply is asynchronous
});

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  take(item).then((filename) => {
    if (filename) suggest({ filename, conflictAction: "uniquify" });
    // Anything this worker did not start keeps Chrome's own name.
    else suggest();
  });
  return true; // suggestion is asynchronous
});
