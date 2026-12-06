// The contact sheet.
//
// Renders only the normalized shape from src/media.js; knows nothing about
// Instagram. See specs/media-download/spec.md - "Media grid presentation".

import { el, svg } from "./dom.js";
import { isAvailable, UNAVAILABLE_COPY } from "./media.js";
import { formatDimensions } from "./format.js";

/** A slashed circle: this item has no file behind it. */
function unavailableIcon() {
  return svg(
    "svg",
    { width: "10", height: "10", viewBox: "0 0 10 10", fill: "none", "aria-hidden": "true" },
    [
      svg("circle", { cx: "5", cy: "5", r: "4", stroke: "currentColor", "stroke-width": "1.2" }),
      svg("path", {
        d: "M2.4 7.6 7.6 2.4", stroke: "currentColor",
        "stroke-width": "1.2", "stroke-linecap": "round",
      }),
    ],
  );
}

/**
 * The frame takes the shape of what will actually be downloaded rather than
 * cropping square. Reserving the ratio up front also stops the sheet
 * reflowing as thumbnails arrive.
 */
function thumb(item) {
  return el(
    "div",
    { class: "thumb", style: `aspect-ratio: ${item.aspect || 1}` },
    [
      item.poster
        ? el("img", { class: "cell-img", src: item.poster, alt: "", loading: "lazy" })
        : el("div", { class: "cell-img cell-img--missing" }),
    ],
  );
}

function cell(item, total, { selected, onToggle, onExtend, saved, onForget }) {
  const available = isAvailable(item);

  // Already on disk. Shown as done rather than as broken - the opposite state
  // from "cannot be downloaded", so it must not borrow its look. A button
  // rather than a clickable div, so it stays reachable from the keyboard.
  if (available && saved) {
    return el("li", { class: "cell cell--saved" }, [
      el(
        "button",
        {
          type: "button",
          class: "frame frame--saved",
          title: "Downloaded. Click to allow downloading it again.",
          onClick: () => onForget(item),
        },
        [
          el("span", { class: "mark mark--saved", "aria-hidden": "true" }, [
            el("span", { class: "tick" }),
          ]),
          thumb(item),
        ],
      ),
      el("p", { class: "cell-bar" }, [
        el("span", { text: formatDimensions(item.max) }),
        el("span", { class: "cell-format", text: item.max.format }),
      ]),
    ]);
  }

  // The native input stays in the tab order and the accessibility tree; the
  // visible mark is drawn from its state.
  const frame = available
    ? el("label", {
        class: "frame",
        onClick: (event) => {
          if (!event.shiftKey) return;
          // Stop the label toggling its own box: the range decides every
          // item's state, this one included.
          event.preventDefault();
          onExtend(item.index, !selected);
        },
      }, [
        el("input", {
          type: "checkbox",
          class: "frame-input",
          checked: selected ? "checked" : null,
          "aria-label": `Select item ${item.index} of ${total}`,
          onChange: (event) => onToggle(item.index, event.target.checked),
        }),
        el("span", { class: "mark", "aria-hidden": "true" }, [
          el("span", { class: "tick" }),
        ]),
        thumb(item),
      ])
    : el("div", { class: "frame frame--locked" }, [thumb(item)]);

  return el(
    "li",
    {
      class: ["cell", available ? "" : "cell--unavailable"].filter(Boolean).join(" "),
    },
    [
      frame,
      // A strip under the frame carrying what the file will be. The format is
      // read from the URL, so a photo served as webp rather than jpg says so
      // here rather than surprising you in the folder. It also distinguishes
      // video from photo without drawing anything over the image.
      available
        ? el("p", { class: "cell-bar" }, [
            el("span", { text: formatDimensions(item.max) }),
            el("span", { class: "cell-format", text: item.max.format }),
          ])
        : el("p", { class: "cell-bar cell-bar--muted" }, [
            unavailableIcon(),
            el("span", {
              text: UNAVAILABLE_COPY[item.unavailable] ?? "Not downloadable",
            }),
          ]),
    ],
  );
}

/**
 * @param {object} post - normalized post
 * @param {{selected: Set<number>, onToggle: (index: number, on: boolean) => void}} options
 */
export function renderGrid(post, { selected, onToggle, onExtend, isSaved, onForget }) {
  const total = post.items.length;
  return el(
    "ul",
    { class: "grid" },
    post.items.map((item) =>
      cell(item, total, {
        selected: selected.has(item.index),
        saved: isSaved(item),
        onToggle,
        onExtend,
        onForget,
      }),
    ),
  );
}

function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/**
 * What the post holds, by type. A zero is left out rather than printed, so a
 * post of six photos reads "6 photos" and not "6 photos, 0 videos".
 *
 * Composition is worth the space because video is the only kind that can come
 * back with nothing to download; seeing that a post contains any primes the
 * reader for an unavailable cell further down.
 */
function describeContents(items, isStory) {
  const photos = items.filter((item) => item.kind === "photo").length;
  const videos = items.length - photos;

  // Stories are labelled as such: "4 photos" reads identically for a
  // four-slide carousel and for four separate stories, and they behave
  // differently - the stories expire, the carousel does not.
  if (isStory) return plural(items.length, "story").replace("storys", "stories");

  const parts = [];
  if (photos) parts.push(plural(photos, "photo"));
  if (videos) parts.push(plural(videos, "video"));
  return parts.join(", ") || "no media";
}

/**
 * Header fields. No publication time: filenames carry the shortcode instead,
 * so there is nothing here that a reader would need to match against a file,
 * and no clock to disagree about.
 */
export function postSummary(post) {
  // A highlight's items are stories too - saved ones - so they are counted
  // the same way. What differs is that a highlight has a name, and a profile
  // holds many, so the author alone would not say which one is open.
  const tray = post.kind === "story" || post.kind === "highlight";
  return {
    author: `@${post.author}`,
    title: tray ? post.title ?? null : null,
    count: describeContents(post.items, tray),
  };
}
