# SnagShot

A Chrome extension that lists every photo and video on an Instagram post,
reel, stories page or highlight, and saves the ones you pick at the largest
rendition Instagram's CDN will serve.

Loaded unpacked. No build step, no dependencies — the files on disk are the
extension.

<!-- Captured at a device pixel ratio of 1.5, so the file is 600px wide for a
     400px popup. Shown at 400 so it appears life-size, while the extra pixels
     keep it sharp on high-density displays. -->
<img src="docs/screenshot.png" width="400"
     alt="The SnagShot popup open over an Instagram carousel: a four-column grid of thumbnails at their true aspect ratios, each with a dark strip beneath showing its pixel dimensions and file format, two items selected, and a Download button in the footer.">

## What it does

Open a post, a reel, someone's stories or one of their highlights, click the
toolbar icon, and the popup shows every media item there — including carousel
slides you haven't swiped to and stories you haven't advanced to. Tick the
ones you want and they download at maximum available resolution.

## What it does not do

- **It cannot retrieve more than Instagram stores.** Instagram re-encodes on
  upload, and the largest stored rendition is the ceiling. In practice that
  has ranged from 1080px on the long edge up to the full original camera file,
  depending on the post. The popup prints each item's real dimensions, so you
  know what you are getting before you click.
- Saving straight from a feed, Explore, or a profile grid. With a dozen posts
  on screen the popup cannot tell which one you meant, so open the post first.
  Once it is open it works either way, whether you clicked through to it or
  loaded its address directly — the same goes for a story opened from the
  feed and a highlight opened from a profile.
- Bulk download of an entire profile, or of every highlight at once. Each
  highlight has its own address; open the one you want.
- Video that Instagram only offers as an adaptive stream. Such items are
  marked unavailable rather than reassembled from segments.

## Install

1. Clone or download this directory.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select this directory.
5. The SnagShot icon appears in the toolbar. Pin it if you want it visible.

After editing any file, return to `chrome://extensions` and click the reload
icon on the SnagShot card.

## Use

1. Open an Instagram post, reel, someone's stories, or one of their
   highlights. Clicking through from a feed or profile works as well as
   opening the address directly.
2. Click the SnagShot icon.
3. Tick the items you want. The two buttons at the bottom left select all and
   none; **shift-click** picks a run of items in one go.
4. Click **Download**.

Files land flat in your Downloads folder under `SnagShot/`, named:

```
ig_someuser_A1b2C3d4E5f.jpg        a photo, a reel - anything posted alone
ig_someuser_A1b2C3d4E5f_03.jpg     the third slide of a carousel
ig_someuser_DQw4W9gXcQs.mp4        a story, named from its own code
```

The shortcode is the post's own identifier, so a file on disk points straight
back at `instagram.com/p/A1b2C3d4E5f/`. A position is appended only where
there is something to order: a carousel's slides, zero-padded so they sort in
post order. A reel, a lone photo and a story each carry none, because none of
them is the third of anything. No date appears in the name: the shortcode
identifies the post exactly, and a timestamp would only raise the question of
which timezone it was in. The trade-off is that names do not sort by date.

Items you have already saved are marked with a tick and skipped by **All**, so
coming back to a post later will not download the same files twice. Click a
marked item to clear its mark if you want it again. That record is kept between
sessions, and is keyed on the item itself rather than on its filename, so it
survives any change to how files are named.

## Permissions

| Permission | Why |
|---|---|
| `downloads` | Save the selected files |
| `scripting` | Inject the one-shot lookup into the active tab |
| `activeTab` | Read the active tab's URL to find the post |
| `storage` | Hold intended filenames between dispatch and download |
| `host_permissions` on instagram.com | Allow the above on Instagram only |

No backend, no telemetry, no data leaves your machine except the request to
Instagram that the page itself would make.

## When it breaks

It will. Instagram's internal data shapes are undocumented and change without
notice.

By design, all of that fragility lives in **two files** — `src/lookup.js` and
`src/normalize.js`. Nothing else knows a single Instagram key name. If the
popup reports that something went wrong, see `docs/lookup-notes.md`: it names
what to edit, carries a console probe for re-capturing each payload, and
records what has already been measured so it need not be worked out twice.

The extension deliberately has no fallback to scraping rendered images. A
fallback would quietly hand you the downscaled copies this tool exists to
avoid, and you wouldn't notice until a folder of files turned out to be 640px.
A loud failure is the intended behavior.

## Development

```bash
npm test          # node --test
```

Tests use Node's built-in runner. No dependencies, no config. They cover the
pure logic — URL recognition, response normalization, rendition selection,
filename construction — against saved fixtures.

Anything touching the browser or the live site is verified by hand. Each
change's `tasks.md` under `openspec/changes/` lists the checks it calls for,
and `openspec/changes/archive/` keeps those of finished work.

## Layout

```
manifest.json        extension manifest (MV3)
popup.html/.css/.js  the selection surface
background.js        makes saved filenames stick (see docs/)
src/                 modules (see src/ for the split)
icons/               toolbar icons, 16/32/48/128
tools/make-icons.py  regenerates them; no dependencies
test/                node --test suites
docs/                lookup repair notes
openspec/            specs, and the proposals and tasks of each change
```

To re-cut the icons after editing a shape function:

```bash
python3 tools/make-icons.py icons night-wy
```

then rename the four `night-wy-*.png` to `icon-*.png`.

## License

[GNU General Public License v3.0 or later](LICENSE).

You may use, modify and distribute this software, commercially included.
Anything you distribute that is derived from it must carry the same licence
and make its source available.
