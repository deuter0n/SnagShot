// Matching a starting download to the name it was registered under.
//
// Pure: no browser APIs. Lives apart from background.js so the fragile part -
// deciding that two URLs name the same object - can be tested.

// The registrable domains Instagram serves media from. The path fallback is
// restricted to these: this worker is asked about EVERY download in the
// browser, and matching on path alone would let an unrelated site's file
// inherit a registered name simply by sharing a path.
const CDN_DOMAINS = ["cdninstagram.com", "fbcdn.net"];

/**
 * The host must BE one of those domains or sit beneath it.
 *
 * Matching a label rather than the whole registrable domain is not enough:
 * "the second-to-last label is cdninstagram" is satisfied by
 * cdninstagram.io, which anyone can register.
 */
function isCdnHost(hostname) {
  // A fully-qualified name may carry a trailing dot; it is the same host.
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return CDN_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/**
 * The path of a CDN URL, ignoring its query string. Null when the URL is
 * unparseable, not https, or not a CDN host.
 */
function pathOf(url) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    if (!isCdnHost(parsed.hostname)) return null;
    return parsed.pathname;
  } catch {
    return null;
  }
}

/**
 * Find the key under which a download's name was registered.
 *
 * Exact URL first. Failing that, by path alone: CDN URLs carry a signed query
 * string, and Chrome may report a redirected or re-signed URL for the same
 * object - video redirects far more often than images do. The path identifies
 * the object; the query only authorises the fetch.
 *
 * @param {Record<string, string>} names - registered url -> filename
 * @param {string[]} urls - the download's url and finalUrl
 * @returns {string|null} the matching key in `names`
 */
export function matchPendingName(names, urls) {
  const candidates = urls.filter((u) => typeof u === "string" && u);
  if (!candidates.length) return null;

  const exact = candidates.find((url) => names[url]);
  if (exact) return exact;

  const paths = new Set(candidates.map(pathOf).filter(Boolean));
  if (!paths.size) return null;

  return Object.keys(names).find((key) => paths.has(pathOf(key))) ?? null;
}
