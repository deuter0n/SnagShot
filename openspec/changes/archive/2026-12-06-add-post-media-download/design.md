# Design

## Context

See `proposal.md` — Why. Requirements are in `specs/post-media-lookup/spec.md`
and `specs/media-download/spec.md`.

Three properties of the environment shape every decision below:

- **Instagram is a client-routed single-page app.** Anything injected into its
  DOM must survive re-renders and client-side navigation forever.
- **Instagram's data shapes are undocumented and change without notice.** The
  parts of this extension that touch them are the parts that will break, and
  they will break repeatedly.
- **This is a single-user tool loaded unpacked.** There is no store review, no
  install base, and no compatibility obligation. Breakage costs one person a
  few minutes. That makes "cheap to diagnose and repair" worth more than
  "resilient," which inverts several choices that would go the other way for a
  published extension.

## Goals / Non-Goals

**Goals:**

- Confine everything version-sensitive to a single, small, replaceable unit.
- Fail in a way that is immediately obvious and names the cause.
- No build step, no bundler, no runtime dependencies.

**Non-Goals:**

- Resilience through redundancy. Fallback paths are explicitly rejected below.
- Any persistent presence on Instagram pages.
- Minimizing requests. One extra request per deliberate user action is
  acceptable.

## Decisions

### Popup surface, not an injected overlay

The selection grid lives in the extension's own popup document.

An in-page overlay would be more contextual, but it buys a permanent fight with
a single-page app: re-injecting buttons after every client-side navigation,
guarding against duplicate injection on re-render, and defending the grid's
styling against the host page. All of that is maintenance on a tool whose entire
value is a few seconds saved per post.

The popup's own document has none of those problems. Its cost is that it only
knows about the active tab's URL, which is exactly why feed and profile-grid
saving are out of scope: with a dozen posts on screen, the popup cannot tell
which one was meant. That limit is accepted rather than worked around.

*Alternative considered:* overlay with a per-post button. Rejected — the
recurring maintenance exceeds the time the tool saves.

### Lookup on demand, not by intercepting Instagram's traffic

When the popup opens, it asks Instagram for the post's data. It does not observe
the requests the page makes.

Interception is the usual approach and it is wrong here. It requires patching
`fetch` and `XMLHttpRequest` in the page's main world, caching responses keyed by
media id, and reconciling the race between the user opening the popup and the
data arriving. Worse, it has a hole precisely where this tool is used most: a
post opened directly by permalink has its media data delivered in the initial
page payload, not through a request that can be intercepted.

The usual argument for interception — avoiding extra requests that look like
scraping — does not apply at one request per post the user deliberately opened.
That is indistinguishable from ordinary browsing, and far below any threshold
where throttling becomes a concern. It would apply to bulk download of a whole
profile, which is why bulk is out of scope.

*Alternative considered:* main-world interception with a DOM fallback. Rejected
on complexity and on the permalink hole.

### The lookup executes in the page, not from an extension context

The popup injects a one-shot function into the active tab to perform the lookup
and return its result. Nothing persistent is installed.

Running in the page means the request is same-origin: the session cookie is
attached by the browser, with no need to replicate Instagram's expectations
about origin, credentials mode, or request headers from the outside. Issuing
the same request from an extension background context would mean reconstructing
all of that by trial and error, and re-deriving it each time Instagram adjusts
something.

### Download URLs go straight to the browser's download manager

Resolved media URLs are handed to the browser's download API as URLs. The
extension never fetches the bytes itself.

The browser performs the fetch with its own cookie jar, which sidesteps
cross-origin restrictions entirely. The alternative — fetching to a blob and
handing over an object URL — would route every byte through the extension and
keep the popup alive for the whole transfer, which is tolerable for a photo and
not for a long video.

The filename passed to that API is only a **suggestion**, however. See below.

### A background worker, for one reason

The extension has a background service worker. It holds no state the popup
needs, serves no request, and exists solely to listen on
`downloads.onDeterminingFilename`.

This reverses an earlier decision. The popup can read the active tab, inject
the lookup and start downloads entirely on its own, so no worker was needed and
none was created. That held until the extension was run against the live site:
files arrived named after the CDN object (`941508645_18647…_n.jpg`) rather than
the name the extension had passed. Logging confirmed the extension was handing
Chrome the correct name and Chrome was discarding it.

The cause is that `downloads.download({filename})` supplies a *suggested* name,
and a server's `Content-Disposition` header outranks it during Chrome's
filename-determination phase. Instagram's CDN sends one.
`onDeterminingFilename` is the only hook whose `suggest()` wins, and it must be
registered in a background context.

The popup therefore registers the intended names in `storage.session` via the
worker *before* starting any download — Chrome asks what to call a file the
instant the transfer begins, so a name registered late is a name that arrives
after the decision. Session storage rather than a variable, because the worker
may be evicted between the two moments.

*Alternative considered:* fetching each file into a blob and downloading from
an object URL, which has no header to lose to. Rejected: it routes every byte
through the extension and ties the transfer's lifetime to the popup's.

### Reaching a post opened as a modal

