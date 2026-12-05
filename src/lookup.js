// Retrieving a post's raw data from the page.
//
// THIS IS THE FRAGILE FILE. Everything that knows the shape of Instagram's
// response lives here and in src/normalize.js. When Instagram changes, this is
// what needs reading. See docs/lookup-notes.md.
//
// `extractPostPayload` is injected with chrome.scripting.executeScript and so
// must be SELF-CONTAINED: it is serialized to run in the page and keeps no
// closure over this module. Do not factor helpers out of it.

/** Classified failure reasons. The popup renders a distinct state per reason. */
export const LOOKUP_ERROR = {
  AUTH: "auth",
  TRANSPORT: "transport",
  UNREADABLE: "unreadable",
};

/**
 * Runs in the page. Walks the document's inline bootstrap payloads looking for
 * the post node, and returns it raw for normalization in the popup.
 *
 * Deliberately searches for the node by its own shape instead of indexing a
 * fixed path: the real path is Meta module-loader bookkeeping
 * (`require.0.3.0.__bbox.require.0.3.1.__bbox.result.data.<query>...`) which
 * differs per query and per deploy. The media object's shape is far stabler
 * than its position.
 *
 * @param {string} shortcode
 * @returns {{ok: true, post: object} | {ok: false, reason: string}}
 */
async function extractPostPayload(shortcode, kind) {
  const MEDIA_HINT = /image_versions2|video_versions|carousel_media/;

  // This function is injected, so anything it logs lands in the PAGE's
  // console rather than the popup's. Notes are returned instead, and the
  // popup prints them where the rest of the diagnostics already are.
  const notes = [];

  // A post node carries a shortcode and at least one media container.
  const isPostNode = (n) =>
    n &&
    typeof n === "object" &&
    !Array.isArray(n) &&
    typeof n.code === "string" &&
    ("image_versions2" in n || "video_versions" in n || "carousel_media" in n);

  // Carousel slides match isPostNode too. A real post also carries its
  // publication time and its author's username.
  const isComplete = (n) =>
    Number.isFinite(n.taken_at) && typeof n.user?.username === "string";

  const collect = (scripts) => {
    const found = [];
    const seen = new Set();

    const walk = (node, depth) => {
      if (!node || typeof node !== "object" || depth > 40) return;
      if (seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        for (const child of node) walk(child, depth + 1);
        return;
      }
      if (isPostNode(node)) found.push(node);
      for (const key of Object.keys(node)) walk(node[key], depth + 1);
    };

    let sawPayload = false;
    for (const script of scripts) {
      const text = script.textContent || "";
      if (!MEDIA_HINT.test(text)) continue;
      sawPayload = true;
      try {
        walk(JSON.parse(text), 0);
      } catch {
        // Not whole-JSON; other scripts may still parse.
      }
    }
    return { found, sawPayload };
  };

  // Choosing which node is "this post".
  //
  // A node whose code equals the URL's token is certain. Failing that, a
  // document holding exactly ONE post is unambiguous - that is a permalink
  // page, and the URL token is not always the same string as the media's
  // `code`. But a document holding MANY posts with none matching is a feed or
  // profile, and guessing there would hand back a different person's photos.
  const choose = (found) => {
    const matching = found.filter((n) => n.code === shortcode);
    if (matching.length) {
      return { node: matching.find(isComplete) ?? matching[0], matched: true };
    }

    const complete = found.filter(isComplete);
    if (complete.length === 1) return { node: complete[0], matched: false };
    if (found.length === 1) return { node: found[0], matched: false };

    return { node: null, matched: false };
  };

  const fromDocument = collect(document.scripts);
  const local = choose(fromDocument.found);

  const describeChoice = () => {
    if (!fromDocument.found.length) return "page inlines no post data";
    if (local.matched) return "chose the node matching the URL";
    if (local.node) return "chose the only post on the page";
    return "several posts, none matching - refusing to guess";
  };
  notes.push(`document: ${fromDocument.found.length} post node(s), ${describeChoice()}`);

  if (local.node && isComplete(local.node)) {
    return {
      notes,
      ok: true,
      post: local.node,
      complete: true,
      matchedShortcode: local.matched,
      source: "document",
      candidates: fromDocument.found.length,
    };
  }

  const paths = kind === "reel"
    ? [`/reel/${shortcode}/`, `/p/${shortcode}/`]
    : [`/p/${shortcode}/`, `/reel/${shortcode}/`];

  for (const path of paths) {
    try {
      const response = await fetch(path, {
        credentials: "include",
        headers: { Accept: "text/html" },
      });
      notes.push(`permalink fetch ${path} -> ${response.status}`);
      if (!response.ok) continue;

      const html = await response.text();
      const parsed = new DOMParser().parseFromString(html, "text/html");
      const remote = choose(collect(parsed.scripts).found);

      if (remote.node && isComplete(remote.node)) {
        return {
      notes,
      ok: true,
          post: remote.node,
          complete: true,
          matchedShortcode: remote.matched,
          source: "permalink",
        };
      }
      notes.push(`permalink fetch ${path} -> no complete record`);
    } catch (error) {
      notes.push(`permalink fetch ${path} FAILED: ${error?.message ?? error}`);
    }
  }

  // Nothing better available. Hand back the partial record if there is one,
  // flagged, so the caller can refuse rather than save mis-named files.
  if (local.node) {
    return {
      notes,
      ok: true,
      post: local.node,
      complete: false,
      matchedShortcode: local.matched,
      source: "document",
    };
  }

  const signedOut =
    document.querySelector('input[name="username"]') !== null ||
    /\/accounts\/login/.test(location.pathname);

  if (signedOut || !fromDocument.sawPayload) return { notes, ok: false, reason: "auth" };
  return { notes, ok: false, reason: "unreadable" };
}


/**
 * Ask the active tab for its post data.
 * @param {number} tabId
 * @param {string} shortcode
 * @param {"post"|"reel"} kind
 */
export async function lookupPost(tabId, shortcode, kind) {
  let frames;
  try {
    frames = await chrome.scripting.executeScript({
      target: { tabId },
      func: extractPostPayload,
      args: [shortcode, kind],
    });
  } catch {
    return { ok: false, reason: LOOKUP_ERROR.TRANSPORT };
  }

  const result = frames?.[0]?.result;
  if (!result) return { ok: false, reason: LOOKUP_ERROR.UNREADABLE };
  return result;
}
