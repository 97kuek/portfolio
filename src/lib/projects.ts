import { getCollection, type CollectionEntry } from "astro:content"

import { PROJECT_LINK_TYPES, type ProjectLinkType } from "@icon-config"
import { createBuildLoader } from "@/lib/build-loader"
import { getContentHref, isContentInLocale } from "@/lib/content-locale"
import type { Post } from "@/lib/blog/types"
import { hasProjectDetail } from "@/lib/content-routes"
import type { SiteLocale } from "@/lib/i18n"
import { getUIStrings } from "@/lib/ui-strings"

export type Project = CollectionEntry<"projects">
export { hasProjectDetail }

const linkOrder: ProjectLinkType[] = [
  "example",
  "code",
  "doc",
  "paper",
  "url",
  "release",
]

export const getProjectLinks = (project: Project) => {
  const { data } = project
  const ui = getUIStrings(data.lang)
  const labels = { ...ui.projectLinks, example: ui.example }
  return linkOrder.flatMap((type) => {
    const target = data[type]
    if (!target || (type === "example" && !hasProjectDetail(project))) return []
    const href =
      type === "example"
        ? getContentHref(project.collection, project.id, data) + target
        : target
    return [
      {
        type,
        href,
        icon: PROJECT_LINK_TYPES[type].iconName,
        label: type === "url" ? (data.urlLabel ?? labels.url) : labels[type],
      },
    ]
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
