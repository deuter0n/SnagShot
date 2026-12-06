# Tasks

Tests run with `npm test` (`node --test`, no dependencies). Pure logic is unit
tested; `src/grid.js` and `src/states.js` are covered through
`test/helpers/dom-stub.js`. Anything touching the browser or the live site is
verified by hand.

Fixtures must mirror real key names. The highlight fixture is built from the
payload captured on a live highlight page: a connection holding edges, each
node a tray with `id` `highlight:<id>`, `reel_type` `highlight_reel`, a
`title`, a `user` carrying `username`, and items in the story shape.

## 1. Addressing a highlight

- [x] 1.1 Recognise `/stories/highlights/<id>/` as supported, returning
      `{kind:"highlight", highlightId}`, and verify `node --test` shows it
      carries no username and no shortcode
- [x] 1.2 Reject `/stories/highlights/` with no identifier, and one whose
      identifier is not an identifier, and verify `node --test` covers both
- [x] 1.3 Remove the "Highlights aren't supported" state and the reason code
      behind it, and verify `node --test` no longer expects either

## 2. Reading the connection

- [x] 2.1 Build a highlight fixture from the captured shape — a connection
      with `edges`, `page_info`, and a node in the story tray shape — and
      verify `node --test` loads it
- [x] 2.2 Extract the node whose id matches the address, allowing for the
      `highlight:` prefix the payload adds, and verify `node --test` covers a
      document holding several highlights
- [x] 2.3 Refuse rather than substitute when no node matches, and verify
      `node --test` asserts nothing is returned for an absent highlight
- [x] 2.4 Leave `page_info` unread, since its cursor pages over highlights
      rather than over one highlight's items, and verify `node --test` shows
      a highlight found beside `has_next_page: true` is returned in full
- [x] 2.5 Fetch the highlight address and walk the result when the document
      holds no connection, as stories and posts already do
- [x] 2.6 Document the highlight payload and its field table in
      `docs/lookup-notes.md`, and verify the note names the query and the
      `highlight:` prefix

## 3. Normalizing and presenting

- [x] 3.1 Normalize a highlight node with the existing tray normalizer,
      carrying its title, and verify `node --test` asserts the author is the
      username and an item's identity is its own code
- [x] 3.2 Name the highlight in the popup context beside the author, omitting
      it where there is none, and verify `node --test` covers both
- [x] 3.3 Verify through the DOM stub that a highlight renders one cell per
      item, as a story tray does

## 4. Integration verification

- [ ] 4.1 Verify by hand on a cold-loaded highlight address: every item
      listed, a photo and a video both saved, the title shown
- [ ] 4.2 Verify a highlight opened by clicking its cover on a profile
      resolves the same way, without reloading
- [ ] 4.3 Verify stories and posts still behave exactly as before

## Workflow follow-up

- Archive `add-story-download` before this one: both modify the same
  requirements, and this change's delta was written to carry the other's
  scenarios so that either order is safe.
- Archive this change once implementation is verified.