Opening a post from a feed or profile changes the address bar to a permalink
but never reloads the document, and that document carries no post data: a scan
of it finds zero post nodes. Reading the document alone therefore works for a
cold-loaded permalink and fails for a click-through, which is the more common
way to arrive.

When the document yields nothing usable, the lookup fetches the permalink's own
HTML and runs **the same walk** over the result. Reusing the parser rather than
adding a second one keeps the rule that exactly one place in the codebase knows
Instagram's shape, and it needs no endpoint, headers or GraphQL document id -
only a URL the extension already has.

This was expected to fail. A `fetch()` cannot send `Sec-Fetch-Mode: navigate`,
and the assumption was that Instagram server-renders the payload only for real
navigations. Tested against the live site, it returns the full payload anyway.

*Alternative considered:* opening the permalink in a background tab, extracting
there and closing it. Rejected: it works, but spawning tabs to scrape a page is
more machinery and more surface than this tool should carry.

### Choosing which post the document means

A document can hold many post nodes - a feed or profile grid holds one per
visible post - and carousel slides match the same shape as posts. The lookup
accepts a node only when it is unambiguous: one whose `code` equals the URL's
token, or the single post on a page that holds exactly one. Where a page holds
several and none match, it refuses rather than picking the first.

The alternative is silently handing back a different person's photos, which is
worse than failing. Note that the URL token and the media's `code` are not
always the same string, which is why "the only post on the page" is a case in
its own right rather than a fallback.

### Fail loudly; no silent degradation

If the lookup cannot be interpreted, the extension reports that and stops. It
does not fall back to scraping rendered image elements.

This is the decision most likely to look wrong. The reasoning: a DOM fallback
would quietly return whatever the page happens to be displaying, which is the
downscaled copy this tool exists to avoid. A silent fallback therefore produces
a tool that appears to work while saving exactly the wrong thing — and the user
would not notice until a folder of files turned out to be 640px. For a
single-user tool, an error message that says "the lookup broke, go fix it" is
strictly more useful than a plausible wrong answer.

Specs require failures to be distinguishable by cause (authentication,
transport, uninterpretable response) so that a break points at its own repair.

### Maximum rendition is automatic; dimensions are shown

No rendition picker. Nobody wants the 750px version when a 1080px version
exists, and a picker adds a decision to every save.

Dimensions are displayed per item instead, because the ceiling is not
negotiable and should be visible: Instagram re-encodes on upload, so the largest
stored rendition is the real limit and the original file is not retrievable.
Showing actual dimensions also exposes the genuine case where one carousel slide
was kept at a smaller size than its siblings.

### Video is supported only where a self-contained rendition exists

Video items are saved only when Instagram offers a complete single-file
rendition. Where only adaptive-streaming sources exist, the item is marked
unavailable.

This keeps video on the identical code path as photos: pick the largest
rendition, hand the URL to the download manager. The alternative — fetching
segments and muxing them client-side — means shipping a media toolchain inside
a download button, which is disproportionate by an order of magnitude.

**This rests on an assumption that has not been verified against the live
site:** that Instagram still exposes a progressive single-file rendition
alongside the adaptive manifest it uses for playback. If that proves false, the
resolution is already decided — video items simply report as unavailable under
the existing spec, and no muxing work is undertaken. The specs are written so
this outcome needs no revision.

### Version-sensitive logic is isolated

All knowledge of Instagram's response shape lives in the injected lookup
function and nowhere else. Everything downstream — the grid, selection, naming,
dispatch — operates on a normalized list of media items that the extension
defines and controls.

This is the main structural concession to the certainty of breakage: when
Instagram changes something, exactly one function needs reading, and the rest of
the extension is known not to be at fault.

### No build step

Plain files, loaded unpacked. A build step would add a step between editing and
testing, which is the wrong trade for a tool whose repair loop is the thing to
optimize.

## Risks / Trade-offs

- **Instagram changes its response shape** → Isolated to one function; failures
  are reported by cause rather than as an empty post, so a break is immediately
  legible as a break.
- **Progressive video renditions disappear** → Video degrades to "unavailable"
  per spec. No muxer, by prior decision. Photos are unaffected.
- **"Full resolution" sets an expectation the platform cannot meet** → The tool
  reports actual dimensions per item rather than implying the original upload is
  being retrieved.
- **No DOM fallback means total failure instead of partial function** →
  Accepted deliberately. Partial function here means silently saving downscaled
  files, which is worse than a visible failure.
- **Large video downloads have no progress indicator in the popup** → The
  browser's own download UI serves as progress; downloads are required to
  survive popup dismissal.
- **Repeated downloads of the same item** → Deterministic naming makes a
  duplicate recognizable by name; the browser's own collision handling covers
  the rest.
- **Unusual request patterns could draw account-level attention** → One request
  per deliberate user action, matching normal browsing. The scope exclusion on
  bulk download is what keeps this true.

## Open Questions

These can be answered during implementation without changing the specs, the
approach, or the task breakdown:

- The exact post-data endpoint and whether it currently requires an application
  identifier header alongside session cookies. Affects the body of the lookup
  function only.
- Whether the maximum stored rendition is still 1080px on the long edge for all
  aspect ratios. Affects nothing structurally; the extension reports whatever
  dimensions it finds.
- The name of the extension's download subfolder.
