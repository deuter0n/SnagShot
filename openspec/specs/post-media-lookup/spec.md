# post-media-lookup Specification

## Purpose

Turns an Instagram address — a post or reel permalink, a user's stories page,
or a highlight — into the complete list of media items it holds, each with its
type and the renditions available for it, so that media can be reviewed and
saved without navigating the page by hand.

## Requirements

### Requirement: Supported post URL recognition

The system SHALL recognize post permalinks, story addresses and highlight
addresses as supported, and SHALL classify every other URL as unsupported.
Each supported address SHALL be marked with its kind and carry only the
identifier that kind uses: a shortcode, a username, or a highlight's own
identifier.

#### Scenario: Highlight address is recognized

- **WHEN** the active tab is at
  `https://www.instagram.com/stories/highlights/17900848927100074/`
- **THEN** the system identifies the address as supported and extracts the
  highlight identifier `17900848927100074`
- **AND** does not report it as a user named "highlights"

#### Scenario: A highlight is not mistaken for a story

- **WHEN** a highlight address and a story address are both recognized
- **THEN** each is marked with its own kind, and neither carries the other's
  identifier

#### Scenario: A highlight address with no identifier is unsupported

- **WHEN** the active tab is at `https://www.instagram.com/stories/highlights/`
- **THEN** the system reports the page as unsupported

#### Scenario: Post permalink is recognized

- **WHEN** the active tab is at `https://www.instagram.com/p/ABC123/`
- **THEN** the system identifies the URL as supported and extracts the
  shortcode `ABC123`

#### Scenario: Reel permalink is recognized

- **WHEN** the active tab is at `https://www.instagram.com/reel/XYZ789/` or at
  the same address spelled `/reels/`
- **THEN** the system identifies the URL as supported and extracts the
  shortcode `XYZ789`

#### Scenario: Story address is recognized

- **WHEN** the active tab is at `https://www.instagram.com/stories/someuser/`
- **THEN** the system identifies the address as supported and extracts the
  username `someuser`

#### Scenario: Story address naming one story is recognized

- **WHEN** the active tab is at
  `https://www.instagram.com/stories/someuser/123456789/`
- **THEN** the system identifies the address as supported and extracts the
  same username as the bare story address

#### Scenario: Query strings and fragments are tolerated

- **WHEN** the active tab is at a post permalink carrying tracking query
  parameters or a fragment
- **THEN** the system still identifies it as supported and extracts the same
  shortcode as the bare permalink

#### Scenario: Non-permalink Instagram pages are unsupported

- **WHEN** the active tab is at the Instagram feed, a profile page, or Explore
- **THEN** the system reports the page as unsupported and does not attempt a
  lookup

#### Scenario: Non-Instagram pages are unsupported

- **WHEN** the active tab is at any host other than Instagram
- **THEN** the system reports the page as unsupported and does not attempt a
  lookup

### Requirement: Complete media item enumeration

For a supported post URL, the system SHALL return every media item belonging to
that post as an ordered list matching the post's own display order. Enumeration
SHALL NOT depend on which carousel slide is currently visible and SHALL NOT
require the user to advance the carousel.

For a story address, the system SHALL return every story that user currently
has published, in the order the tray presents them, without requiring the
user to advance through them.

#### Scenario: Single-media post

- **WHEN** a post containing one photo is looked up
- **THEN** the system returns exactly one media item

#### Scenario: Carousel returns all slides

- **WHEN** a post containing seven carousel slides is looked up
- **THEN** the system returns seven media items in the post's display order

#### Scenario: Slides not yet rendered are still returned

- **WHEN** a carousel is looked up while only its first slide has been displayed
- **THEN** the system returns every slide, including those never rendered on
  screen

#### Scenario: A story tray returns every current story

- **WHEN** a story address is looked up for a user with five current stories
- **THEN** the system returns five media items

#### Scenario: Stories not yet advanced to are still returned

- **WHEN** a story address is looked up while only the first story has played
- **THEN** the system returns every story in the tray, including those never
  shown

### Requirement: Lookup does not depend on how the page was reached

The system SHALL resolve a post, a story tray or a highlight whether its page
was loaded directly or was opened over another page without the page
reloading. Where the current document holds no usable record, the system SHALL
obtain one from the media's own address.

#### Scenario: A directly loaded permalink

