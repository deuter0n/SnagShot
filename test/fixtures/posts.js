// Fixtures mirroring the structure of
// xdt_api__v1__media__shortcode__web_info.items[0], captured from a live
// permalink. Key names and value types are real; URLs, usernames and ids are
// invented.
//
// CDN URLs carry query strings on purpose - format detection must read the
// path, not the whole URL.

const img = (w, h, id) => ({
  // Realistic CDN shape: the size lives in a path segment, so every rendition
  // of one photo shares the same file name. The query string carries the
  // per-request signature and is not part of the name.
  url: `https://scontent.cdninstagram.com/v/t51.29350-15/p${w}x${h}/${id}_122098_17895_n.jpg?stp=dst-jpg&_nc_ht=x`,
  width: w,
  height: h,
});

// A real ladder mixes SQUARE CROPS in with aspect-correct renditions. The
// crops are what a naive "smallest by area" pick lands on, which is how a
// portrait photo once ended up displayed as a landscape thumbnail.
const imageLadder = (id = "518273645") => ({
  candidates: [
    img(1080, 1350, id), img(750, 938, id), img(640, 800, id),
    img(320, 400, id), img(240, 240, id), img(150, 150, id),
  ],
});

/** The same, shaped for a 9:16 video's poster frames. */
const videoLadder = (id) => ({
  candidates: [
    img(1080, 1920, id), img(720, 1280, id), img(480, 854, id),
    img(320, 569, id), img(240, 240, id), img(150, 150, id),
  ],
});

const vid = (w, h, type, id) => ({
  url: `https://scontent.cdninstagram.com/o1/v/t16/f2/${id}_${w}p.mp4?efg=y`,
  width: w,
  height: h,
  type,
});

const photoSlide = (id) => ({
  id,
  pk: id,
  media_type: 1,
  code: `slide_${id}`,
  image_versions2: imageLadder(`7100${id}`),
  original_width: 1440,
  original_height: 1800,
  // Slides carry only a partial user - no username.
  user: { pk: "9", id: "9" },
});

const videoSlide = (id, { progressive = true } = {}) => ({
  id,
  pk: id,
  media_type: 2,
  code: `slide_${id}`,
  image_versions2: videoLadder(`7100${id}`),
  is_dash_eligible: 1,
  video_dash_manifest: "<MPD>…</MPD>",
  number_of_qualities: progressive ? 4 : 0,
  ...(progressive
    ? {
        video_versions: [
          vid(1080, 1920, 101, `8200${id}`),
          vid(720, 1280, 102, `8200${id}`),
          vid(480, 854, 103, `8200${id}`),
        ],
      }
    : {}),
  user: { pk: "9", id: "9" },
});

const base = (overrides) => ({
  pk: "3100000000000000000",
  id: "3100000000000000000_9",
  code: "ABC123xyz_",
  taken_at: 1763130625, // 2025-11-14T14:30:25Z
  user: {
    pk: "9",
    id: "9",
    username: "someuser",
    full_name: "Some User",
    is_private: false,
    is_verified: false,
  },
  caption: { text: "a caption", pk: "1", created_at: 1763078400 },
  like_count: 12,
  comment_count: 3,
  product_type: "feed",
  __typename: "XDTMediaDict",
  ...overrides,
});

/** One photo, no carousel. */
export const singlePhotoPost = () =>
  base({ media_type: 1, image_versions2: imageLadder(), video_versions: null });

/** One video, no carousel. Top-level video_versions populated. */
export const singleVideoPost = () =>
  base({
    media_type: 2,
    image_versions2: videoLadder("518273645"),
    video_versions: [vid(1080, 1920, 101), vid(640, 1138, 103)],
    is_dash_eligible: 1,
    video_dash_manifest: "<MPD>…</MPD>",
  });

/** Three photo slides. */
export const photoCarouselPost = () =>
  base({
    media_type: 8,
    carousel_media_count: 3,
    image_versions2: imageLadder(),
    video_versions: null,
    carousel_media: [photoSlide("1"), photoSlide("2"), photoSlide("3")],
  });

/** Photo, then a video with real files, then a video offering only DASH. */
export const mixedCarouselPost = () =>
  base({
    media_type: 8,
    carousel_media_count: 3,
    image_versions2: imageLadder(),
    video_versions: null,
    carousel_media: [
      photoSlide("1"),
      videoSlide("2", { progressive: true }),
      videoSlide("3", { progressive: false }),
    ],
  });

/** A slide whose largest image is smaller than its siblings'. */
export const unevenCarouselPost = () => {
  const post = photoCarouselPost();
  post.carousel_media[2].image_versions2 = { candidates: [img(640, 640), img(320, 320)] };
  return post;
};

