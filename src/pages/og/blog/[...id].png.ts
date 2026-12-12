import { getAllPostsAndSubposts } from "@/lib/blog"
import { entryCardPaths } from "@/lib/social-card"

export { serveCard as GET } from "@/lib/og"

export const getStaticPaths = async () =>
  entryCardPaths(await getAllPostsAndSubposts())