- **WHEN** a post's address is opened directly and looked up
- **THEN** the system resolves the post from the document it already has

#### Scenario: A post opened over a feed or profile

- **WHEN** a post is opened from a feed or profile without the page reloading,
  so the document holds no record of it
- **THEN** the system still resolves the post, obtaining the record from the
  post's own address

#### Scenario: A story opened from the feed

- **WHEN** a story is opened by clicking a ring in the feed, so the page was
  never rendered at the story address and holds no tray
- **THEN** the system still resolves the tray, obtaining it from the story
  address

#### Scenario: An absent inline tray is not reported as a sign-in problem

- **WHEN** a story page holds no inline tray because it was reached from the
  feed, and the address does provide one
- **THEN** the system does not report a sign-in failure

#### Scenario: A highlight opened from a profile

- **WHEN** a highlight is opened by clicking its cover on a profile, so the
  page holds no highlight payload
- **THEN** the system still resolves it, obtaining the record from the
  highlight's own address

#### Scenario: Neither route yields a record

- **WHEN** the document holds no usable record and the address does not
  provide one either
- **THEN** the system reports that the media could not be read
- **AND** does not report it as empty

### Requirement: Only an unambiguous post is accepted

Where a document holds several posts, the system SHALL use one only when it is
identifiable: either its shortcode matches the address, or it is the only post
the page holds. The system SHALL NOT fall back to an arbitrary post.

#### Scenario: The matching post is used

- **WHEN** a document holds several posts and one matches the address
- **THEN** that post is used

#### Scenario: A page holding one post

- **WHEN** a document holds exactly one post and its shortcode does not equal
  the address's token
- **THEN** that post is used, being the only one the page describes

#### Scenario: Several posts and no match

- **WHEN** a document holds several posts and none matches the address
- **THEN** the system does not use any of them
- **AND** reports that the post could not be read rather than returning
  another post's media

### Requirement: Rendition ladder per media item

Each returned media item SHALL carry the renditions available for it, each with
its pixel width and height, and SHALL identify which rendition is the largest.
Reported dimensions SHALL be the true dimensions of that rendition.

#### Scenario: Largest rendition is identified

- **WHEN** a media item has renditions at several sizes
- **THEN** the system marks the one with the greatest pixel area as the maximum
  and reports its width and height

#### Scenario: Smaller-than-usual item reports its real size

- **WHEN** a carousel slide's largest available rendition is smaller than that
  of its sibling slides
- **THEN** the system reports that slide's actual smaller dimensions rather
  than the post's typical or nominal size

### Requirement: Media type classification

Each returned media item SHALL be classified as either a photo or a video.
Video items SHALL carry a poster image suitable for display as a thumbnail.

No playback duration is carried. Instagram publishes none: a scan of a reel and
of a carousel containing video found no duration under any key. A requirement
to carry one would describe a field that never arrives.

#### Scenario: Video item carries a poster

- **WHEN** a media item is a video
- **THEN** the system classifies it as video and supplies a poster image
  reference

#### Scenario: Mixed carousel classifies each item independently

- **WHEN** a carousel contains both photo and video slides
- **THEN** the system classifies each slide according to its own type rather
  than applying one type to the whole post

### Requirement: Video renditions restricted to directly downloadable files

The system SHALL expose a video rendition only when that rendition is a
complete, self-contained file retrievable in a single request. When a video
item offers only segmented or adaptive-streaming sources, the system SHALL mark
the item unavailable and state that reason. The system SHALL NOT assemble video
from segments.

#### Scenario: Self-contained video rendition is exposed

- **WHEN** a video item offers a complete single-file rendition
- **THEN** the system exposes that rendition and identifies the largest
  available

#### Scenario: Segmented-only video is marked unavailable

- **WHEN** a video item offers only an adaptive-streaming manifest
- **THEN** the system marks the item unavailable with a reason indicating no
  downloadable rendition exists
- **AND** does not fetch, assemble, or transcode any segments

### Requirement: Lookup uses the existing browsing session

The system SHALL perform lookups using the Instagram session already present in
the browser. The system SHALL NOT prompt for credentials, SHALL NOT store
credentials or session tokens, and SHALL NOT transmit post data to any
destination other than Instagram and the user's own machine.

#### Scenario: Signed-in user looks up a post

