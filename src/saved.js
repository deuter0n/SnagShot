// Remembering what has already been downloaded.
//
// Keyed by the saved file's path, which is deterministic for a given item -
// see src/naming.js. Persisted, because the case this exists to prevent is
// coming back to a post later and saving it all again; an in-memory record
// would forget exactly when it matters.

const KEY = "savedFiles";

/** Plenty for a personal tool, and keeps the record from growing forever. */
const LIMIT = 2000;

/**
 * Pure: fold newly saved paths into the record, most recent last, capped.
 * @param {string[]} existing
 * @param {string[]} added
 * @returns {string[]}
 */
export function mergeSaved(existing, added) {
  const incoming = [...new Set(added)];
  const kept = existing.filter((name) => !incoming.includes(name));
  return [...kept, ...incoming].slice(-LIMIT);
}

/** Pure: drop one path, so its item can be downloaded again. */
export function removeSaved(existing, name) {
  return existing.filter((entry) => entry !== name);
}

async function read() {
  const stored = await chrome.storage.local.get(KEY);
  return Array.isArray(stored[KEY]) ? stored[KEY] : [];
}

/** Every path downloaded so far. */
export async function loadSaved() {
  return new Set(await read());
}

/** Record paths as downloaded; returns the updated set. */
export async function rememberSaved(names) {
  const merged = mergeSaved(await read(), names);
  await chrome.storage.local.set({ [KEY]: merged });
  return new Set(merged);
}

/** Forget one path, so the item becomes downloadable again. */
export async function forgetSaved(name) {
  const remaining = removeSaved(await read(), name);
  await chrome.storage.local.set({ [KEY]: remaining });
  return new Set(remaining);
}
