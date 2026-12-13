import { getCollection, type CollectionEntry } from "astro:content"

import { PROJECT_LINK_TYPES, type ProjectLinkType } from "@icon-config"
import { createBuildLoader } from "@/lib/build-loader"
import { isContentInLocale } from "@/lib/content-locale"
import type { Post } from "@/lib/blog/types"
import { hasProjectDetail } from "@/lib/content-routes"
import type { SiteLocale } from "@/lib/i18n"
import { getUIStrings } from "@/lib/ui-strings"

export type Project = CollectionEntry<"projects">
export { hasProjectDetail }

const linkOrder: ProjectLinkType[] = ["demo", "code"]

export const getProjectLinks = ({ data }: Project) => {
  const labels = getUIStrings(data.lang).projectLinks
  return linkOrder.flatMap((type) => {
    const href = data[type]
    return href
      ? [{ href, icon: PROJECT_LINK_TYPES[type].iconName, label: labels[type] }]
      : []
  })
}

// Ongoing projects precede completed work. Undated projects use the epoch.
const endTime = ({ fromDate, toDate }: Project["data"]) =>
  toDate?.getTime() ?? (fromDate ? Number.MAX_SAFE_INTEGER : 0)

const loadProjects = createBuildLoader(
  async () =>
    (await getCollection("projects")).sort(
      ({ data: a }, { data: b }) =>
        Number(b.selected) - Number(a.selected) ||
        endTime(b) - endTime(a) ||
        (b.fromDate?.getTime() ?? 0) - (a.fromDate?.getTime() ?? 0),
    ),
  import.meta.env.PROD,
)

export async function getProjects(filter?: (project: Project) => boolean) {
  const projects = await loadProjects()
  return filter ? projects.filter(filter) : [...projects]
}

export const getProjectsInLocale = (locale: SiteLocale) =>
  getProjects((project) => isContentInLocale(project.data, locale))

/** A project documented in a post keeps its original URL and publication date. */
export const projectListing = (projects: Project[], posts: Post[]) => [
  ...projects,
  ...posts.filter((post) => post.data.projectTitle),
]
