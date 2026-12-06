# CLAUDE.md

A Chrome extension (Manifest V3) that lists every photo and video on an
Instagram post, reel, stories page or highlight, and saves the picked ones at
the largest rendition the CDN serves. Loaded unpacked. No build step, no
dependencies.

Four surfaces, three payloads, one normalized shape:

| Address | Payload | Chosen by |
|---|---|---|
| `/p/…`, `/reel(s)/…` | `xdt_api__v1__media__shortcode__web_info` | the URL's shortcode |
| `/stories/<user>/` | `xdt_api__v1__feed__reels_media` | the username |
| `/stories/highlights/<id>/` | `…__reels_media__connection` | the prefixed id |

Every one of them ends at `normalizeTray` or `normalizePost` and the same
`MediaItem`.

## Commands

```bash
npm test                       # node --test, no dependencies
python3 tools/make-icons.py icons block   # re-cut icons, then rename to icon-<size>.png
openspec validate <change>     # after editing anything under openspec/
```

## The one architectural rule

**Only `src/lookup.js` and `src/normalize.js` may know Instagram's data
shape.** Everything downstream works on the normalized `MediaItem` defined in
`src/media.js`, which is ours. When Instagram changes, exactly one place needs
reading — see `docs/lookup-notes.md`, which carries a console probe for
re-capturing the payload.

Breaking this rule is how a small change becomes a rewrite.

```
popup.js ──► lookup.js ──► normalize.js ──► MediaItem ──► grid / selection /
             (fragile)     (fragile)        (ours)        naming / download
```

## Invariants worth knowing before you change something

- **Fail loudly.** There is deliberately no fallback to scraping rendered
  `<img>` elements. A fallback would quietly save the downscaled copies this
  tool exists to avoid, and nobody would notice. An error beats a plausible
  wrong answer.
- **Never guess which one.** A document can hold many posts, many story
  trays, many highlights. Accept a post only if its `code` matches the URL
  token or it is the only one present; accept a tray only if it matches the
  address's username or highlight id. Taking the first one found hands back
  a stranger's photos.
- **A poster must have the same aspect as what will be downloaded.** Checked
  by test. See "square crops" below.
- **Register filenames before starting a download**, never after. Chrome asks
  the background worker the instant a transfer begins.
- **Dispatch downloads in one synchronous burst.** The popup can close at any
  moment, and anything after an `await` would never run.
- **Every item carries an `identity`** — a carousel slide's shortcode and
  position, a single-media post's bare shortcode, a story's or highlight
  item's own code.
  Filenames and the already-downloaded record are both built from it, which is
  why neither has to know which kind it is holding. Do not reintroduce a
  branch on kind in `naming.js` or `media.js`.
- **A position suffix means "one of several".** A reel, a lone photo, a
  story and a highlight item get none. `_01` on something that can never have an `_02` is a
  promise the name does not keep.
- **A tray's author comes from the tray, never from the item.** A story
  item's `user` holds only numeric ids. The tray — or, for a highlight, the
  connection's node — carries the `username`.
- **Every surface falls back to fetching its own address.** The document a
  tab is showing may never have been rendered at that address; posts, stories
  and highlights each refetch and re-walk rather than give up. Because of it,
  an absent inline payload never by itself means a sign-in problem.
- **The popup's states are guidance, not diagnostics.** No file paths, no
  internal terms, no account of how Instagram serves its data, and nothing
  the reader cannot act on — an earlier state asked for an update that has no
  button. Diagnosis goes to the console, which logs the failure reason.
  `test/states.test.js` pins the rules rather than the words, so rewording is
  free.

## Facts measured against the live site

These cost real time to discover. Do not re-derive them from first
principles — and do not assume the opposite without re-measuring.

- **`downloads.download({filename})` is only a suggestion.** Instagram's CDN
  sends `Content-Disposition`, which outranks it, so files land named after
  the CDN object. `downloads.onDeterminingFilename` in `background.js` is the
  only hook that wins. That worker exists for this one reason.
- **A post opened from a feed or profile inlines no post data at all** — not
  degraded data, none. The lookup falls back to fetching the permalink's HTML
  and runs the same walk over it. `fetch()` does get the server-rendered
  payload, despite not sending `Sec-Fetch-Mode: navigate`.
- **Instagram publishes no video duration.** Not on reels, not on carousel
  slides, not under any key. Do not add a duration field.
- **The 1080px ceiling is gone.** Candidates of 3024x4032 have been observed —
  original camera files. Thumbnails matter more because of it.
- **Candidate ladders mix square crops** (`150x150`, `240x240`) in with
  aspect-correct renditions. "Smallest by area" lands on a crop and renders a
  portrait photo as a landscape thumbnail.
- **The URL's shortcode is not always the media's `code`.** Tokens of 39
  characters have been seen where `code` is ~11.
- **Story pages inline their own payload**, under
  `xdt_api__v1__feed__reels_media`, in the same wrapper posts use — so a
  cold-loaded story needs no second parser and no fetch. A page carries trays
  for several users, so the tray is chosen by the username in the address,
  never the first one found.
- **A story opened from the feed inlines no tray.** Measured: a page
  soft-navigated to `/stories/<user>/` carries no script holding
  `xdt_api__v1__feed__reels_media` — zero, not a degraded one. The lookup
  fetches the address and re-walks it, as a post does. Because an absent
  tray is the normal case here, `auth` rests on whether either route saw a
  payload, never on the document alone.
- **`/stories/highlights/<id>/` is a Highlight**, not a user named
  "highlights". It is published as a Relay connection under
  `xdt_api__v1__feed__reels_media__connection`, not as `reels_media`, and its
  node is a story tray in a different wrapper. Its `page_info` pages over
  highlights, not over one highlight's items, so it is not read.
- **A story's video renditions carry only `type` and `url`** — no width, no
  height, unlike a post's. Their size is the item's own
  `original_width`/`original_height`. Discarding them as unsized is what made
  stories report "Stream only".

## Testing

- `node --test`, no dependencies, no config.
- **Fixtures must mirror real key names.** Values may be invented; keys may
  not. `test/fixtures/posts.js` says so in its header and it has been
  violated **twice**, each time hiding a real bug behind a green suite: an
  invented `video_duration` key, and invented `width`/`height` on a story's
  video renditions. When a feature passes its tests but not the browser,
  suspect the fixture first.
- **`src/grid.js` and `src/states.js` need `test/helpers/dom-stub.js`.**
  Without it they have zero coverage, and a function once went missing while
  the whole suite stayed green and the popup rendered nothing.
- Anything touching the browser or the live site is verified by hand; see the
  change's `tasks.md`.

## Planning

This project uses OpenSpec. Specs live in `openspec/specs/`, work in progress
in `openspec/changes/`. Keep specs in step with behaviour: if a decision makes
a requirement untrue, amend the requirement in the same pass rather than
leaving the two to disagree.