- **WHEN** a signed-in user looks up a supported post
- **THEN** the lookup succeeds using the existing session without any additional
  sign-in step

#### Scenario: Signed-out user looks up a post

- **WHEN** a signed-out user looks up a supported post and Instagram withholds
  the data
- **THEN** the system reports an authentication failure
- **AND** does not prompt for credentials

### Requirement: Distinguishable lookup failures

When a lookup does not produce media items, the system SHALL report a reason
that distinguishes between an authentication failure, a transport failure, and
a response the system could not interpret. The system SHALL NOT present a
failed lookup as a post containing no media.

#### Scenario: Unreadable response is reported as such

- **WHEN** Instagram returns data in a shape the system cannot interpret
- **THEN** the system reports that the post data could not be read
- **AND** does not report the post as empty

#### Scenario: Transport failure is reported as retryable

- **WHEN** the lookup request fails because of a network or server error
- **THEN** the system reports a retryable failure distinct from an unreadable
  response
### Requirement: A rendition without dimensions is sized from its item

Where a source publishes a rendition without its pixel dimensions, the system
SHALL take them from the item's own published dimensions rather than
discarding the rendition. A rendition that exists and can be fetched SHALL NOT
be reported as unavailable merely because it did not describe itself.

Where several renditions of one item cannot be ranked by size, the system
SHALL keep the source's own ordering rather than inferring a ranking from any
other field.

#### Scenario: A story's video is downloadable

- **WHEN** a story whose video renditions carry no dimensions is looked up
- **THEN** each rendition is returned, sized from the item's own dimensions
- **AND** the item is offered for download rather than reported as
  stream-only

#### Scenario: An unsized video is shown at its true shape

- **WHEN** a 9:16 story video with no rendition dimensions is displayed
- **THEN** it is drawn at its true aspect rather than squared

#### Scenario: Renditions that tie are left in the source's order

- **WHEN** every rendition of an item reports the same dimensions
- **THEN** the first the source listed is the one downloaded

### Requirement: The story tray named by the address is the one used

A story page may carry trays for several users. The system SHALL use the tray
belonging to the username in the address, and SHALL NOT fall back to another
user's tray when that one is absent.

#### Scenario: The named user's tray is chosen

- **WHEN** a story page carries trays for two users and the address names one
  of them
- **THEN** the system returns that user's stories

#### Scenario: The named user has no tray on the page

- **WHEN** a story page carries no tray for the user the address names
- **THEN** the system reports that the stories could not be read
- **AND** does not return another user's stories

### Requirement: An item's author may come from its container

Where a media item does not carry its author's username, the system SHALL
take the author from the container the item belongs to. Story items carry only
numeric user identifiers; the tray carries the username.

#### Scenario: A story's author is taken from its tray

- **WHEN** a story item is resolved
- **THEN** its author is the username on the tray it belongs to
- **AND** not a numeric identifier

#### Scenario: A post's author is unaffected

- **WHEN** a post item is resolved
- **THEN** its author still comes from the post, as before
### Requirement: The highlight named by the address is the one used

A document may carry more than one highlight. The system SHALL use the one
whose identifier matches the address, and SHALL report the lookup as having
found nothing when it is absent, rather than falling back to another.

#### Scenario: The matching highlight is chosen

- **WHEN** a document carries highlights other than the one addressed, as well
  as the one addressed
- **THEN** the system returns the addressed highlight

#### Scenario: An absent highlight is not substituted

- **WHEN** a document carries highlights but none matching the address
- **THEN** the system returns nothing rather than another collection

#### Scenario: The address identifier is matched against the published form

- **WHEN** a highlight is published under an identifier that prefixes the one
  in the address
- **THEN** the system still matches the two

### Requirement: A highlight's contents are returned whole

The system SHALL return every item in the addressed highlight.

A highlight is published inside a paged collection of highlights. That paging
describes how many collections the page carries and SHALL NOT be read as
describing one highlight's contents, which arrive whole.

#### Scenario: Every item is returned

- **WHEN** a highlight holding seventy-eight items is looked up
- **THEN** the system returns seventy-eight media items

#### Scenario: Paging over collections does not truncate one

- **WHEN** the addressed highlight is present on a page that reports further
  collections beyond it
- **THEN** the system returns that highlight's items in full
