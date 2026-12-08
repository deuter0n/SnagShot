# media-download Specification

## Purpose

Presents the media items resolved from a post, a user's stories or a highlight
so the user can review them all at once, choose which to keep, and save the
chosen ones at their largest available rendition under predictable names.

## Requirements

### Requirement: Media grid presentation

The system SHALL present every resolved media item as its own cell, showing a
thumbnail and the pixel dimensions of its largest available rendition. Cells
SHALL appear in the post's display order; the position is conveyed by that
order and by each cell's accessible label rather than printed on the cell.
Video cells SHALL be visually distinguishable from photo cells. They SHALL NOT
claim a playback duration, which Instagram does not publish.

#### Scenario: Every carousel slide gets a cell

- **WHEN** a post with seven media items is resolved
- **THEN** the grid shows seven cells in the post's display order

#### Scenario: Dimensions are visible before downloading

- **WHEN** the grid is displayed
- **THEN** each cell shows the pixel dimensions that item would be saved at,
  without the user having to download it first

#### Scenario: Video cells are distinguishable

- **WHEN** a resolved item is a video
- **THEN** its cell carries a marker identifying it as a video file
- **AND** that marker is not a playback control, which would invite a click
  that selects rather than plays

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

### Requirement: Progress is shown only when the wait is noticeable

Where resolving a post takes long enough to notice, the system SHALL show that
it is working. Where it does not, the system SHALL go straight to the grid: an
indicator that appears and disappears within a moment reads as a fault rather
than as progress.

#### Scenario: A slow lookup

- **WHEN** resolving a post takes longer than a brief moment
- **THEN** the system shows that it is working until the grid is ready

#### Scenario: An immediate lookup

- **WHEN** a post resolves immediately
- **THEN** no progress indicator is shown at any point

#### Scenario: Reduced motion

- **WHEN** the viewer has asked for reduced motion
- **THEN** the progress indicator does not animate
- **AND** is still visible as an indication that work is in progress

### Requirement: Item selection

The system SHALL allow each available item to be selected and deselected
independently, SHALL offer select-all and clear-all actions, and SHALL show how
many items are currently selected. The download action SHALL be unavailable
while no item is selected.

#### Scenario: Individual selection

- **WHEN** the user selects two of seven items
- **THEN** the system reports two items selected and offers to download exactly
  those two

#### Scenario: Select all and clear all

- **WHEN** the user invokes select-all and then clear-all
- **THEN** every available item becomes selected, and then none remain selected

#### Scenario: Nothing selected

- **WHEN** no item is selected
- **THEN** the download action is unavailable

### Requirement: Selecting a range

The system SHALL allow a span of items to be selected or cleared in one
action, measured from the most recent single selection. The span SHALL take
the state the acted-on item is moving to, so the same gesture both fills and
clears. Items that cannot be selected SHALL be passed over rather than ending
the span.

#### Scenario: Filling a span

- **WHEN** the user selects one item and then extends the selection to a later
  item
- **THEN** every selectable item between them, inclusive, becomes selected

#### Scenario: The direction does not matter

- **WHEN** the user extends to an item earlier than the one they selected
- **THEN** the same span is covered as extending the other way

#### Scenario: Clearing a span

- **WHEN** the user extends from an already-selected item
- **THEN** every selectable item across the span is deselected

#### Scenario: Items that cannot be selected are passed over

- **WHEN** a span includes an unavailable or already-downloaded item
- **THEN** that item is left alone
- **AND** the span still reaches the items beyond it

#### Scenario: The starting point persists

- **WHEN** the user extends a span twice in succession
- **THEN** both spans are measured from the same starting point, so the
  selection can be stretched without being re-anchored

#### Scenario: A bulk action resets the starting point

- **WHEN** the user selects all or clears all
- **THEN** the next single selection becomes the new starting point

### Requirement: Unavailable items cannot be selected

Items that the lookup marked unavailable SHALL be shown in the grid with the
reason they are unavailable, and SHALL NOT be selectable. Select-all SHALL skip
them.

#### Scenario: Unavailable item is shown but not selectable

- **WHEN** an item has no downloadable rendition
- **THEN** its cell states why it is unavailable
- **AND** the item cannot be selected

#### Scenario: Select-all skips unavailable items

- **WHEN** a post contains available and unavailable items and the user invokes
  select-all
- **THEN** only the available items become selected

### Requirement: Already-downloaded items are marked and skipped

The system SHALL record which items it has written to disk and mark them in
the grid, distinctly from items that cannot be downloaded. Marked items SHALL
NOT be selectable and SHALL be skipped by select-all. The record SHALL survive
the selection surface being closed and reopened.

#### Scenario: Items are marked once written

- **WHEN** selected items finish downloading
- **THEN** each is marked as downloaded in the grid
- **AND** the selection is cleared, so pressing download again sends nothing

#### Scenario: Select-all skips what is already downloaded

- **WHEN** a post has downloaded and not-yet-downloaded items and the user
  invokes select-all
- **THEN** only the not-yet-downloaded items become selected

#### Scenario: The record survives reopening

