# Proposal

## Why

Stories are the one Instagram surface SnagShot cannot reach. Opening
`instagram.com/stories/<username>/` gives the unsupported-page state, so the
only way to keep a story is a screenshot — which is exactly the downscaled
copy this tool exists to avoid.

Measuring the page shows the work is small. A cold-loaded story page inlines
its own payload under `xdt_api__v1__feed__reels_media`, in the same wrapper
the post pages use, so the existing walk finds it with no new parser and no
network request. Story items carry `code`, `taken_at`, `image_versions2` and
`video_versions` in the shapes the normalizer already reads.

## What Changes

- Recognize `instagram.com/stories/<username>/` and
  `instagram.com/stories/<username>/<story_id>/` as supported pages.
- Resolve a story page into every story that user currently has up, each as a
  media item, so one opening of the popup covers the whole tray.
- Take the author from the story tray rather than from the item: story items
  carry only numeric user ids, while the tray carries the username.
- Name saved stories `ig_<username>_<story_code>.<ext>`, without the position
  suffix that posts use.

### Decisions taken

- **The unit is the tray, not one story.** A story page carries every story
  the user currently has up, and the grid already presents N items for
  selection. This is the carousel model applied to a different surface, not
  the profile-wide bulk download the project excludes: it is one page's worth
  of items, typically under twenty.
- **No position suffix in story filenames.** A carousel's `_03` records that
  an item is the third of eight. Stories are independent of one another and
  each carries its own `code`, so an index would always read `_01` and record
  nothing.
- **An expired story keeps its downloaded mark.** Stories vanish after 24
  hours while the already-downloaded record persists, so marks accumulate for
  items that no longer exist. The record is capped and a stale entry is inert;
  clearing it would cost more than it saves.

### Explicitly out of scope

- Highlights, which are a separate surface with their own addresses.
- Watching for new stories, or saving on a schedule. The popup acts when
  opened, as it does everywhere else.
- Any indication to the poster that a story was saved. The extension reads
  what the browser already fetched and sends nothing.

## Capabilities

### New Capabilities

None. Stories are a new surface for behavior these capabilities already
describe, not a new behavior.

### Modified Capabilities

- `post-media-lookup`: URL recognition widens beyond post and reel
  permalinks; enumeration covers a story tray; author resolution gains a case
  where the name lives on the container rather than on the item.
- `media-download`: the filename rule covers items that have no position
  within a parent, and the post context line covers a story tray.

## Impact

- `src/url.js` — a story address names a user, not a media id, so recognition
  needs a branch rather than another entry in the permalink table.
- `src/lookup.js` — a story page carries several trays; the right one is
  chosen by the username in the address.
- `src/normalize.js` — author passed from the tray into each item.
- `src/naming.js` — omit the position suffix for items without one.
- No change to the grid, selection, download dispatch, background worker, or
  the already-downloaded record.
- No new permissions: `https://www.instagram.com/*` already covers story
  pages, and no new network destination is involved.
