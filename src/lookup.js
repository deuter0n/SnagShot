// Retrieving a post's raw data from the page.
//
// THIS IS THE FRAGILE FILE. Everything that knows the shape of Instagram's
// response lives here and in src/normalize.js. When Instagram changes, this is
// what needs reading. See docs/lookup-notes.md.
//
// `extractPostPayload` is injected with chrome.scripting.executeScript and so
// must be SELF-CONTAINED: it is serialized to run in the page and keeps no
// closure over this module. Do not factor helpers out of it.

/**
 * The highlight an address names, from anywhere in a parsed payload.
 *
 * Highlights arrive as a Relay connection rather than the plain array
 * stories use, and the node's own id prefixes the address's id with
 * `highlight:`. Selection is by that id and never by position: a page can
 * carry several highlights, and the first is whichever Instagram listed
 * first.
 *
 * The connection's cursor pages over HIGHLIGHTS, not over one highlight's
 * items: the captured page carried all 78 of them inline beside
 * `has_next_page: false`. So a further page would mean more collections, and
 * never a partial one - `page_info` is deliberately not read.
 *
 * @param {object} root - a parsed inline payload
 * @param {string} highlightId - the bare id from the address
 * @returns {object|null} the node, shaped exactly like a story tray
 */
export function findHighlightTray(root, highlightId) {
  const wanted = `highlight:${String(highlightId)}`;
  const seen = new Set();
  let found = null;

  const walk = (node, depth) => {
    if (found || !node || typeof node !== "object" || depth > 40) return;
    if (seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      for (const child of node) walk(child, depth + 1);
      return;
    }

    if (Array.isArray(node.edges)) {
      for (const edge of node.edges) {
        const candidate = edge?.node ?? edge;
        if (candidate?.id === wanted && Array.isArray(candidate.items)) {
          found = candidate;
          return;
        }
      }
    }

    for (const key of Object.keys(node)) walk(node[key], depth + 1);
  };

  walk(root, 0);
  return found;
}

/**
 * Find a user's story tray in a parsed story payload.
 *
 * Pure, so the selection rule can be tested. A story page carries trays for
 * several users - the one being viewed and whoever is next - so the tray is
 * chosen by the username in the address. Falling back to the first tray
 * present would hand back a different person's stories.
 *
 * @param {object} root - a parsed inline payload
 * @param {string} username
 * @returns {object|null} the matching tray
 */
export function findStoryTray(root, username) {
  const wanted = String(username).toLowerCase();
  let found = null;
  const seen = new Set();

  const walk = (node, depth) => {
    if (found || !node || typeof node !== "object" || depth > 40) return;
    if (seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      for (const child of node) walk(child, depth + 1);
      return;
    }

    if (Array.isArray(node.reels_media)) {
      for (const tray of node.reels_media) {
        if (tray?.user?.username?.toLowerCase() === wanted && Array.isArray(tray.items)) {
          found = tray;
          return;
        }
      }
    }
    for (const key of Object.keys(node)) walk(node[key], depth + 1);
  };

  walk(root, 0);
  return found;
}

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
/**
 * Runs in the page. Finds a user's story tray in the inlined payload.
 *
 * Self-contained for the same reason extractPostPayload is: it is serialized
 * to run in the page and keeps no closure over this module.
 */
async function extractStoryPayload(username) {
  const notes = [];
  const wanted = String(username).toLowerCase();

  // Scans one document's inline payloads for THIS user's tray. A story page
  // carries trays for several users, so the tray is chosen by username and
  // never by position: the first one present belongs to whoever Instagram
  // listed first, who is usually not the person in the address.
  const findTray = (scripts) => {
    const seen = new Set();
    let tray = null;
    let sawPayload = false;

    const walk = (node, depth) => {
      if (tray || !node || typeof node !== "object" || depth > 40) return;
      if (seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        for (const child of node) walk(child, depth + 1);
        return;
      }
      if (Array.isArray(node.reels_media)) {
        for (const candidate of node.reels_media) {
          if (candidate?.user?.username?.toLowerCase() === wanted
              && Array.isArray(candidate.items)) {
            tray = candidate;
            return;
          }
        }
      }
      for (const key of Object.keys(node)) walk(node[key], depth + 1);
    };

    for (const script of scripts) {
      const text = script.textContent || "";
      if (!/reels_media/.test(text)) continue;
      sawPayload = true;
      try {
        walk(JSON.parse(text), 0);
      } catch {
        // Not whole-JSON; other scripts may still parse.
      }
    }
    return { tray, sawPayload };
  };

  const fromDocument = findTray(document.scripts);
  notes.push(`stories document: payload ${fromDocument.sawPayload ? "present" : "absent"}, `
    + `tray for @${username} ${fromDocument.tray ? "found" : "not found"}`);

  if (fromDocument.tray) {
    return { notes, ok: true, tray: fromDocument.tray, complete: true, source: "document" };
  }

  // A story reached by clicking a ring in the feed is a client-side
  // navigation: the page was never server-rendered at this address, so there
  // is no inline tray to find and nothing is wrong. Fetching the address
  // gets the server-rendered copy - the same fallback a post uses when it was
  // opened from a feed or a profile.
  const path = `/stories/${encodeURIComponent(username)}/`;
  let remote = null;
  try {
    const response = await fetch(path, {
      credentials: "include",
      headers: { Accept: "text/html" },
    });
    notes.push(`stories fetch ${path} -> ${response.status}`);
    if (response.ok) {
      const parsed = new DOMParser().parseFromString(await response.text(), "text/html");
      remote = findTray(parsed.scripts);
      if (remote.tray) {
        return { notes, ok: true, tray: remote.tray, complete: true, source: "permalink" };
      }
      notes.push(`stories fetch ${path} -> payload `
        + `${remote.sawPayload ? "present" : "absent"}, no tray for @${username}`);
    }
  } catch (error) {
    notes.push(`stories fetch ${path} FAILED: ${error?.message ?? error}`);
  }

  const signedOut =
    document.querySelector('input[name="username"]') !== null ||
    /\/accounts\/login/.test(location.pathname);

  // Whether a payload was seen ANYWHERE decides this. Judging it on the
  // document alone would blame the sign-in every time a story was opened from
  // the feed, where an absent inline payload is the normal case.
  const sawPayload = fromDocument.sawPayload || remote?.sawPayload === true;

  if (signedOut || !sawPayload) return { notes, ok: false, reason: "auth" };
  return { notes, ok: false, reason: "unreadable" };
}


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
 * Runs in the page. The highlight twin of extractStoryPayload: same job, a
 * different payload to find it in. Kept separate rather than merged behind a
 * flag - one function that asks which caller it has reads worse than two that
 * each do one thing.
 */
