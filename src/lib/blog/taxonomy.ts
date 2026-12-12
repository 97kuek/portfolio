import { getBlogArchive } from "@/lib/blog"
import { taxonomyEntries, type TaxonomyKind } from "@/lib/blog/archive"
import { localizedPath, type SiteLocale } from "@/lib/i18n"

export type { TaxonomyKind }

export const getTaxonomyEntries = async (
  locale: SiteLocale,
  kind: TaxonomyKind,
) => taxonomyEntries((await getBlogArchive(locale))[kind])

export const getPostsByTaxonomy = async (
  locale: SiteLocale,
  kind: TaxonomyKind,
  value: string,
) => [...((await getBlogArchive(locale))[kind].get(value) ?? [])]

export const taxonomyPath = (
  kind: TaxonomyKind,
  value: string,
  locale: SiteLocale,
): string =>
  localizedPath(
    kind === "tag" ? `/blog/tags/${value}` : `/blog/stages/${value}`,
    locale,
  )
