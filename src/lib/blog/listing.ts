import { getBatchMetadata, getBlogArchive } from "@/lib/blog"
import type { Post, PostMeta } from "@/lib/blog/types"
import { blogPageCount } from "@/lib/content-routes"
import type { SiteLocale } from "@/lib/i18n"
import { SITE } from "@site-config"

/** Published posts written in one language, newest first. */
export const getPostsInLocale = async (locale: SiteLocale): Promise<Post[]> => [
  ...(await getBlogArchive(locale)).posts,
]

export const getBlogPageCount = (postCount: number): number =>
  blogPageCount(postCount, SITE.blog.postsPerPage)

export interface PostWithMeta {
  post: Post
  meta: PostMeta
}

/**
 * Posts paired with their metadata, which is what every listing needs and what
 * each of them was assembling for itself. Entries whose metadata cannot be
 * resolved are dropped rather than rendered half-built.
 */
export const withMetadata = async (posts: Post[]): Promise<PostWithMeta[]> => {
  const metadata = await getBatchMetadata(posts.map((post) => post.id))
  return posts.flatMap((post) => {
    const meta = metadata.get(post.id)
    return meta ? [{ post, meta }] : []
  })
}
