import { readFileSync } from "node:fs"
import { readFeed } from "../../scripts/read-feed.mjs"

export function publishedPaths(prefix: string): string[] {
  const feed = readFileSync(`dist${prefix}/rss.xml`, "utf8")
  return readFeed(feed).map(({ path }: { path: string }) => path)
}

export function articlePath(
  prefix: string,
  feature: "toc" | "tags" | "author" = "author",
) {
  const marker = {
    toc: 'id="mobile-toc-container"',
    tags: "data-taxonomy-chip",
    author: 'class="author-profile"',
  }[feature]
  const paths = publishedPaths(prefix)
  const match = paths.find((path) =>
    readFileSync(`dist${decodeURI(path)}.html`, "utf8").includes(marker),
  )
  if (!match)
    throw new Error(
      `Missing published article fixture: ${feature} in ${prefix || "ja"}`,
    )
  return match
}
