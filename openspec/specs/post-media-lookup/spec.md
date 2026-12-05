# post-media-lookup Specification

## Purpose

Turns an Instagram post or reel URL into the complete list of media items that
post contains, each with its type and the renditions available for it, so that
media can be reviewed and saved without navigating the post by hand.

## Requirements

### Requirement: Supported post URL recognition

The system SHALL recognize Instagram permalink URLs of the form
`/p/<shortcode>/` and `/reel/<shortcode>/` as supported, and SHALL classify
every other URL as unsupported. Recognition SHALL tolerate trailing path
segments, query strings, and fragments.

#### Scenario: Post permalink is recognized

- **WHEN** the active tab is at `https://www.instagram.com/p/ABC123/`
- **THEN** the system identifies the URL as supported and extracts the
  shortcode `ABC123`

#### Scenario: Reel permalink is recognized

- **WHEN** the active tab is at `https://www.instagram.com/reel/XYZ789/`
- **THEN** the system identifies the URL as supported and extracts the
  shortcode `XYZ789`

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

### Requirement: Lookup does not depend on how the page was reached

The system SHALL resolve a post whether its page was loaded directly or was
opened over a feed or profile without the page reloading. Where the current
document holds no usable record of the post, the system SHALL obtain one from
the post's own address.

#### Scenario: A directly loaded permalink

- **WHEN** a post's address is opened directly and looked up
- **THEN** the system resolves the post from the document it already has

#### Scenario: A post opened over a feed or profile

- **WHEN** a post is opened from a feed or profile without the page reloading,
  so the document holds no record of it
- **THEN** the system still resolves the post, obtaining the record from the
  post's own address

#### Scenario: Neither route yields a record

- **WHEN** the document holds no usable record and the post's address does not
  provide one either
- **THEN** the system reports that the post could not be read
- **AND** does not report the post as empty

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
