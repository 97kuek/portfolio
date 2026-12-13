#!/usr/bin/env node
import path from "node:path"
import { requestPublic } from "./public-fetch.mjs"
import { collectLinks } from "./site-links.mjs"
import {
  externalStatus,
  checkRetiredPost,
  checkSitemaps,
} from "./public-checks.mjs"
import { retiredPosts } from "./deployed-posts.mjs"

const { external, origin, routes } = await collectLinks(path.resolve("dist"))
const retired = retiredPosts(routes, [
  "/blog/ddd-clean-architecture",
  "/blog/azure-ai-overview",
  ...(process.env.RETIRED_POST_PATHS ?? "").split(/\s+/).filter(Boolean),
])

let failures = 0
try {
  const count = await checkSitemaps(origin, requestPublic)
  console.log(`Checked public sitemap with ${count} pages.`)
} catch {
  console.error("Unable to verify the public robots.txt and sitemaps.")
  failures++
}
for (const [href, source] of external) {
  const result = await externalStatus(href, requestPublic)
  if (result.type === "ok") continue
  const url = new URL(href)
  // Omit query strings, redirect targets and response bodies from logs.
  const label = `${url.origin}${url.pathname} from ${source} (${result.reason})`
  if (result.type === "restricted") console.warn("Restricted:", label)
  else {
    console.error("Unreachable:", label)
    failures++
  }
}

// Log only an ordinal, never the route or the response body.
for (const [i, route] of retired.entries()) {
  if (!(await checkRetiredPost(origin, route, requestPublic))) {
    console.error(
      `Removed post #${i + 1}: content remains or removal could not be verified.`,
    )
    failures++
  }
}

console.log(
  `Checked ${external.size} external links and ${retired.length} withdrawn posts.`,
)
if (failures) process.exitCode = 1
