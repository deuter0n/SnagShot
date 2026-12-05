// The popup's non-grid states: what is shown when there is no grid to show.
//
// See specs/media-download/spec.md - "Explanatory empty states". Each says
// what happened and what to do about it, in that order, in one short line.
// None of them prints a URL pattern or a file path: those are documentation,
// and this is an interface.

import { el, svg } from "./dom.js";
import { UNSUPPORTED } from "./url.js";
import { LOOKUP_ERROR } from "./lookup.js";

/** A frame with a corner mark: "a post". */
function postGlyph() {
  return svg(
    "svg",
    { class: "state-glyph", width: "30", height: "30", viewBox: "0 0 30 30", fill: "none", "aria-hidden": "true" },
    [
      svg("rect", {
        x: "4.5", y: "4.5", width: "21", height: "21", rx: "5",
        stroke: "currentColor", "stroke-width": "1.6",
      }),
      svg("circle", { cx: "11.5", cy: "11.5", r: "2.1", fill: "currentColor" }),
      svg("path", {
        d: "M6.4 22.6 12.9 16a2 2 0 0 1 2.8 0l7.9 7.9",
        stroke: "currentColor", "stroke-width": "1.6", "stroke-linecap": "round",
      }),
    ],
  );
}

/** A circled mark: something went wrong. */
function alertGlyph() {
  return svg(
    "svg",
    { class: "state-glyph", width: "30", height: "30", viewBox: "0 0 30 30", fill: "none", "aria-hidden": "true" },
    [
      svg("circle", { cx: "15", cy: "15", r: "10.5", stroke: "currentColor", "stroke-width": "1.6" }),
      svg("path", { d: "M15 9.5v6.8", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round" }),
      svg("circle", { cx: "15", cy: "20.2", r: "1.2", fill: "currentColor" }),
    ],
  );
}

function state({ glyph, title, body, aside }) {
  return el("div", { class: "state" }, [
    glyph,
    el("p", { class: "state-title", text: title }),
    el("p", { class: "state-body", text: body }),
    aside ? el("p", { class: "state-aside", text: aside }) : null,
  ]);
}

const UNSUPPORTED_COPY = {
  [UNSUPPORTED.NOT_A_POST]: {
    title: "Open a post first",
    body: "SnagShot works on one post or reel at a time. Open one, then click the icon.",
  },
  [UNSUPPORTED.NOT_INSTAGRAM]: {
    title: "Nothing to save here",
    body: "Open a post or reel on Instagram, then click the icon.",
  },
  [UNSUPPORTED.NOT_A_URL]: {
    title: "Nothing to save here",
    body: "Open a post or reel on Instagram, then click the icon.",
  },
};

export function renderUnsupported(reason) {
  const copy = UNSUPPORTED_COPY[reason] ?? UNSUPPORTED_COPY[UNSUPPORTED.NOT_A_POST];
  return state({ glyph: postGlyph(), ...copy });
}

const FAILURE_COPY = {
  [LOOKUP_ERROR.AUTH]: {
    title: "Can't see this post",
    body: "Check that you're signed in to Instagram, then reload the page.",
  },
  [LOOKUP_ERROR.TRANSPORT]: {
    title: "Couldn't reach the page",
    body: "Reload the page and try again.",
  },
  [LOOKUP_ERROR.UNREADABLE]: {
    title: "SnagShot needs an update",
    body: "Instagram changed how it serves posts, so this one can't be read.",
    // Quiet, and last: the person reading this is also the one who fixes it.
    aside: "docs/lookup-notes.md",
  },
};

export function renderFailure(reason) {
  const copy = FAILURE_COPY[reason] ?? FAILURE_COPY[LOOKUP_ERROR.UNREADABLE];
  return state({ glyph: alertGlyph(), ...copy });
}

export function renderEmpty() {
  return state({
    glyph: postGlyph(),
    title: "Nothing to save",
    body: "This post has no photos or videos SnagShot can download.",
  });
}

/**
 * Shown only once a lookup is slow enough to need it - reading the document is
 * usually instant, and a spinner that flashes for a moment reads as a glitch.
 */
export function renderLoading() {
  return el("div", { class: "state" }, [
    el("div", { class: "spinner", role: "status", "aria-label": "Reading post" }),
    el("p", { class: "state-body", text: "Reading post…" }),
  ]);
}
