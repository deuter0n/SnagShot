# Save a profile's Highlights

## Why

Highlights are stories the author chose to keep. They are the part of someone's
stories worth saving most — the rest expire in a day — and they are the one
surface SnagShot currently refuses by name.

A capture of a cold-loaded highlight page shows the work is small. Highlights
reuse the story shape exactly: a tray with `user.username`, items carrying
their own `code`, `image_versions2`, and `video_versions` entries holding only
`type` and `url`. Everything downstream of `normalizeTray` already handles all
of that, including the unsized-rendition fix stories needed.

## What changes

- `/stories/highlights/<id>/` becomes a supported address rather than an
  explicitly refused one.
- Lookup learns one more payload: highlights are published under
  `xdt_api__v1__feed__reels_media__connection`, a Relay connection, rather
  than the plain `reels_media` array stories use.
- The popup names the highlight it is showing, since a profile has many and
  the author's name alone does not say which.
- The "Highlights aren't supported" empty state is removed.

## What does not change

`normalizeTray`, naming, identity, the already-downloaded record, selection
and the grid are all untouched. A highlight item is a story item; the only new
knowledge is where the tray is found and how it is addressed.

## Not in scope

- Listing a profile's highlights so one can be picked. SnagShot acts on the
  address in the tab, and a highlight has its own address.
- Paginating the connection. Its cursor pages over highlights, not over one
  highlight's items, so there is nothing to follow to read a highlight whole.
