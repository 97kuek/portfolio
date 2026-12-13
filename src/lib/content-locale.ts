import type { MarkdownHeading } from "astro"
import { DEFAULT_LOCALE, localizedPath, type SiteLocale } from "./i18n.ts"

type Heading = Pick<MarkdownHeading, "depth" | "slug">

/** If outlines differ, only match top-level sections with equal counts. */
export function translatedHeadingPairs(
  source: Heading[],
  translation: Heading[],
): [string, string][] | undefined {
  const sameOutline =
    source.length === translation.length &&
    source.every(({ depth }, i) => depth === translation[i].depth)
  const sections = (headings: Heading[]) =>
    sameOutline ? headings : headings.filter(({ depth }) => depth === 2)
  const from = sections(source)
  const to = sections(translation)
  if (!from.length || from.length !== to.length) return
  return from.map(({ slug }, i) => [slug, to[i].slug])
}

/**
 * Bilingual collections keep one file per language, distinguished by a `lang`
 * field and joined by a shared `routeSlug`. Both live in frontmatter rather
 * than in the filename: the glob loader strips punctuation when deriving entry
 * ids, so `post.en.md` and `post.md` would collapse into indistinguishable
 * neighbours.
 */
export interface LocalizedData {
  lang?: SiteLocale
  routeSlug?: string
}

export const getContentLocale = (data: LocalizedData): SiteLocale =>
  data.lang ?? DEFAULT_LOCALE

export const isContentInLocale = (
  data: LocalizedData,
  locale: SiteLocale,
): boolean => getContentLocale(data) === locale

/** Route slug, shared across translations; the entry id is the fallback. */
export const getContentSlug = (id: string, data: LocalizedData): string =>
  data.routeSlug ?? id

/** Permalink for a content entry, localized by the entry's own `lang`. */
export const getContentHref = (
  collection: string,
  id: string,
  data: LocalizedData,
): string => {
  const slug = getContentSlug(id, data)
  return localizedPath(`/${collection}/${slug}`, getContentLocale(data))
}
