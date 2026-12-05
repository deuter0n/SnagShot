# Tasks

Tests use Node's built-in test runner (`node --test`), which needs no
dependencies and no build step. Pure logic — URL recognition, response
normalization, rendition selection, filename construction — is unit tested
against saved fixtures. Everything that touches the browser or the live site is
verified by hand, which is the honest option for an unpacked personal
extension.

Trim captured fixtures to the fields actually consumed, and capture them from
your own posts where possible.

## 1. Extension scaffold

- [x] 1.1 Write `manifest.json` (Manifest V3, `action` popup, permissions
      `downloads`, `scripting`, `activeTab`, host access to
      `https://www.instagram.com/*`) and verify it loads at
      `chrome://extensions` with no errors and the toolbar icon appears
- [x] 1.2 Create `popup.html` and `popup.js` with a placeholder body and verify
      clicking the toolbar icon opens the popup and renders the placeholder
- [x] 1.3 Write `README.md` covering load-unpacked steps and verify a clean
      profile can install the extension by following it as written

## 2. URL recognition

- [x] 2.1 Implement shortcode extraction for `/p/<shortcode>/` and
      `/reel/<shortcode>/`, tolerating trailing segments, query strings, and
      fragments, and verify `node --test` covers all five recognition scenarios
      in `specs/post-media-lookup/spec.md`
- [x] 2.2 Have the popup read the active tab's URL and render the
      unsupported-page state naming the supported URL forms, and verify by
      opening the popup on the feed, a profile, and a non-Instagram site

## 3. Post lookup

- [x] 3.1 Implement the injected lookup function that requests the post's data
      in page context and returns it raw, and verify against a live permalink
      that data comes back — this is where the design's open questions about
      endpoint and headers get answered
- [x] 3.2 Normalize the raw response into the media item list (type, ordered
      renditions, maximum, poster, duration) and verify `node --test` passes
      against saved fixtures for a single photo, a carousel, and a mixed
      photo/video carousel
- [x] 3.3 Filter video renditions to self-contained files only, marking items
      unavailable when no such rendition exists, and verify `node --test`
      covers both a progressive-available and a manifest-only fixture, with no
      segment fetching on either path
- [x] 3.4 Classify lookup failures as authentication, transport, or
      uninterpretable, never as an empty post, and verify `node --test` covers
      each branch plus a manual signed-out run against a real permalink
- [x] 3.5 Document the expected response shape and the repair procedure in
      `docs/lookup-notes.md`, and verify the note names the single function to
      edit when Instagram changes shape

## 4. Grid rendering

- [x] 4.1 Render one cell per media item with thumbnail, position, and the
      maximum rendition's dimensions, and verify a real seven-slide carousel
      shows seven cells in post order with dimensions on each
- [x] 4.2 Mark video cells with a video indicator and duration, and verify
      against a real mixed carousel that photo and video cells are
      distinguishable at a glance
- [x] 4.3 Render unavailable items with their reason and make them
      unselectable, and verify with a manifest-only fixture that the cell
      states the reason and cannot be ticked
- [x] 4.4 Render the unsupported, authentication-failure, and unreadable-
      response empty states, and verify each by triggering its condition rather
      than by forcing the state in code

## 5. Selection

- [x] 5.1 Implement per-item toggle, select-all, and clear-all with select-all
      skipping unavailable items, and verify `node --test` covers the selection
      scenarios in `specs/media-download/spec.md`
- [x] 5.2 Display the selected count and disable the download action at zero,
      and verify by hand that the action is unavailable on an untouched grid
      and becomes available on first selection

## 6. Download

- [x] 6.1 Implement the filename builder (author, publication date, shortcode,
      position, extension matching the served format) and verify `node --test`
      asserts the same item twice produces an identical name
- [x] 6.2 Place files in a per-author subfolder of the extension's own download
      folder and verify a real save lands there with nothing written to the
      download root
- [x] 6.3 Dispatch every selected item in one synchronous burst from the click
      handler, with no awaits between dispatches, and verify that selecting a
      large video plus several photos and dismissing the popup immediately
      still completes every download

## 7. Integration verification

- [x] 7.1 Verify end to end on a single photo, a carousel, a mixed carousel,
      and a reel, opening each by cold load in a fresh tab rather than by
      clicking through Instagram, since cold load is the path the design is
      built for and the one that in-page interception would have missed
- [x] 7.2 Verify saved files open correctly in an image viewer and a video
      player without renaming, confirming extensions match actual formats

## Workflow follow-up

- Archive the change once implementation is verified.
