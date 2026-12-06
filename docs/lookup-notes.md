# Lookup notes

What to read when SnagShot stops finding media.

## The two files that break

**`src/lookup.js`** — three injected extractors, one per surface. Each runs
inside the page, finds its payload, and returns the raw node:

| Surface | Extractor | Finds it by |
|---|---|---|
| post, reel | `extractPostPayload` | the URL's shortcode, or being the only post |
| stories | `extractStoryPayload` | `user.username` on the tray |
| highlight | `extractHighlightPayload` | the node's `highlight:<id>` |

Each falls back to fetching its own address when the document holds nothing —
see "opened from the feed" below.

**`src/normalize.js`** — maps a node onto SnagShot's own shape.
`normalizePost` for a post, `normalizeTray` for both a story tray and a
highlight node, which are the same shape.

Nothing else in the extension knows a single Instagram key name. If the popup
says something went wrong, the fault is in one of these two files and
nowhere else. The grid, selection, naming and download code operate only on the
normalized shape defined in `src/media.js`, which Instagram cannot change.

## Where the data lives

On a cold load of a permalink, the post's data is **embedded in the HTML
document**, inside an inline `<script>`. No network request is made for it.
This is why the extension reads the document rather than intercepting traffic.

A post opened from a feed or profile is different. The address bar shows a
permalink but the document never reloads, and - measured, not assumed - that
document inlines **no post data at all**: the scan finds zero post nodes. So
the lookup falls back to fetching the permalink's own HTML and runs the same
walk over that. The fetch returns the server-rendered payload, so both routes
end at the same parser.

Observed wrapper path, for orientation only:

```
require[0][3][0].__bbox.require[0][3][1].__bbox.result.data
  .xdt_api__v1__media__shortcode__web_info.items[0]
```

**Do not hard-code this path.** It is Meta module-loader bookkeeping, differs
per query and per deploy, and will break long before the media shape does. The
lookup deep-walks the parsed payload instead, searching for a node that has a
`code` string plus one of `image_versions2`, `video_versions` or
`carousel_media`. When several match (a profile page carries many posts), the
one whose `code` equals the URL's shortcode wins.

Note the query name differs by surface. A permalink yields
`xdt_api__v1__media__shortcode__web_info`; a profile page yields
`xdt_api__v1__profile_timeline.profile_grid_items`. Searching by shape rather
than path means both work without special-casing.

## The post node

Fields SnagShot actually reads. Everything else is ignored.

| Field | Type | Used for |
|---|---|---|
| `code` | string | the shortcode; matched against the URL |
| `taken_at` | number | Unix **seconds**, multiply by 1000 |
| `user.username` | string | author — **only on the post**, slides carry a partial `user` with no username |
| `media_type` | number | 1 photo, 2 video, 8 carousel |
| `carousel_media` | array | one entry per slide; absent for single-media posts |
| `image_versions2.candidates` | array | `{url, width, height}`, ~13 entries, largest first |
| `video_versions` | array | `{url, width, height, type}`, ~4 entries. **Null on a carousel parent**, populated on video slides |

## Stories

A cold-loaded `instagram.com/stories/<username>/` page inlines its own payload
under **`xdt_api__v1__feed__reels_media`**, in the same wrapper the post pages
use. The same walk finds it; no second parser, and no network request.

```
reels_media[]            one entry per user - the page carries several
  ├── user.username      the USERNAME lives here, on the tray
  └── items[]            each a story, each with its own `code`
```

The field that catches people out: a story **item**'s `user` holds only
`pk`, `id` and `instagram_pk`. It cannot name its own author. Take the
username from the tray and pass it down — `normalizeTray` in
`src/normalize.js` does this.

| Field | Where | Used for |
|---|---|---|
| `user.username` | the **tray** | the author, and choosing which tray |
| `code` | the item | its identity, and so its filename |
| `taken_at` | the item | read, not currently displayed |
| `expiring_at` | the item | not used; stories vanish after 24 hours |
| `original_width` / `original_height` | the item | the size of EVERY video rendition |
| `image_versions2` | the item | same shape as a post |
| `video_versions` | the item | **only `type` and `url`** — see below |

A story page carries trays for several users. `findStoryTray` selects by the
username in the address and returns nothing when it is absent, rather than
falling back to the first tray present — which would hand back a different
person's stories.

`/stories/highlights/<id>/` is a Highlight. It shares a first path segment
with a story address but is a different thing, and without an explicit rule
it reads as a user named "highlights". See below.

### A story opened from the feed inlines nothing
<!-- Inferred from the measured post behaviour, not yet measured directly for
     stories. Task 8.4 of add-story-download promotes it to CLAUDE.md's
     measured facts once the console confirms it. -->

Clicking a ring in the feed is a client-side navigation: the page was never
server-rendered at `/stories/<user>/`, so there is no inline tray and nothing
is broken. `extractStoryPayload` fetches the address and walks the returned
HTML, the same fallback `extractPostPayload` uses for a post opened from a
feed or profile.

Because of it, an absent inline payload no longer implies a sign-in problem.
The `auth` report now rests on whether a payload was seen in EITHER the
document or the fetched copy — judging it on the document alone blamed the
sign-in every time a story was opened from the feed.

### A story's video renditions carry no dimensions

Captured from a live story page:

```
items[0]  media_type=2  is_dash_eligible=1  has_manifest=true
          original_width=1080  original_height=1920
          video_versions = [ {type:101, url}, {type:102, url}, {type:103, url} ]
```

That is the whole entry — **no `width`, no `height`**, where a post's
`video_versions` carry both. Normalization discarded every one of them as
unsized and the popup reported the story as "Stream only" while the files
were sitting right there. The dimensions come from the item's own
`original_width`/`original_height` instead.