async function extractHighlightPayload(highlightId) {
  const notes = [];
  const wanted = `highlight:${String(highlightId)}`;

  const findTray = (scripts) => {
    const seen = new Set();
    let tray = null;
    let sawPayload = false;

    const walk = (node, depth) => {
      if (tray || !node || typeof node !== "object" || depth > 40) return;
      if (seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        for (const child of node) walk(child, depth + 1);
        return;
      }
      if (Array.isArray(node.edges)) {
        for (const edge of node.edges) {
          const candidate = edge?.node ?? edge;
          if (candidate?.id === wanted && Array.isArray(candidate.items)) {
            tray = candidate;
            return;
          }
        }
      }
      for (const key of Object.keys(node)) walk(node[key], depth + 1);
    };

    for (const script of scripts) {
      const text = script.textContent || "";
      if (!/reels_media__connection/.test(text)) continue;
      sawPayload = true;
      try {
        walk(JSON.parse(text), 0);
      } catch {
        // Not whole-JSON; other scripts may still parse.
      }
    }
    return { tray, sawPayload };
  };

  const fromDocument = findTray(document.scripts);
  notes.push(`highlight document: payload ${fromDocument.sawPayload ? "present" : "absent"}, `
    + `${highlightId} ${fromDocument.tray ? "found" : "not found"}`);

  if (fromDocument.tray) {
    return { notes, ok: true, tray: fromDocument.tray, complete: true, source: "document" };
  }

  // Opened by clicking a cover on a profile, the page was never rendered at
  // this address and inlines nothing. Same fallback as a story from the feed.
  const path = `/stories/highlights/${encodeURIComponent(highlightId)}/`;
  let remote = null;
  try {
    const response = await fetch(path, {
      credentials: "include",
      headers: { Accept: "text/html" },
    });
    notes.push(`highlight fetch ${path} -> ${response.status}`);
    if (response.ok) {
      const parsed = new DOMParser().parseFromString(await response.text(), "text/html");
      remote = findTray(parsed.scripts);
      if (remote.tray) {
        return { notes, ok: true, tray: remote.tray, complete: true, source: "permalink" };
      }
      notes.push(`highlight fetch ${path} -> payload `
        + `${remote.sawPayload ? "present" : "absent"}, no match for ${highlightId}`);
    }
  } catch (error) {
    notes.push(`highlight fetch ${path} FAILED: ${error?.message ?? error}`);
  }

  const signedOut =
    document.querySelector('input[name="username"]') !== null ||
    /\/accounts\/login/.test(location.pathname);

  const sawPayload = fromDocument.sawPayload || remote?.sawPayload === true;

  if (signedOut || !sawPayload) return { notes, ok: false, reason: "auth" };
  return { notes, ok: false, reason: "unreadable" };
}


/**
 * Ask the active tab for its media.
 * @param {number} tabId
 * @param {object} address - the result of recognizePostUrl
 */
export async function lookupPost(tabId, address) {
  // Each kind brings its own extractor and its own identifier. The table
  // keeps the pairing in one place, where a new surface adds a row.
  const EXTRACTORS = {
    story: [extractStoryPayload, [address.username]],
    highlight: [extractHighlightPayload, [address.highlightId]],
  };
  const [func, args] =
    EXTRACTORS[address.kind] ?? [extractPostPayload, [address.shortcode, address.kind]];

  let frames;
  try {
    frames = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  } catch {
    return { ok: false, reason: LOOKUP_ERROR.TRANSPORT };
  }

  const result = frames?.[0]?.result;
  if (!result) return { ok: false, reason: LOOKUP_ERROR.UNREADABLE };
  return result;
}
