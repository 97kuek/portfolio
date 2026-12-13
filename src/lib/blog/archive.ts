import type { Post, PostMeta, PostWithMeta } from "./types"

/** Keep the requested order and omit posts missing from the current catalog. */
export function pairPostsWithMetadata(
  posts: Post[],
  metadata: ReadonlyMap<string, PostMeta>,
): PostWithMeta[] {
  return posts.flatMap((post) => {
    const meta = metadata.get(post.id)
    return meta ? [{ post, meta }] : []
  })
}

export type TaxonomyKind = "tag" | "stage"

function append(groups: Map<string, Post[]>, value: string, post: Post) {
  const group = groups.get(value)
  if (group) group.push(post)
  else groups.set(value, [post])
}

/** Index one language's published main posts, preserving newest-first order. */
export function createArchive(posts: Post[]) {
  const tag = new Map<string, Post[]>()
  const stage = new Map<string, Post[]>()
  for (const post of posts) {
    for (const value of post.data.tags) append(tag, value, post)
    if (post.data.stage) append(stage, post.data.stage, post)
  }

  return { posts, tag, stage }
}

export const taxonomyEntries = (groups: ReadonlyMap<string, Post[]>) =>
  [...groups]
    .map(([value, posts]) => ({ value, count: posts.length }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))

/** Only recommend posts with at least one shared topic. */
export const getRelatedPosts = (
  post: Post,
  candidates: Post[],
  limit: number,
): Post[] => {
  const tags = new Set(post.data.tags)
  return candidates
    .map((candidate) => ({
      candidate,
      shared: candidate.data.tags.filter((tag) => tags.has(tag)).length,
    }))
    .filter(({ shared }) => shared > 0)
    .sort(
      (a, b) =>
        b.shared - a.shared ||
        b.candidate.data.createdAt.getTime() -
          a.candidate.data.createdAt.getTime(),
    )
    .slice(0, limit)
    .map(({ candidate }) => candidate)
}