Two consequences:

- All three renditions then tie on area, so `largestRendition` cannot rank
  them. It keeps the earliest of a tie, which takes Instagram's own
  best-first ordering as the ranking. `type` is **not** read: no capture has
  established what its values mean, and guessing an ordering would quietly
  pick the worse file. If a story ever saves at visibly poor quality, that is
  the assumption to re-measure — compare the three URLs by `Content-Length`.
- `test/fixtures/posts.js` must keep omitting those keys. It once invented
  them, which is why the whole suite passed over a feature that did not work.
  A test now asserts the fixture's entries hold `type` and `url` alone.

## Highlights

A highlight is NOT published as the `reels_media` array stories use. It comes
as a Relay connection under **`xdt_api__v1__feed__reels_media__connection`**,
in the same wrapper:

```
xdt_api__v1__feed__reels_media__connection
  ├── page_info   has_next_page, end_cursor "highlight:<id>"
  └── edges[]
        └── node  a tray, same shape as reels_media[]
```

| Field | Where | Used for |
|---|---|---|
| `id` | the node | `highlight:<id>` — the address's id behind a prefix |
| `reel_type` | the node | `"highlight_reel"`; read by nothing, kept for orientation |
| `title` | the node | the highlight's name, shown in the popup |
| `user.username` | the node | the author — **present here**, unlike a story item |
| `items[]` | the node | story items: `code`, `image_versions2`, `video_versions` |

Three things follow, and each saved real work:

- **The node is a tray.** `normalizeTray` takes it unchanged. No new
  normalizer, no change to naming, identity, selection or the grid.
- **The cursor pages over HIGHLIGHTS, not over one highlight's items.** The
  captured page carried all 78 items inline beside `has_next_page: false`, so
  `page_info` is deliberately not read. What is **not** established is whether
  a very large highlight inlines every item; 78 did. If a grid ever comes up
  short, that is the thing to measure.
- **The author is on the node.** A story item's `user` holds only numeric ids;
  a highlight node's carries `username`.

Selection is by the prefixed id and never by position: a page can carry
several highlights, and the first is whoever Instagram listed first.

## Video

`video_versions` holds complete, directly downloadable files. `is_dash_eligible`
and `video_dash_manifest` sit beside it and are **deliberately ignored** — the
design rules out assembling video from segments. A video item with no
`video_versions` is marked unavailable rather than reconstructed.

If a future Instagram drops `video_versions` and leaves only the manifest, the
correct response is for video to report unavailable. Do not add a muxer.

## There is no duration

Instagram publishes no playback duration for video - not on a reel, not on a
carousel slide, not under any key. A scan for anything duration-shaped across
both found nothing.

An earlier version read `video_duration` and showed a time when present. The
field never arrives, and the fixture invented the key to make its tests pass.
Do not add it back without a capture that actually contains it.

## Re-capturing the shape

When something breaks, cold-load a permalink in a fresh tab (new tab, paste the
URL, Enter — do not click through from a feed or profile) and run this in the
DevTools console. It prints key names and value types only, never values.

```js
(() => {
  const MEDIA = /image_versions2|video_versions|carousel_media/;
  const KEY = /^(image_versions2|video_versions|carousel_media)$/;
  const script = [...document.scripts].find((s) => MEDIA.test(s.textContent || ""));
  if (!script) return console.log("no inline script with media keys");
  let root;
  try { root = JSON.parse(script.textContent); }
  catch (e) { return console.log("not parseable as JSON:", e.message); }

  const hits = [];
  (function walk(n, path) {
    if (!n || typeof n !== "object" || path.length > 40) return;
    if (Array.isArray(n)) return n.forEach((v, i) => walk(v, [...path, i]));
    for (const k of Object.keys(n)) {
      if (KEY.test(k)) hits.push([...path, k]);
      walk(n[k], [...path, k]);
    }
  })(root, []);

  const at = (p) => p.reduce((o, k) => o?.[k], root);
  const skel = (v, d = 0) => {
    if (d > 5) return "…";
    if (Array.isArray(v)) return v.length ? [skel(v[0], d + 1), `…${v.length} items`] : [];
    if (v && typeof v === "object")
      return Object.fromEntries(Object.keys(v).map((k) => [k, skel(v[k], d + 1)]));
    return typeof v;
  };

  console.log(`media key paths found: ${hits.length}`);
  hits.slice(0, 6).forEach((p) => console.log("  " + p.join(".")));
  if (!hits.length) return;
  const itemPath = hits[0].slice(0, -1);
  console.log("MEDIA ITEM @ " + itemPath.join("."));
  console.log(JSON.stringify(skel(at(itemPath)), null, 1));
})();
```

Then update the fixtures in `test/fixtures/posts.js` to match and run
`npm test`. The fixtures are structurally faithful to a real capture but carry
invented URLs and usernames; keep it that way.

## Why there is no fallback

The extension does not fall back to scraping rendered `<img>` elements when the
lookup fails. A fallback would quietly return the downscaled copies the tool
exists to avoid, and the failure would go unnoticed until a folder of files
turned out to be 640px. A loud failure is the intended behavior. See
`design.md` — "Fail loudly; no silent degradation".

## The already-downloaded record changed keys

It was keyed on `<shortcode>#<index>`; it is now keyed on an item's
`identity` — a carousel slide's shortcode and position, a single-media post's
bare shortcode, or a story's own code. Marks saved under the old scheme stop
matching, so previously saved items appear unsaved once. The record is a
convenience, not data.

The same applies to anything saved before single-media posts dropped their
`_01`: a reel marked under `<shortcode>_01` is now `<shortcode>`.