/** A carousel of n photo slides, for order and padding checks. */
export const carouselOf = (n) =>
  base({
    media_type: 8,
    carousel_media_count: n,
    image_versions2: imageLadder(),
    video_versions: null,
    carousel_media: Array.from({ length: n }, (_, i) => photoSlide(String(i + 1))),
  });

// --- stories -------------------------------------------------------------
//
// Shaped from a live story page: the payload sits under
// xdt_api__v1__feed__reels_media as reels_media[].items[]. A story item
// carries its own `code` and `taken_at`, but its `user` holds only numeric
// identifiers - the USERNAME is on the tray, not on the item.

// A story's video renditions carry ONLY `type` and `url` - no width, no
// height. Captured from a live story page; an earlier version of this fixture
// invented dimensions, which made every test pass while the extension itself
// reported the video as stream-only.
const storyVid = (type, id) => ({
  type,
  url: `https://scontent.cdninstagram.com/o1/v/t16/f2/${id}_t${type}.mp4?efg=y`,
});

const storyItem = (id, { video = false } = {}) => ({
  id: `${id}_9`,
  pk: id,
  code: `S${id}xyz`,
  taken_at: 1763130625,
  media_type: video ? 2 : 1,
  original_width: 1080,
  original_height: 1920,
  image_versions2: videoLadder(`90${id}`),
  ...(video
    ? {
        is_dash_eligible: 1,
        video_dash_manifest: "<MPD/>",
        video_versions: [
          storyVid(101, `91${id}`),
          storyVid(102, `91${id}`),
          storyVid(103, `91${id}`),
        ],
      }
    : { video_versions: null }),
  expiring_at: 1763217025,
  carousel_media: null,
  // Numeric only: no username here.
  user: { pk: "9", id: "9", instagram_pk: "9" },
});

const tray = (username, items) => ({
  id: `tray_${username}`,
  reel_type: "user_reel",
  user: { pk: "9", id: "9", username },
  items,
  seen: null,
  title: null,
});

/** One user's tray: three photos and a video. */
export const storyTray = (username = "someuser") =>
  tray(username, [
    storyItem("101"), storyItem("102"),
    storyItem("103", { video: true }), storyItem("104"),
  ]);

/** What a story page carries: several users' trays. */
export const storyPage = () => ({
  reels_media: [storyTray("someuser"), tray("otheruser", [storyItem("201")])],
  unviewable_authors_infos: [],
});

// --- highlights ----------------------------------------------------------
//
// Shaped from a live highlight page. Highlights are NOT published as the
// plain `reels_media` array stories use: they come as a Relay connection
// under xdt_api__v1__feed__reels_media__connection, whose edges hold nodes
// that are themselves trays. The node's `id` is the address's id behind a
// `highlight:` prefix, and unlike a story item's `user`, the node's `user`
// carries a username.
//
// The connection pages over HIGHLIGHTS, not over a highlight's items: the
// captured page carried all 78 of them inline with has_next_page false.

export const HIGHLIGHT_ID = "17900848927100074";

const highlightNode = (id, { title = "Japan 2024", count = 3 } = {}) => ({
  id: `highlight:${id}`,
  reel_type: "highlight_reel",
  title,
  user: { __typename: "XDTUserDict", pk: "9", id: "9", username: "someuser" },
  items: Array.from({ length: count }, (_, i) =>
    storyItem(`${id}${i}`, { video: i === 1 })),
  unviewable_authors_infos: [],
  seen: null,
  cover_media: null,
  can_reshare: true,
  latest_reel_media: 1763130625,
  muted: false,
  __typename: "XDTReelDict",
});

/**
 * A highlight page's payload.
 * @param {object} options
 * @param {string} options.id - which highlight the page is for
 * @param {boolean} options.hasNextPage - a connection that reports more
 * @param {string[]} options.alsoHolding - other highlights on the same page
 */
export const highlightPage = ({
  id = HIGHLIGHT_ID,
  title = "Japan 2024",
  hasNextPage = false,
  alsoHolding = [],
} = {}) => ({
  data: {
    xdt_api__v1__feed__reels_media__connection: {
      edges: [
        ...alsoHolding.map((other) => ({ node: highlightNode(other, { title: `Other ${other}` }) })),
        { node: highlightNode(id, { title }) },
      ],
      page_info: {
        end_cursor: `highlight:${id}`,
        has_next_page: hasNextPage,
        has_previous_page: false,
        start_cursor: `highlight:${id}`,
      },
    },
  },
});

/** A page whose connection holds highlights, but not the one addressed. */
export const highlightPageWithout = (id = HIGHLIGHT_ID) =>
  highlightPage({ id: "17911111111111111", alsoHolding: ["17922222222222222"] });
