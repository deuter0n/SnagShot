import test from "node:test";
import assert from "node:assert/strict";

import { formatDimensions } from "../src/format.js";

test("formatDimensions renders a rendition's real pixel size", () => {
  assert.equal(formatDimensions({ width: 1080, height: 1350 }), "1080x1350");
  assert.equal(formatDimensions({ width: 640, height: 640 }), "640x640");
});

test("formatDimensions rounds fractional dimensions", () => {
  assert.equal(formatDimensions({ width: 1079.6, height: 1350.2 }), "1080x1350");
});

test("formatDimensions degrades rather than printing junk", () => {
  assert.equal(formatDimensions(null), "—");
  assert.equal(formatDimensions({ width: NaN, height: 100 }), "—");
  assert.equal(formatDimensions({}), "—");
});







