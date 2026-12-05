# Proposal

## Why

Instagram renders photos well below the size it actually stores, so saving an
image from the page yields a downscaled copy. Carousels make it worse: only the
visible slide exists in the DOM, so there is no way to see or save the rest
without swiping through them one at a time.

SnagShot is a personal Chrome extension that opens a post, lists every media
item it contains, and saves the ones you pick at the largest rendition the
Instagram CDN will serve.

## What Changes

- New Chrome extension (Manifest V3), loaded unpacked, for personal use.
- A toolbar popup that reads the active tab's URL, resolves the post behind it,
  and renders a grid of every media item in that post.
- Each grid cell shows a thumbnail, the pixel dimensions of the best available
  rendition, and a selection checkbox. Video items also show duration.
- Selected items download at their maximum available rendition into a
  structured subfolder of the user's Downloads directory.
- Supported surfaces: `/p/<shortcode>/` and `/reel/<shortcode>/` permalinks.
  Photos, videos, and mixed carousels containing both.
- No resolution picker. Maximum is automatic; the displayed dimensions are
  informational, so a slide that Instagram only kept at a smaller size is
  visible as such before downloading.

### Explicitly out of scope

- Saving from the feed, Explore, or profile grids (the popup cannot tell which
  of several visible posts was meant).
- Stories and Highlights.
- Bulk download of an entire profile.
- Reconstructing video from DASH segments. If a progressive MP4 rendition is
  not available for an item, that item is reported as unavailable rather than
  assembled client-side.
- Browsing while logged out.

## Capabilities

### New Capabilities

- `post-media-lookup`: Turning an Instagram post or reel URL into a list of its
  media items, each with its type and its available renditions. Owns URL
  recognition, retrieval of post data using the browsing session, extraction of
  the rendition ladder per item, selection of the maximum rendition, and the
  failure modes when a post cannot be read.
- `media-download`: Presenting resolved media items for selection and saving the
  chosen ones to disk. Owns the selection surface, the filename and folder
  convention, extension-by-media-type, and dispatching downloads.

### Modified Capabilities

None. This is the project's first change; `openspec/specs/` is empty.

## Impact

- Creates the extension source tree: `manifest.json`, the popup document and
  its script, a page-context function injected on demand to perform the post
  lookup, and a background worker whose only job is to make saved filenames
  stick.
- Chrome permissions required: `downloads`, `scripting`, `activeTab`,
  `storage`, and host access to `https://www.instagram.com/*`.
- No build step, no runtime dependencies, no bundler. The extension is loaded
  unpacked and is not intended for the Chrome Web Store.
- No backend, no stored credentials, no telemetry. The extension reads only the
  post the user is currently viewing, using the session already present in the
  browser.
- Depends on undocumented Instagram response shapes, which change without
  notice. The lookup is deliberately isolated so that breakage is confined to
  one place and is cheap to repair.
