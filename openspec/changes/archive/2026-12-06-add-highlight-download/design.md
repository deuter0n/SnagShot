# Design

## What the capture showed

A cold-loaded `/stories/highlights/17900848927100074/`:

```
xdt_api__v1__feed__reels_media__connection
  ├── page_info   has_next_page: false, end_cursor "highlight:17900848927100074"
  └── edges[1]
        └── node  id         "highlight:17900848927100074"
                  reel_type  "highlight_reel"
                  title      string - the highlight's name
                  user       carries `username`
                  items[78]  code, media_type, original_width/height,
                             image_versions2, video_versions[{type,url}]
```

Three things follow.

**The node is a tray.** Its shape is what `reels_media[]` holds for stories,
so `normalizeTray` takes it unchanged. No new normalizer, no new fixture
shape, no change to naming, identity, selection or the grid.

**The connection wraps trays, not items.** All 78 items were inline and
`has_next_page` was false, so the cursor pages over highlights, not over a
highlight's contents. Nothing needs fetching page by page.

**The author is on the node.** Unlike a story item, whose `user` holds only
numeric ids, the highlight node's `user` carries `username`. The rule "a
tray's author comes from the tray" already covers it.

## Addressing: the id, not a username

A story address names a user and resolves to whatever they have up now. A
highlight address names one fixed collection. So recognition returns a third
discriminated form:

```js
{ supported: true, kind: "highlight", highlightId: "17900848927100074" }
```

The node's `id` is the URL's id behind a `highlight:` prefix. Selection
compares against the prefixed form and never against position: a page could
carry more than one edge, and taking the first would hand back a collection
nobody asked for. This is the same rule that makes `findStoryTray` select by
username.

## Why not reuse the story extractor

The walk differs only in what it recognizes, but merging them would mean one
function taking either a username or an id and branching inside. Two small
sibling functions that each do one thing read better than one that asks which
caller it has. They sit beside each other in `lookup.js`, which is already the
file where Instagram's shapes live.

The fetch fallback is shared behaviour, not shared code: a highlight opened by
clicking a ring on a profile inlines nothing, exactly as a story opened from
the feed does, so it fetches its own address and walks the result.

## Naming the highlight in the popup

A profile holds many highlights and the author's name does not say which one
is open. The context line shows the title where the tray carries one:

```
@someuser · Japan 2024 · 78 stories
```

The title is author-supplied text, so it is set as text content and truncated
by CSS, never interpolated into markup.

## What a highlight is called on disk

Nothing new. An item's identity is its own `code`, as a story's is, so a
highlight item saves as `ig_<author>_<code>.<ext>`. An item saved first as a
live story and later from a highlight resolves to the same name and the same
already-downloaded key, which is correct: it is the same item.

## Pagination

`page_info` is deliberately not read. Its cursor pages over highlights, not
over one highlight's items - the captured page held all 78 items inline
beside `has_next_page: false` - so a further page would mean more
collections, never a partial one.

What is NOT established is whether a very large highlight inlines every item.
78 did. If one is ever found whose grid is short, that is the thing to
measure, and the fail-loudly invariant says to refuse rather than to show
part of it.
