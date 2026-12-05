// Handing selected items to the browser's download manager.
//
// See specs/media-download/spec.md - "Download at maximum rendition",
// "Downloads continue after the selection surface closes".

import { downloadPathFor } from "./naming.js";

/**
 * Start a download for every selected item.
 *
 * The names are registered with the background worker first, then every
 * download() call is issued in one burst with no await between them, so none
 * is lost if the popup loses focus partway through.
 *
 * The returned promise settles once the browser has accepted them all.
 *
 * The CDN URL goes straight to the download manager rather than being fetched
 * here: the browser uses its own cookie jar, so there is no cross-origin
 * problem and no bytes pass through the extension.
 *
 * @param {object} post - normalized post
 * @param {object[]} items - the chosen items, in display order
 * @returns {Promise<PromiseSettledResult<number>[]>} settles once the browser
 *          has accepted every request
 */
export async function dispatchDownloads(post, items) {
  const names = {};
  const jobs = [];

  for (const item of items) {
    if (!item.max?.url) continue;
    names[item.max.url] = downloadPathFor(post, item);
    jobs.push(item);
  }

  // Register the names BEFORE anything starts: Chrome asks the background
  // worker what to call a file the instant the download begins, and a name
  // registered late is a name that arrives after the decision.
  await chrome.runtime.sendMessage({ type: "remember-names", names });

  const pending = jobs.map((item) => {
    const filename = names[item.max.url];
    console.log("[snagshot] download", { filename, url: item.max.url });

    return chrome.downloads
      .download({
        url: item.max.url,
        filename, // a suggestion only; the worker is what makes it stick
        saveAs: false,
        conflictAction: "uniquify",
      })
      .catch((error) => {
        console.warn("[snagshot] download REJECTED", filename, error?.message ?? error);
        throw error;
      });
  });

  return Promise.allSettled(pending);
}
