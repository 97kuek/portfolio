import type { APIRoute } from "astro"

import { SITE } from "@site-config"
import {
  getDisplayName,
  getProfileLinkHref,
  getTagline,
} from "@/components/profile/helper"
import { getPostsInLocale } from "@/lib/blog/listing"
import { getContentHref } from "@/lib/content-locale"
import { localizedPath, type SiteLocale } from "@/lib/i18n"
import { getProjectsInLocale, hasProjectDetail } from "@/lib/projects"
import { sectionLabel, sectionPath } from "@/lib/sections"

const link = (title: string, path: string) =>
  `- [${title}](${new URL(path, SITE.href).href})`

async function directory(locale: SiteLocale) {
  const [projects, posts] = await Promise.all([
    getProjectsInLocale(locale),
    getPostsInLocale(locale),
  ])
  return [
    `## ${getDisplayName(locale)} — ${getTagline(locale)}`,
    "",
    link(getDisplayName(locale), localizedPath("/", locale)),
    link(sectionLabel("experience", locale), sectionPath("experience", locale)),
    "",
    `### ${sectionLabel("projects", locale)}`,
    "",
    ...projects
      .filter(hasProjectDetail)
      .map(({ id, data }) =>
        link(data.title, getContentHref("projects", id, data)),
      ),
    "",
    `### ${sectionLabel("blog", locale)}`,
    "",
    ...posts.map(({ id, data }) =>
      link(data.title, getContentHref("blog", id, data)),
    ),
  ].join("\n")
}

export const GET: APIRoute = async () => {
  const github = getProfileLinkHref("github")
  const text = [
    "# " + getDisplayName("ja") + " / " + getDisplayName("en"),
    await directory("ja"),
    await directory("en"),
    "## References",
    [
      link("Sitemap", "/sitemap-index.xml"),
      ...(github ? [link("GitHub", github)] : []),
    ].join("\n"),
    "Respect copyright, cite the original page and check each repository's license before reusing code.",
  ].join("\n\n")
  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}