- **WHEN** the user closes the selection surface and reopens it on the same post
- **THEN** the items downloaded earlier are still marked

#### Scenario: A marked item can be released

- **WHEN** the user acts on a marked item
- **THEN** its mark is cleared and it becomes selectable again
- **AND** it can be downloaded a second time

#### Scenario: A failed download is not marked

- **WHEN** a request for an item is refused by the browser
- **THEN** that item is not marked as downloaded
- **AND** it remains selectable so it can be retried

### Requirement: Download at maximum rendition

Each selected item SHALL be saved from its largest available rendition. The
system SHALL NOT offer a choice of rendition.

#### Scenario: Largest rendition is used

- **WHEN** a selected item offers renditions at several sizes
- **THEN** the system saves the file matching the dimensions shown on that
  item's cell

#### Scenario: No rendition picker is presented

- **WHEN** the grid is displayed
- **THEN** no control exists for choosing a rendition other than the largest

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

### Requirement: Download folder organization

Saved files SHALL be placed in a dedicated subfolder of the browser's download
directory, rather than directly into the download root. Files SHALL sit flat in
that folder: the author is already part of every file name, so a per-author
folder would only repeat it.

#### Scenario: Files land in the extension's own folder

- **WHEN** items from a post are saved
- **THEN** they are written directly inside the extension's download folder,
  with no further nesting

#### Scenario: A hostile author name cannot create folders

- **WHEN** an author name contains path separators or relative references
- **THEN** the saved file still sits directly in the extension's download folder
- **AND** no additional folder is created

#### Scenario: Download root stays clean

- **WHEN** any item is saved
- **THEN** no file is written directly into the browser's download root

### Requirement: File extension matches rendition format

The extension of each saved file SHALL match the actual format of the rendition
downloaded, so that photos and videos open correctly without renaming.

#### Scenario: Photo extension

- **WHEN** a photo item is saved
- **THEN** the file carries the extension of the image format actually served

#### Scenario: Video extension

- **WHEN** a video item is saved
- **THEN** the file carries the extension of the video format actually served

### Requirement: Downloads continue after the selection surface closes

Once downloads have been dispatched, they SHALL run to completion even if the
selection surface is dismissed. Dismissing it SHALL NOT cancel in-flight
downloads.

#### Scenario: Surface dismissed mid-download

- **WHEN** a large video is still downloading and the user dismisses the
  selection surface
- **THEN** the download continues and completes

### Requirement: Explanatory empty states

When no grid can be shown, the system SHALL state why, distinguishing an
unsupported page from a failed lookup, and SHALL name an action the reader can
take. The system SHALL NOT present a blank or empty grid in place of an
explanation. Because a story is not a post, these states SHALL refer to media
rather than to posts.

#### Scenario: Unsupported page

- **WHEN** the active tab is not a supported address
- **THEN** the system says that something must be opened first
- **AND** does not print a URL pattern at the reader

#### Scenario: Authentication failure

- **WHEN** the lookup fails because the user is not signed in
- **THEN** the system states that the media could not be seen
- **AND** names signing in as the next step

#### Scenario: Unreadable response

- **WHEN** the lookup fails because the response could not be interpreted
- **THEN** the system reports that something went wrong and offers a reload,
  distinctly from reporting an empty post

#### Scenario: Every state offers a next step

- **WHEN** any non-grid state is shown
- **THEN** its text names something the reader can do

### Requirement: Empty states are written for the reader

Non-grid states SHALL be written as guidance rather than as a technical
report. They SHALL NOT contain file paths, internal identifiers, or an account
of how Instagram serves its data, and SHALL NOT ask the reader to do something
they have no means of doing. Diagnostic detail belongs in the console.

#### Scenario: No state names the extension's internals

- **WHEN** any non-grid state is shown
- **THEN** its text contains no file path and no internal identifier

#### Scenario: An unreadable response asks for nothing unavailable

- **WHEN** the lookup fails because the response could not be interpreted
- **THEN** the reader is not asked to update or reinstall anything

### Requirement: A story tray is identified as such

Where the items shown are a user's current stories, or a highlight, rather
than one post's media, the context SHALL make that clear. A count alone would
not distinguish a seven-slide carousel from seven separate stories.

Where a highlight is shown, the context SHALL also name the highlight, since a
profile holds many and the author's name does not say which is open. The name
is author-supplied text and SHALL be presented as text, never as markup.

#### Scenario: Stories are labelled as stories

- **WHEN** a user's current stories are displayed
- **THEN** the context shows that user as the author
- **AND** makes clear the items are stories rather than one post's media

#### Scenario: A highlight is named

- **WHEN** a highlight titled "Japan 2024" is displayed
- **THEN** the context shows the author and the title
- **AND** makes clear the items are stories

#### Scenario: A highlight with no title is still shown

- **WHEN** a highlight carrying no title is displayed
- **THEN** the context shows the author and the contents, omitting the title
  rather than showing an empty separator

#### Scenario: A post is not labelled as stories

- **WHEN** a post's media is displayed
- **THEN** the context reads as it did before, with no story labelling
