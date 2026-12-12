/**
 * Image `sizes` hints, kept beside each other so the numbers in them stay in
 * step with the CSS that lays the images out. Each mirrors a breakpoint and a
 * width from a stylesheet; getting one wrong costs a download, not a layout,
 * which is exactly the kind of drift that goes unnoticed.
 */

/** Listing thumbnails: full width stacked, `--content-thumb-size` beside text. */
export const CONTENT_THUMB_SIZES = "(max-width: 40rem) 100vw, 12rem"

/** Detail-page covers: full width up to the prose measure. */
export const COVER_SIZES = "(max-width: 48rem) 100vw, 48rem"

/**
 * Markdown figures: the body's 44rem border box minus its inline gutters.
 * Use the 1rem gutter minimum from layout.css as a conservative upper bound;
 * the fluid gutters can make the actual prose box slightly narrower.
 */
export const PROSE_IMAGE_SIZES = "(min-width: 44rem) 42rem, calc(100vw - 2rem)"

/** Candidates rendered for a detail-page cover. */
export const COVER_WIDTHS = [640, 960, 1280]

/** Largest portrait candidate, also used by profile metadata. */
export const PROFILE_AVATAR_WIDTH = 480

/** Keep in sync with the portrait column in Profile.astro. */
export const PROFILE_AVATAR_SIZES =
  "(min-width: 40rem) 11rem, clamp(8rem, 36vw, 10rem)"

/** Twice the byline avatar's CSS box (1.25rem), rounded up to a sane candidate. */
export const AUTHOR_AVATAR_WIDTH = 64
