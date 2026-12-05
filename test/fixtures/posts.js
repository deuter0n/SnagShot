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
