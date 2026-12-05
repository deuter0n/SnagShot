// The popup's non-grid states: what is shown when there is no grid to show.
//
// See specs/media-download/spec.md - "Explanatory empty states". Each says
// what happened and what to do about it, in that order, in one short line.
//
// Written for someone who wants their photos, not for someone debugging the
// extension. No URL patterns, no file paths, no internal names, and nothing
// about how Instagram serves its data. Why a lookup failed is in the console,
// where the person who fixes it will look; it is not the reader's problem.
//
// They say "media" rather than "post", because a story is not a post.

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

// Being on the wrong Instagram page and being off Instagram entirely are the
// same situation to the reader - open the right page - so they differ only in
// where they point.
const OFF_INSTAGRAM = {
  title: "Nothing to save here",
  body: "Open a post, reel or someone's stories on Instagram, then click the icon again.",
};

const UNSUPPORTED_COPY = {
  [UNSUPPORTED.NOT_A_POST]: {
    title: "Open something first",
    body: "Go to a post, reel or someone's stories, then click the icon again.",
  },
  [UNSUPPORTED.HIGHLIGHT]: {
    title: "Highlights aren't supported",
    // Telling someone already on a stories page to open a stories page is
    // the least helpful thing this popup could say.
    body: "SnagShot doesn't work on highlights. Open someone's current stories instead.",
  },
  [UNSUPPORTED.NOT_INSTAGRAM]: OFF_INSTAGRAM,
  [UNSUPPORTED.NOT_A_URL]: OFF_INSTAGRAM,
};

export function renderUnsupported(reason) {
  const copy = UNSUPPORTED_COPY[reason] ?? UNSUPPORTED_COPY[UNSUPPORTED.NOT_A_POST];
  return state({ glyph: postGlyph(), ...copy });
}

const FAILURE_COPY = {
  [LOOKUP_ERROR.AUTH]: {
    title: "Can't see this media",
    body: "Sign in to Instagram and reload the page. If you're already signed in, this account may be private.",
  },
  [LOOKUP_ERROR.TRANSPORT]: {
    title: "Couldn't reach the page",
    body: "Reload the page and try again.",
  },
  [LOOKUP_ERROR.UNREADABLE]: {
    // Three different causes land here and the popup cannot tell them apart,
    // so it does not pretend to. A reload clears most of them.
    title: "Something went wrong",
    body: "Reload the page and try again. If it keeps happening, Instagram has probably changed something.",
  },
};

export function renderFailure(reason) {
  const copy = FAILURE_COPY[reason] ?? FAILURE_COPY[LOOKUP_ERROR.UNREADABLE];
  return state({ glyph: alertGlyph(), ...copy });
}

/**
 * Shown only once a lookup is slow enough to need it - reading the document is
 * usually instant, and a spinner that flashes for a moment reads as a glitch.
 */
export function renderLoading() {
  return el("div", { class: "state" }, [
    el("div", { class: "spinner", role: "status", "aria-label": "Loading" }),
    el("p", { class: "state-body", text: "Reading media…" }),
  ]);
}
