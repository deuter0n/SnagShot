# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
