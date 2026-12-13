import { getBlogArchive, loadBlogData } from "@/lib/blog"
import { getRelatedPosts, pairPostsWithMetadata } from "@/lib/blog/archive"
import type { Post, PostWithMeta } from "@/lib/blog/types"
import { getContentLocale, getContentSlug } from "@/lib/content-locale"
import { blogPageCount } from "@/lib/content-routes"
import { entryNavigation } from "@/lib/entry-navigation"
import { getOtherLocale, type SiteLocale } from "@/lib/i18n"
import { SITE } from "@site-config"

/** Published posts written in one language, newest first. */
export const getPostsInLocale = async (locale: SiteLocale): Promise<Post[]> => [
  ...(await getBlogArchive(locale)).posts,
]

export const getBlogPageCount = (postCount: number): number =>
  blogPageCount(postCount, SITE.blog.postsPerPage)

export const withMetadata = async (posts: Post[]): Promise<PostWithMeta[]> => {
  if (!posts.length) return []
  return pairPostsWithMetadata(posts, (await loadBlogData()).metadata)
}

/** Use one catalog snapshot for the article and all its links, even in dev. */
export async function getPostDetails(post: Post) {
  const { archives, metadata } = await loadBlogData()
  const meta = metadata.get(post.id)
  if (!meta) throw new Error(`Post not found: ${post.id}`)

  const locale = getContentLocale(post.data)
  const slug = getContentSlug(post.id, post.data)
  const translation = archives[getOtherLocale(locale)].posts.find(
    ({ id, data }) => getContentSlug(id, data) === slug,
  )
  const { older, newer, remaining } = entryNavigation(
    post,
    archives[locale].posts,
    SITE.href,
  )
  const relatedPosts = pairPostsWithMetadata(
    getRelatedPosts(post, remaining, SITE.blog.relatedPostCount),
    metadata,
  )
  return {
    locale,
    slug,
    metadata: meta,
    translation,
    older,
    newer,
    relatedPosts,
  }
}
