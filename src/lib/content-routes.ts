import type { TaxonomyKind } from "./blog/archive.ts"
import type { BlogData } from "./blog/data.ts"
import {
  getContentSlug,
  isContentInLocale,
  type LocalizedData,
} from "./content-locale.ts"
import type { SiteLocale } from "./i18n.ts"
import type { Project } from "./projects"

export const hasProjectDetail = (project: Pick<Project, "body">) =>
  Boolean(project.body?.trim())

function detailPaths<T extends { id: string; data: LocalizedData }, Props>(
  entries: T[],
  locale: SiteLocale,
  props: (entry: T) => Props,
) {
  return entries
    .filter((entry) => isContentInLocale(entry.data, locale))
    .map((entry) => ({
      params: { id: getContentSlug(entry.id, entry.data) },
      props: props(entry),
    }))
}

export const blogPageCount = (count: number, perPage: number) =>
  Math.max(1, Math.ceil(count / perPage))

/** Share the actual generated paths with language switching and hreflang. */
export function contentRoutes(
  locale: SiteLocale,
  blog: BlogData,
  projects: Project[],
  perPage: number,
) {
  const archive = blog.archives[locale]
  const pages = blogPageCount(archive.posts.length, perPage)
  const taxonomy = (kind: TaxonomyKind) =>
    Array.from(archive[kind].keys(), (value) => ({
      params: { [kind]: value },
      props: { kind, value },
    }))

  return {
    post: detailPaths(blog.posts, locale, (post) => ({ post })),
    project: detailPaths(
      projects.filter(hasProjectDetail),
      locale,
      (project) => ({ project }),
    ),
    tag: taxonomy("tag"),
    stage: taxonomy("stage"),
    // The blog index serves page one.
    page: Array.from({ length: pages - 1 }, (_, index) => ({
      params: { page: String(index + 2) },
      props: { page: index + 2 },
    })),
  }
}
