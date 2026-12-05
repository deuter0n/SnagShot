// Where a saved file goes and what it is called.
//
// Pure: no browser APIs. See specs/media-download/spec.md - "Deterministic
// file naming", "Download folder organization", "File extension matches
// rendition format".
//
//     SnagShot/ig_<username>_<shortcode>_<NN>.<ext>

/** Everything SnagShot saves lives under this folder in Downloads. */
export const ROOT_FOLDER = "SnagShot";

const UNKNOWN_AUTHOR = "unknown";

/**
 * Make one path segment safe: no separators, no traversal, no characters that
 * trip Windows or the downloads API.
 */
function sanitizeSegment(value, fallback) {
  const cleaned = String(value ?? "")
    // Anything outside this set cannot appear in a path segment.
    .replace(/[^A-Za-z0-9._-]/g, "_")
    // Collapse dot runs so no segment can read as a traversal.
    .replace(/\.{2,}/g, ".")
    // Leading dots hide files; trailing dots break on Windows.
    .replace(/^\.+|\.+$/g, "");

  // Underscores are deliberately NOT collapsed or trimmed: a shortcode may
  // legitimately begin or end with one, and losing it would let two different
  // posts resolve to the same filename.
  if (!cleaned) return fallback;
  return cleaned;
}

/**
 * Position within the post, zero-padded so a carousel's files sort in post
 * order in a file browser, where `_10` would otherwise fall between `_1` and
 * `_2`. Single-media posts get `_01` too, so one rule covers every case.
 */
function orderOf(index) {
  return String(index).padStart(2, "0");
}

/**
 * The file's name, without any folder.
 * @param {object} post - normalized post
 * @param {object} item - normalized media item
 */
export function fileNameFor(post, item) {
  const author = sanitizeSegment(post.author, UNKNOWN_AUTHOR);
  const shortcode = sanitizeSegment(post.shortcode, "post");
  const extension = sanitizeSegment(item.max?.format, "bin").toLowerCase();
  return `ig_${author}_${shortcode}_${orderOf(item.index)}.${extension}`;
}

/**
 * Path handed to the downloads API, relative to the browser's download
 * directory. Flat: the author is already in the file name, so a per-author
 * folder would only repeat it. Nothing is written to the download root.
 */
export function downloadPathFor(post, item) {
  return `${ROOT_FOLDER}/${fileNameFor(post, item)}`;
}
