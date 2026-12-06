# Tasks

Tests run with `npm test` (`node --test`, no dependencies). Pure logic is unit
tested; `src/grid.js` is covered through `test/helpers/dom-stub.js`. Anything
touching the browser or the live site is verified by hand.

Fixtures must mirror real key names. A story fixture is built from the payload
captured on a live story page: `reels_media[].items[]`, items carrying `code`,
`taken_at`, `image_versions2.candidates` and a `user` with ids but no
username.

## 1. Addresses

- [x] 1.1 Give `recognizePostUrl` a discriminated result — `{kind:"post",
      shortcode}` or `{kind:"story", username}` — and update its existing
      callers, and verify `node --test` still passes every current URL case
- [x] 1.2 Recognise `/stories/<username>/` and `/stories/<username>/<id>/`,
      discarding the id, and verify `node --test` covers both forms plus the
      story-adjacent paths that must still be rejected

## 2. Item identity

- [x] 2.1 Give every normalized item an `identity` string — a post item's is
      its post shortcode and zero-padded position, a story's is its own code —
      and verify `node --test` asserts a post item's identity is unchanged
      from what its filename used to be built from
- [x] 2.2 Build filenames from `identity` rather than from shortcode plus
      position, and verify `node --test` shows post filenames byte-identical
      to before and a story named with no position suffix
- [x] 2.3 Key the already-downloaded record on `identity`, and verify
      `node --test` covers two stories by one author not colliding
- [x] 2.4 Note in `docs/lookup-notes.md` that the record's keys changed, so
      marks reset once, and verify the note names the release it changed in

## 3. Reading a story tray

- [x] 3.1 Build a story fixture from the captured payload shape and verify
      `node --test` loads it and finds the tray and its items
- [x] 3.2 Extract the tray matching the address's username, refusing when
      absent rather than using another, and verify `node --test` covers a page
      holding two trays and a page holding none for that user
- [x] 3.3 Normalize a tray's items, taking the author from the tray, and
      verify `node --test` asserts the author is the username and not a
      numeric id
- [x] 3.4 Document the story payload and its field table in
      `docs/lookup-notes.md`, and verify the note names the query
      (`xdt_api__v1__feed__reels_media`) and where the username lives

## 4. Presenting stories

- [x] 4.1 Show in the popup header that the items are stories rather than one
      post's media, and verify `node --test` covers the story and post forms
      of the context line
- [x] 4.2 Verify through the DOM stub that a story tray renders one cell per
      story with its dimensions and format, as a carousel does

## 5. Integration verification

- [x] 5.1 Verify by hand on a cold-loaded `instagram.com/stories/<user>/`:
      every current story listed, a photo and a video both saved, filenames
      carrying no position suffix
      - Verified: stories listed, photo saved, no position suffix.
      - Verified after task 6: a story's video saves as mp4.
- [x] 5.2 Verify posts still behave exactly as before — a carousel's
      filenames unchanged, its already-downloaded marks working — since the
      identity change touches every saved name
- [ ] 5.3 Verify a story address for a user with no current stories reports
      that rather than showing an empty grid
      - **Not reachable from the browser**: Instagram redirects
        `/stories/<user>/` to that user's profile when they have no current
        stories, so the popup never sees the address. The guard still matters
        — it is what stops a page holding several trays from handing back
        another person's stories — and is covered by unit tests instead.

## 6. A story's video

- [x] 6.1 Capture a video story's item shape — `video_versions` is present
      with entries holding `type` and `url` alone, no dimensions — and verify
      the capture is recorded in `docs/lookup-notes.md` as key names and
      types only
- [x] 6.2 Correct the fixture to that shape, which reproduces the
      stream-only report, and verify `node --test` fails on it before the fix
- [x] 6.3 Size an unsized rendition from the item's own
      `original_width`/`original_height`, and verify `node --test` asserts a
      story video is downloadable, keeps all three renditions, and is not
      drawn square
- [x] 6.4 Leave `type` unread, since no capture establishes what its values
      mean, and verify `node --test` pins that a tie takes Instagram's
      best-first order

## 7. The popup's words

- [x] 7.1 Rewrite every non-grid state as guidance rather than a technical
      report — no file path, no account of Instagram's data — and verify
      `node --test` asserts no state's text carries one
- [x] 7.2 Say "media" rather than "post", since a story is not a post, and
      verify `node --test` covers every state's title
- [x] 7.3 Report a Highlight distinctly from an unsupported page, so the
      reader is not told to open the kind of page they are on, and verify
      `node --test` covers the address and the copy
- [x] 7.4 Cover `src/states.js` through the DOM stub, which had no tests at
      all, and verify every state renders a title, a body and a next step
- [x] 7.5 Remove the unreachable empty state, which `normalizePost` and
      `normalizeTray` already make impossible by refusing an empty item list
- [ ] 7.6 Verify by hand in the popup: a Highlight, a profile page, a
      non-Instagram tab, and a signed-out tab each read sensibly

## 8. A story opened from the feed

- [x] 8.1 Fetch the story address and walk the returned HTML when the
      document holds no tray, mirroring the fallback a post already uses
- [x] 8.2 Decide `auth` on whether a payload was seen in either the document
      or the fetched copy, since an absent inline payload is the NORMAL case
      for a story opened from the feed and must not read as a sign-in failure
- [ ] 8.3 Verify by hand: click a story ring in the feed, then the icon —
      the tray lists and a story saves, without reloading the page
- [ ] 8.4 Verify the cause recorded in `docs/lookup-notes.md` matches what
      the console reports — the note says a feed-opened story inlines no
      tray, which is inferred from the post behaviour and not yet measured.
      Correct the note if the console says otherwise, then promote it to
      CLAUDE.md's measured facts

## Workflow follow-up

- Archive the change once implementation is verified.
