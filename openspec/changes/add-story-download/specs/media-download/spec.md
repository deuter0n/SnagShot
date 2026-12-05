# Spec Delta

## MODIFIED Requirements

### Requirement: Post context display

The system SHALL show the author and what is held, by media type. A count of
zero for a media type SHALL be omitted rather than printed. No publication
date or time SHALL be shown: saved files are named from the item's own
identifier, so there is nothing a reader would need to match a file against,
and no clock to disagree about.

#### Scenario: No time is displayed

- **WHEN** a post's context is displayed
- **THEN** it shows no publication date or time

#### Scenario: Contents are named by type

- **WHEN** a post holds four photos and two videos
- **THEN** the context says so by type rather than giving a bare total

#### Scenario: An absent type is not printed

- **WHEN** a post holds only photos
- **THEN** the context names photos alone and does not report zero videos

### Requirement: Deterministic file naming

Saved files SHALL be named from the author and the item's own identifier. A
position SHALL be appended only where the item is one of several within a
parent, so that a position in a name always distinguishes the item from a
sibling. The same item SHALL always produce the same name, so that
re-downloading it is recognizable as a duplicate rather than an unrelated
file. A name SHALL NOT depend on a clock or a timezone.

#### Scenario: Name encodes post and position

- **WHEN** the third item of a post is saved
- **THEN** its filename contains the author, the post's shortcode, and the
  position `3`
- **AND** contains no date or time

#### Scenario: Position sorts in post order

- **WHEN** a post with more than nine items is saved
- **THEN** the filenames sort into the post's display order
- **AND** item 2 sorts before item 10

#### Scenario: The shortcode is carried verbatim

- **WHEN** a post's shortcode begins or ends with an underscore or hyphen
- **THEN** the filename carries it unchanged, so two different posts cannot
  resolve to the same name

#### Scenario: Repeat download yields the same name

- **WHEN** the same item is saved twice
- **THEN** both attempts produce the same filename

#### Scenario: An item with no position is given none

- **WHEN** a story is saved
- **THEN** its filename contains the author and the story's own identifier
- **AND** carries no position suffix, which would be the same value for every
  story and so record nothing

#### Scenario: A post holding one item is given no position

- **WHEN** a reel, or a post holding a single photo, is saved
- **THEN** its filename contains the author and the post's shortcode
- **AND** carries no position suffix, since there is no sibling to tell it
  apart from

#### Scenario: Two stories by one author do not collide

- **WHEN** two different stories by the same author are saved
- **THEN** their filenames differ, each carrying its own identifier

## ADDED Requirements

### Requirement: A story tray is identified as such

Where the items shown are a user's current stories rather than one post's
media, the context SHALL make that clear. A count alone would not distinguish
a seven-slide carousel from seven separate stories.

#### Scenario: Stories are labelled as stories

- **WHEN** a user's current stories are displayed
- **THEN** the context shows that user as the author
- **AND** makes clear the items are stories rather than one post's media

#### Scenario: A post is not labelled as stories

- **WHEN** a post's media is displayed
- **THEN** the context reads as it did before, with no story labelling
