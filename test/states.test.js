import test from "node:test";
import assert from "node:assert/strict";

import { installDom, byClass, textOf } from "./helpers/dom-stub.js";
import { UNSUPPORTED } from "../src/url.js";
import { LOOKUP_ERROR } from "../src/lookup.js";

let teardown;
test.beforeEach(() => { teardown = installDom(); });
test.afterEach(() => teardown());

// Imported after the DOM exists, since the module builds elements on call.
const { renderUnsupported, renderFailure, renderLoading } =
  await import("../src/states.js");

const read = (node) => ({
  title: textOf(byClass(node, "state-title")[0] ?? null),
  body: textOf(byClass(node, "state-body")[0] ?? null),
});

const EVERY_STATE = [
  ...Object.values(UNSUPPORTED).map((r) => ({
    name: `unsupported:${r}`, node: () => renderUnsupported(r),
  })),
  ...Object.values(LOOKUP_ERROR).map((r) => ({
    name: `failure:${r}`, node: () => renderFailure(r),
  })),
];

test("every state renders a title and a body", () => {
  // The guard this file exists for: states.js had no coverage at all, and a
  // missing function in a sibling file once left the whole suite green while
  // the popup rendered nothing.
  for (const { name, node } of EVERY_STATE) {
    const { title, body } = read(node());
    assert.ok(title, `${name} has no title`);
    assert.ok(body, `${name} has no body`);
  }
});

test("Scenario: Unsupported page / no state is a technical report", () => {
  // The requirement: guidance to the reader, not a technical report. These
  // are the shapes that keep creeping back in.
  const FORBIDDEN = [
    [/\//, "a URL pattern or file path"],
    [/\.(js|md|json)\b/, "a filename"],
    [/\b(payload|JSON|API|CDN|endpoint|manifest|rendition|shortcode|DOM)\b/i,
      "an internal term"],
    [/_/, "an identifier"],
  ];

  for (const { name, node } of EVERY_STATE) {
    const { title, body } = read(node());
    for (const [pattern, what] of FORBIDDEN) {
      assert.doesNotMatch(`${title} ${body}`, pattern, `${name} prints ${what}`);
    }
  }
});

test("every state says what to do next", () => {
  // A state that only reports a problem leaves the reader stuck.
  for (const { name, node } of EVERY_STATE) {
    const { body } = read(node());
    assert.match(body, /\b(open|go to|reload|sign in|click)\b/i,
      `${name} suggests no next step`);
  }
});

test("states speak of media, not posts, because a story is not a post", () => {
  for (const { name, node } of EVERY_STATE) {
    const { title } = read(node());
    assert.doesNotMatch(title, /\bposts?\b/i, `${name}'s title says "post"`);
  }
});

test("an unreadable lookup does not blame the reader or name the fix", () => {
  const { title, body } = read(renderFailure(LOOKUP_ERROR.UNREADABLE));
  assert.doesNotMatch(`${title} ${body}`, /update|version|install/i,
    "asking for an update is not something the reader can act on");
  assert.match(body, /reload/i, "a reload clears most of what lands here");
});

test("a Highlight is not told to open a stories page", () => {
  // It is already one. This is the whole reason the reason code exists.
  const { title, body } = read(renderUnsupported(UNSUPPORTED.HIGHLIGHT));
  assert.match(`${title} ${body}`, /highlight/i);
  assert.doesNotMatch(body, /open a post|go to a post/i);
});

test("an unknown reason still renders rather than throwing", () => {
  assert.doesNotThrow(() => renderUnsupported("something-new"));
  assert.doesNotThrow(() => renderFailure("something-new"));
  assert.ok(read(renderFailure("something-new")).title);
});

test("the loading state names no kind of media it might be reading", () => {
  const node = renderLoading();
  assert.doesNotMatch(textOf(byClass(node, "state-body")[0]), /\bposts?\b/i);
});
