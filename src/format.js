// Display formatting. Pure: no DOM, no browser APIs.

/**
 * Dimensions as shown under each cell, e.g. "1080x1350".
 * @param {{width: number, height: number}|null} rendition
 */
export function formatDimensions(rendition) {
  if (!rendition) return "—";
  const { width, height } = rendition;
  if (!Number.isFinite(width) || !Number.isFinite(height)) return "—";
  return `${Math.round(width)}x${Math.round(height)}`;
}

