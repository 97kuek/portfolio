import { XMLParser } from "fast-xml-parser"

// HEAD can be rejected even for valid pages. Confirm failures with a GET
// without downloading the rest of a potentially large document.
export async function externalStatus(url, request) {
  for (const method of ["HEAD", "GET"]) {
    try {
      const response = await request(url, {
        method,
        signal: AbortSignal.timeout(6000),
      })
      const status = response.statusCode
      response.destroy()
      if (status >= 200 && status < 300) return { type: "ok" }
      if (
        status === 429 ||
        (method === "GET" && [401, 403, 999].includes(status))
      )
        return { type: "restricted", reason: status }
      if (method === "GET") return { type: "failed", reason: status }
    } catch {
      if (method === "GET")
        return { type: "failed", reason: "network or unsafe destination" }
    }
  }
}

export function isRemoved(status, html) {
  // A stale body can survive a status or metadata change. Check for both.
  if (
    /<article\b|\bdata-article-body\b|\bBlogPosting\b|\bid=["']post-title["']|<post-comments\b|\bdata-pagefind-body\b/i.test(
      html,
    )
  )
    return false
  const missing = /<h1\b[^>]*>\s*(?:404|410)\s*<\/h1>/i.test(html)
  if (status === 404 || status === 410) return missing || !/<main\b/i.test(html)
  if (status !== 200) return false
  const noindex =
    /<meta\b(?=[^>]*name=["']robots["'])(?=[^>]*content=["'][^"']*\bnoindex\b)/i.test(
      html,
    )
  // A temporary withdrawal may leave a cached minimal 404 with just a title
  // and a return link. Reject any additional content, even with noindex.
  const placeholder =
    /<title>\s*404\s*<\/title>/i.test(html) &&
    !html
      .replace(/<title>[^<]*<\/title>|<a\b[^>]*>[^<]*<\/a>|<[^>]+>/gi, "")
      .trim()
  return noindex && (missing || placeholder)
}

export async function checkRetiredPost(origin, route, request) {
  if (
    !/^\/(?:en\/)?blog\/[\p{L}\p{M}\p{N}_-]+(?:\/[\p{L}\p{M}\p{N}_-]+)*$/u.test(
      route,
    )
  )
    return false
  try {
    const response = await request(new URL(route, origin), {
      method: "GET",
      signal: AbortSignal.timeout(8000),
    })
    try {
      if (response.responseUrl.origin !== origin) return false
      const chunks = []
      let size = 0
      for await (const chunk of response) {
        size += chunk.length
        if (size > 1024 * 1024) return false
        chunks.push(chunk)
      }
      return isRemoved(
        response.statusCode,
        Buffer.concat(chunks).toString("utf8"),
      )
    } finally {
      response.destroy()
    }
  } catch {
    return false
  }
}

// A valid local sitemap doesn't prove that crawlers can download it.
export async function checkSitemaps(origin, request) {
  const parser = new XMLParser({
    isArray: (_, path) =>
      path === "sitemapindex.sitemap" || path === "urlset.url",
  })
  async function fetchText(href) {
    const url = new URL(href, origin)
    if (url.origin !== origin) throw new Error("Unexpected sitemap origin")
    const response = await request(url)
    try {
      if (response.statusCode !== 200 || response.responseUrl.origin !== origin)
        throw new Error("Sitemap unavailable")
      const chunks = []
      let size = 0
      for await (const chunk of response) {
        size += chunk.length
        if (size > 4 * 1024 * 1024) throw new Error("Sitemap too large")
        chunks.push(chunk)
      }
      return Buffer.concat(chunks).toString("utf8")
    } finally {
      response.destroy()
    }
  }
  const index = origin + "/sitemap-index.xml"
  const [robots, xml] = await Promise.all([
    fetchText("/robots.txt"),
    fetchText(index),
  ])
  if (
    !robots
      .split(/\r?\n/)
      .some((line) => line.replace(/^sitemap:\s*/i, "").trim() === index)
  )
    throw new Error("Missing sitemap declaration")
  const files = parser.parse(xml).sitemapindex?.sitemap
  if (!files?.length) throw new Error("Missing sitemap files")
  const urls = new Set()
  for (const file of files) {
    const pages = parser.parse(await fetchText(file.loc)).urlset?.url
    if (!pages?.length) throw new Error("Empty sitemap")
    for (const page of pages) {
      if (new URL(page.loc).origin !== origin)
        throw new Error("Unexpected page origin")
      urls.add(page.loc)
    }
  }
  return urls.size
}
