import { SITE } from "@site-config"
import { loadBlogData } from "@/lib/blog"
import { taxonomyPath } from "@/lib/blog/taxonomy"
import { createBuildLoader } from "@/lib/build-loader"
import { contentRoutes } from "@/lib/content-routes"
import {
  DEFAULT_LOCALE,
  getSiteLocale,
  localizedPath,
  normalizePath,
  translatedPathFromAvailable,
  type SiteLocale,
} from "@/lib/i18n"
import { getProjects } from "@/lib/projects"
import { SECTIONS, sectionPath } from "@/lib/sections"

const loadRoutes = createBuildLoader(
  async () => {
    const [blog, projects] = await Promise.all([loadBlogData(), getProjects()])
    const forLocale = (locale: SiteLocale) =>
      contentRoutes(locale, blog, projects, SITE.blog.postsPerPage)
    return { ja: forLocale("ja"), en: forLocale("en") }
  },
  import.meta.env.PROD,
)

export async function getContentPaths<
  K extends keyof ReturnType<typeof contentRoutes>,
>(locale: SiteLocale, kind: K) {
  return (await loadRoutes())[locale][kind]
}

const getAvailablePaths = createBuildLoader(
  async () => {
    const routes = await loadRoutes()
    const paths = new Set<string>()
    const add = (href: string) => paths.add(normalizePath(href))

    for (const locale of ["ja", "en"] as const) {
      const { project, post, page, tag, stage } = routes[locale]
      add(localizedPath("/", locale))
      add(localizedPath("/privacy", locale))
      add(localizedPath("/palette", locale))
      for (const { path } of Object.values(SECTIONS))
        add(localizedPath(path, locale))

      const blog = sectionPath("blog", locale)
      const projects = sectionPath("projects", locale)
      for (const { params } of project) add(`${projects}/${params.id}`)
      for (const { params } of post) add(`${blog}/${params.id}`)
      for (const { params } of page) add(`${blog}/page/${params.page}`)
      for (const { props } of [...tag, ...stage]) {
        add(taxonomyPath(props.kind, props.value, locale))
      }
    }
    return paths
  },
  import.meta.env.PROD,
)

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
