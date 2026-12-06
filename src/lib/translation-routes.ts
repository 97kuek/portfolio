import { getCollection } from "astro:content"

import { getBlogPostPaths } from "@/lib/blog"
import { getBlogPagePaths } from "@/lib/blog/listing"
import { getTaxonomyEntries, taxonomyPath } from "@/lib/blog/taxonomy"
import { getContentSlug } from "@/lib/content-locale"
import {
  DEFAULT_LOCALE,
  getSiteLocale,
  localizedPath,
  normalizePath,
  translatedPathFromAvailable,
  type SiteLocale,
} from "@/lib/i18n"

const TRANSLATED_STATIC_PATHS = [
  "/",
  "/projects",
  "/experience",
  "/blog",
  "/blog/tags",
  "/search",
  "/privacy",
] as const

const addLocalePath = (paths: Set<string>, path: string, locale: SiteLocale) =>
  paths.add(normalizePath(localizedPath(path, locale)))

const collectAvailablePaths = async (): Promise<Set<string>> => {
  const paths = new Set<string>()

  for (const path of TRANSLATED_STATIC_PATHS) {
    addLocalePath(paths, path, "ja")
    addLocalePath(paths, path, "en")
  }

  const projects = await getCollection("projects", (project) =>
    Boolean(project.body?.trim()),
  )

  for (const project of projects) {
    addLocalePath(
      paths,
      `/projects/${getContentSlug(project.id, project.data)}`,
      project.data.lang,
    )
  }

  for (const locale of ["ja", "en"] as const) {
    const [posts, pages] = await Promise.all([
      getBlogPostPaths(locale),
      getBlogPagePaths(locale),
    ])

    for (const { params } of posts) {
      addLocalePath(paths, `/blog/${params.id}`, locale)
    }
    for (const { params } of pages) {
      addLocalePath(paths, `/blog/page/${params.page}`, locale)
    }
    for (const kind of ["tag", "stage"] as const) {
      for (const { value } of await getTaxonomyEntries(locale, kind)) {
        paths.add(normalizePath(taxonomyPath(kind, value, locale)))
      }
    }
  }

  return paths
}

let availablePathsPromise: Promise<Set<string>> | undefined

const getAvailablePaths = () => {
  availablePathsPromise ??= collectAvailablePaths()
  return availablePathsPromise
}

export const getLanguageLinks = async (pathname: string) => {
  const translatedPath = translatedPathFromAvailable(
    pathname,
    await getAvailablePaths(),
  )
  const otherLocale =
    getSiteLocale(pathname) === DEFAULT_LOCALE ? "en" : DEFAULT_LOCALE

  return {
    hasTranslation: translatedPath !== null,
    languageHref: translatedPath ?? localizedPath("/", otherLocale),
  }
}
