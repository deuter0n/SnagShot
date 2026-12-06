# Spec Delta

## MODIFIED Requirements

### Requirement: Supported post URL recognition

The system SHALL recognize Instagram permalink URLs of the form
`/p/<shortcode>/`, `/reel/<shortcode>/` and `/reels/<shortcode>/`, and story
addresses of the form `/stories/<username>/` and
`/stories/<username>/<story_id>/`, as supported, and SHALL classify every
other URL as unsupported. Recognition SHALL tolerate trailing path segments,
query strings, and fragments.

A story address names a user rather than a media item, so what recognition
extracts from it is a username.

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

### Requirement: Lookup does not depend on how the page was reached

The system SHALL resolve a post or a story tray whether its page was loaded
directly or was opened over a feed or profile without the page reloading.
Where the current document holds no usable record, the system SHALL obtain one
from the media's own address.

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

#### Scenario: Neither route yields a record

- **WHEN** the document holds no usable record and the address does not
  provide one either
- **THEN** the system reports that the media could not be read
- **AND** does not report it as empty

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

## ADDED Requirements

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
