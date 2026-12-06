# Design

## Context

See `proposal.md` — Why. Requirements are in `specs/post-media-lookup/spec.md`
and `specs/media-download/spec.md`.

Three things were measured against the live site before this was written, and
they shape everything below:

- A cold-loaded story page inlines its payload under
  `xdt_api__v1__feed__reels_media`, in the same Meta wrapper post pages use.
- A story item carries `code`, `taken_at`, `image_versions2.candidates` and
  `video_versions` — the shapes the normalizer already reads.
- A story item's `user` carries only numeric ids. The **tray** carries the
  username.

## Goals / Non-Goals

**Goals:**

- Reuse the existing lookup and normalizer rather than adding a story path
  beside them.
- Keep the rule that only `lookup.js` and `normalize.js` know Instagram's
  shape.

**Non-Goals:**

- Any new network call. Story pages inline their data, so the permalink fetch
  that exists for modal-opened posts is not needed here.
- Any change to the grid, selection, download dispatch, or background worker.

## Decisions

### An address yields a target, which is not always a shortcode

`recognizePostUrl` currently returns `{ supported, shortcode, kind }`. A story
address names a **user**, not a media item, so there is nothing to put in
`shortcode`.

The result becomes a discriminated shape — `{ kind: "post", shortcode }` or
`{ kind: "story", username }` — and the lookup takes the whole result rather
than a bare identifier. Forcing a username into a field named `shortcode`
would save a few lines and leave every later reader wondering which it held.

*Alternative considered:* a generic `target` string with `kind` to interpret
it. Rejected: it reads the same at the call site and loses the one thing that
makes the difference legible.

### Every item carries its own identity

This is the change that keeps stories from branching through the whole
codebase.

Today, a filename is built from the post's shortcode plus the item's position,
and the already-downloaded record is keyed on `shortcode#index`. Neither fits
a story, which has no parent to be the third of.

So the normalizer gives every item an `identity` string:

```
post item    ABC123xyz__01       the post's shortcode and the item's position
story item   <the story's code>  its own identifier, which it already has
```

Downstream, the filename becomes `ig_<author>_<identity>.<ext>` and the
already-downloaded key becomes the identity. Both lose their branch. A post
item's name is byte-for-byte what it is today, because the identity is built
from exactly the parts the name already used.

*Alternative considered:* branching on `kind` in `naming.js` and `media.js`.
Rejected: two more places that would have to learn about stories, in files
that currently know nothing about Instagram at all.

### The author travels from the tray to the item

A story item cannot name its own author, so `normalize.js` takes the username
from the tray and writes it onto each item's post record. This is a parameter,
not a lookup: the normalizer is handed the author rather than searching for
it, so nothing else needs to know where it came from.

### The tray must match the address

A story page carries trays for several users — the one being viewed and
whoever is next. The lookup selects by the username in the address and refuses
when it is absent, rather than falling back to the first tray present.

This mirrors the rule already in place for posts: a document holding several
candidates is only usable when one is identifiable. The failure mode it
prevents is the same and worse — silently handing back a different person's
stories.

### No new URL form for a single story

`/stories/<user>/<id>/` is recognized, but the id is discarded: both addresses
resolve to the whole tray. The grid already presents many items for selection,
and a page that showed one item when the address named one would make the
popup's behavior depend on how the user arrived, which is the thing the
lookup's route-independence requirement exists to prevent.

## Risks / Trade-offs

- **The already-downloaded record is invalidated once.** Keys move from
  `shortcode#index` to the identity string. Existing marks stop matching, so
  previously saved items appear unsaved one time. The record is a convenience,
  not data, and re-marking costs nothing.
- **Marks accumulate for stories that no longer exist** → Accepted, per the
  proposal. The record is capped and a stale entry is inert.
- **Story payload shape is as undocumented as the post one** → It lives behind
  the same walk, so a break surfaces the same way and `docs/lookup-notes.md`
  is the same repair note. Stories should be added to the fields table there.
- **A story tray can be large** → The grid already scrolls, and selection is
  keyed on index rather than on what is visible, so a range selection spans
  the scroll.

## Open Questions

- Whether `video_duration`, which is present in the story item's key list and
  absent from posts, is ever populated. Nothing depends on it; the field is
  ignored either way, and this is a note for whoever next reads the payload.
