import type { Post } from "./types"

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
