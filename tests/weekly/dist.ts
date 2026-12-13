import { readdirSync, statSync } from "node:fs"
import type { BrowserContext } from "@playwright/test"

// Serve only files present in dist. No production, third-party or live API requests.
const files = new Set(
  readdirSync("dist", { recursive: true, encoding: "utf8" }),
)

export async function serveDist(context: BrowserContext) {
  const bytes = { js: 0, images: 0 }
  await context.route("**/*", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== "https://portfolio.test" || request.method() !== "GET")
      return route.abort()
    if (url.pathname.startsWith("/api/"))
      return route.fulfill({ json: { comments: [], counts: {}, mine: [] } })
    const name = decodeURI(url.pathname).slice(1) || "index.html"
    const file = files.has(name + ".html") ? name + ".html" : name
    if (!files.has(file)) return route.fulfill({ status: 404 })
    const path = "dist/" + file
    if (request.resourceType() === "image") bytes.images += statSync(path).size
    if (/\.m?js$/.test(file)) bytes.js += statSync(path).size
    return route.fulfill({ path })
  })
  return bytes
}
