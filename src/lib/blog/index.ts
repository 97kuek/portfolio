import { getCollection } from "astro:content"

import type { SiteLocale } from "@/lib/i18n"
import { SITE } from "@site-config"

import { getSiteAuthor } from "./author"
import { createBlogDataLoader } from "./data"
import type { Post } from "./types"

export type * from "./types"

export const loadBlogData = createBlogDataLoader({
  loadPosts: () => getCollection("blog"),
  loadAuthors: async () => {
    try {
      return await getCollection("people")
    } catch {
      return []
    }
  },
  siteAuthor: getSiteAuthor(),
  locale: SITE.locale.lang,
  cache: import.meta.env.PROD,
})

export async function getAllPostsAndSubposts(): Promise<Post[]> {
  return [...(await loadBlogData()).posts]
}

export const getBlogArchive = async (locale: SiteLocale) =>
  (await loadBlogData()).archives[locale]
