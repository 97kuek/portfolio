import { readFile, readdir } from "node:fs/promises"
import path from "node:path"

const unescape = (value) =>
  value
    .replaceAll("&amp;", "&")
    .replaceAll("&#39;", "'")
    .replaceAll("&quot;", '"')

// Generated links use quoted attributes. Skip script contents, escaped code
// examples and inline SVG references when collecting navigable links.
export function pageLinks(html) {
  const markup = html.replace(
    /<!--[^]*?-->|<(script|style)\b[^>]*>[^]*?<\/\1>/gi,
    "",
  )
  const targets = new Set()
  const links = new Set()
  for (const [, id] of markup.matchAll(/<[^>]+?\sid=["']([^"']+)["']/gi))
    targets.add(unescape(id))
  for (const [, href] of markup.matchAll(
    /<(?:a|area|link)\s[^>]*?\bhref=["']([^"']+)["']/gi,
  ))
    links.add(unescape(href))
  return { targets, links }
}

function route(file) {
  return (
    "/" +
    file
      .replaceAll(path.sep, "/")
      .replace(/(^|\/)index\.html$/, "")
      .replace(/\.html$/, "")
  )
}

export async function collectLinks(root) {
  const homepage = await readFile(path.join(root, "index.html"), "utf8")
  const canonical = homepage.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  if (!canonical) throw new Error("Missing homepage canonical URL")
  const { origin } = new URL(canonical)
  const pages = new Map()
  const assets = new Set()
  for (const entry of await readdir(root, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue
    const pathOnDisk = path.join(entry.parentPath, entry.name)
    const file = path.relative(root, pathOnDisk)
    if (entry.name.endsWith(".html"))
      pages.set(route(file), pageLinks(await readFile(pathOnDisk, "utf8")))
    else assets.add("/" + file.replaceAll(path.sep, "/"))
  }
  const broken = []
  const external = new Map()
  for (const [source, { links }] of pages) {
    for (const href of links) {
      const url = URL.parse(href, origin + source)
      if (!url) {
        broken.push({ source, href })
        continue
      }
      if (url.protocol !== "https:" && url.protocol !== "http:") continue
      if (url.origin !== origin) {
        if (url.hostname === "x.com" && url.pathname.startsWith("/intent/"))
          continue
        url.hash = ""
        if (!external.has(url.href)) external.set(url.href, source)
        continue
      }
      try {
        const pathname = decodeURIComponent(url.pathname)
        if (assets.has(pathname) || pathname.startsWith("/api/")) continue
        const target = pages.get(route(pathname.slice(1).replace(/\/+$/, "")))
        const fragment = decodeURIComponent(url.hash.slice(1).split(":~:")[0])
        if (
          target &&
          (!fragment || /^top$/i.test(fragment) || target.targets.has(fragment))
        )
          continue
      } catch {
        // Invalid escapes do not resolve to a generated page or an anchor.
      }
      broken.push({ source, href })
    }
  }
  return {
    broken,
    external,
    origin,
    pageCount: pages.size,
    routes: new Set(pages.keys()),
  }
}
