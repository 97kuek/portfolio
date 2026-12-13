import { readFeed } from "./read-feed.mjs"
import assert from "node:assert/strict"
import { readdir, readFile, stat } from "node:fs/promises"
import path from "node:path"

import sharp from "sharp"
import { decodeHTML } from "entities"

import { unusedImages } from "./output-images.mjs"
import { inlineScripts, scriptHash } from "./add-csp-meta.mjs"

const distDir = path.resolve("dist")
const headers = await readFile(path.join(distDir, "_headers"), "utf8")

for (const header of [
  "Content-Security-Policy",
  "Permissions-Policy",
  "Referrer-Policy",
  "Strict-Transport-Security",
  "X-Content-Type-Options",
  "X-Frame-Options",
]) {
  assert.match(headers, new RegExp(`^  ${header}:`, "m"), `Missing ${header}`)
}
assert.match(
  headers,
  /'wasm-unsafe-eval'/,
  "Pagefind WebAssembly must be allowed",
)

const collectHtml = async (directory) => {
  const entries = await readdir(directory)
  const files = []

  for (const entry of entries) {
    const file = path.join(directory, entry)
    if ((await stat(file)).isDirectory())
      files.push(...(await collectHtml(file)))
    else if (entry.endsWith(".html")) files.push(file)
  }

  return files
}

const outputForPath = async (pathname) => {
  const relative = decodeURIComponent(pathname).replace(/^\/+|\/+$/g, "")
  const candidates = relative
    ? [
        path.join(distDir, relative, "index.html"),
        path.join(distDir, `${relative}.html`),
      ]
    : [path.join(distDir, "index.html")]

  for (const candidate of candidates) {
    try {
      if ((await stat(candidate)).isFile()) return candidate
    } catch {
      // Try Astro's other static output shape.
    }
  }
  return null
}

const readOutput = async (pathname) => {
  const file = await outputForPath(pathname)
  assert.ok(file, `Missing generated page for ${pathname}`)
  return readFile(file, "utf8")
}

const getStructuredData = (html, pathname) => {
  const match = html.match(
    /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/,
  )
  assert.ok(match, `Missing JSON-LD on ${pathname}`)
  return JSON.parse(match[1])
}

assert.equal(
  (await unusedImages(distDir)).length,
  0,
  "Unused images in deployable assets",
)
const htmlFiles = await collectHtml(distDir)
assert.ok(htmlFiles.length > 0, "No generated HTML found; run pnpm build first")
const postCards = new Set()
const sitemap = await readFile(path.join(distDir, "sitemap-0.xml"), "utf8")
const listed = new Set(
  [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) =>
    decodeHTML(match[1]),
  ),
)
const seen = new Set()
function checkMetadata(html, page, relative) {
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
  assert.equal(
    canonical,
    page.url,
    relative + ": canonical and JSON-LD disagree",
  )
  assert.ok(
    html.includes(`property="og:url" content="${canonical}"`),
    relative + ": OG URL",
  )
  const description = html.match(
    /<meta name="description" content="([^"]*)"/,
  )?.[1]
  assert.ok(description?.trim(), relative + ": missing description")
  assert.equal(
    decodeHTML(description),
    page.description,
    relative + ": description mismatch",
  )
  if (html.includes('name="robots" content="noindex')) {
    assert.ok(!listed.has(canonical), relative + ": noindex in sitemap")
    return
  }
  assert.ok(!seen.has(canonical), relative + ": duplicate canonical")
  seen.add(canonical)
  if (
    ["ProfilePage", "BlogPosting", "SoftwareSourceCode"].includes(page["@type"])
  ) {
    assert.ok(listed.has(canonical), relative + ": missing in sitemap")
  }
  if (page["@type"] === "BlogPosting") {
    assert.equal(page.mainEntityOfPage?.["@id"], canonical)
    assert.ok(page.headline && page.author?.name && page.datePublished)
    assert.ok(
      html.includes(
        page.inLanguage.startsWith("en") ? "Share on X" : "Xで共有",
      ) || !html.includes("x.com/intent/tweet"),
      relative + ": wrong sharing label",
    )
  }
}

async function checkSocialCard(html, page, relative) {
  const image = new URL(page.image)
  const pngPath = decodeURIComponent(image.pathname)
  const locale = page.inLanguage.startsWith("en") ? "en" : "ja"
  if (page["@type"] === "ProfilePage") {
    assert.equal(pngPath, `/og/profile/${locale}.png`)
  } else if (page["@type"] === "BlogPosting") {
    assert.match(pngPath, /^\/og\/blog\/.+\.png$/)
    postCards.add(pngPath)
  } else if (page["@type"] === "SoftwareSourceCode") {
    assert.match(pngPath, /^\/og\/projects\/.+\.png$/)
  } else {
    return
  }
  assert.match(image.search, /^\?v=[a-f0-9]{12}$/, `${relative}: card revision`)
  for (const key of ['property="og:image"', 'name="twitter:image"']) {
    assert.ok(
      html.includes(`${key} content="${image.href}"`),
      `${relative}: ${key} must match JSON-LD`,
    )
  }
  const png = await readFile(path.join(distDir, pngPath))
  if (page["@type"] === "ProfilePage") {
    // The right half contains the portrait. A missing cover leaves a flat fill.
    const { channels } = await sharp(png)
      .extract({ left: 720, top: 0, width: 480, height: 630 })
      .png()
      .toBuffer()
      .then((crop) => sharp(crop).stats())
    assert.ok(channels[0].stdev > 20, `${relative}: missing profile cover`)
  }
  assert.equal(png.readUInt32BE(16), 1200, `${relative}: card width`)
  assert.equal(png.readUInt32BE(20), 630, `${relative}: card height`)
}

for (const file of htmlFiles) {
  const html = await readFile(file, "utf8")
  const relative = path.relative(distDir, file)
  const page = getStructuredData(html, relative)
  checkMetadata(html, page, relative)
  await checkSocialCard(html, page, relative)
  assert.match(
    html,
    /<main[^>]*id="main-content"/,
    `${relative}: missing main landmark target`,
  )
  assert.match(
    html,
    /class="skip-link"[^>]*href="#main-content"/,
    `${relative}: missing skip link`,
  )
  assert.doesNotMatch(
    html,
    /cdn\.jsdelivr\.net\/npm\/medium-zoom/,
    `${relative}: medium-zoom must be self-hosted`,
  )

  assert.doesNotMatch(
    html,
    /__VITE_PRELOAD__/,
    `${relative}: unresolved script preload marker`,
  )
  if (html.includes('class="expressive-code"')) {
    const stylesheet = html.match(/href="(\/styles\/code-[a-f0-9]+\.css)"/)
    assert.ok(
      stylesheet,
      `${relative}: missing shared code CSS; clear Astro's content cache after changing Markdown plugins`,
    )
    assert.ok(
      (await stat(path.join(distDir, stylesheet[1].slice(1)))).isFile(),
      `${relative}: shared code CSS asset is missing`,
    )
  }
  const ids = [...html.matchAll(/<[^>]+\sid="([^"]+)"/g)].map(
    (match) => match[1],
  )
  assert.equal(new Set(ids).size, ids.length, `${relative}: duplicate HTML IDs`)

  /* The page policy has to name every inline script by hash, and has to be
     parsed before the first one runs. A script left out would be blocked in
     the browser and nowhere else, so the failure has to surface here. */
  const policy = html.match(
    /<meta http-equiv="content-security-policy" content="([^"]*)">/,
  )
  assert.ok(policy, `${relative}: missing the page's script policy`)
  assert.doesNotMatch(
    policy[1],
    /'unsafe-inline'/,
    `${relative}: the page policy must pin scripts by hash`,
  )
  assert.ok(
    html.indexOf(policy[0]) < html.indexOf("<script"),
    `${relative}: the policy must come before the first script`,
  )
  for (const body of inlineScripts(html)) {
    assert.ok(
      policy[1].includes(scriptHash(body)),
      `${relative}: inline script is not in the policy: ${body.slice(0, 60).trim()}…`,
    )
  }

  if (relative !== "en.html" && !relative.startsWith(`en${path.sep}`)) {
    assert.doesNotMatch(
      html,
      /aria-label="(?:Navigate to|Send email|Copy email|Subposts navigation|Current (?:post|subpost)|Parent post)/,
      `${relative}: English-only accessible label on a Japanese page`,
    )
  }

  for (const match of html.matchAll(
    /<link[^>]*rel="alternate"[^>]*hreflang="[^"]+"[^>]*href="([^"]+)"/g,
  )) {
    const alternate = new URL(match[1])
    assert.ok(
      await outputForPath(alternate.pathname),
      `${relative}: hreflang points to missing ${alternate.pathname}`,
    )
  }
}

for (const url of listed)
  assert.ok(seen.has(url), "Sitemap entry lacks a canonical page: " + url)

const directory = await readFile(path.join(distDir, "llms.txt"), "utf8")
for (const prefix of ["", "/en"]) {
  const blog = await readOutput(prefix + "/blog")
  assert.ok(!blog.includes('class="feed-actions"'))
  assert.ok(!blog.includes('href="' + prefix + "/blog/stages/"))
  const feed = readFeed(
    await readFile(path.join(distDir, prefix, "rss.xml"), "utf8"),
  )
  const pages = [blog]
  for (const name of await readdir(
    path.join(distDir, prefix, "blog/page"),
  ).catch(() => [])) {
    if (name.endsWith(".html"))
      pages.push(await readOutput(prefix + "/blog/page/" + name.slice(0, -5)))
  }
  const listing = pages.flatMap((html) =>
    [
      ...html.matchAll(
        /<h2 class="content-row-title"[^>]*>[\s\S]*?<a href="([^"]+)"/g,
      ),
    ].map((m) => new URL(m[1], "https://localhost").pathname),
  )
  assert.deepEqual(
    listing.sort(),
    feed.map((item) => item.path).sort(),
    "All archive pages must match the locale feed",
  )
  for (const item of feed) {
    const html = await readOutput(item.path)
    const data = getStructuredData(html, item.path)
    assert.equal(data["@type"], "BlogPosting")
    assert.equal(item.title, data.headline)
    assert.equal(item.guid, data.url + "/")
    assert.ok(item.creator.includes(data.author.name))
    assert.equal(item.updated, data.dateModified ?? data.datePublished)
    if (html.includes('class="post-cover"')) {
      assert.ok(item.thumbnail)
      assert.ok(
        (
          await stat(path.join(distDir, new URL(item.thumbnail).pathname))
        ).isFile(),
      )
    }
    assert.ok(directory.includes(data.url))
  }
  for (const [from, to] of [
    ["/blog/hello", (prefix || "/") + "#profile"],
    ["/projects/wasa-chat", prefix + "/blog/hello"],
    [
      "/blog/jigjp-sabera-internship",
      prefix + "/experience#jigjp-sabera-internship",
    ],
    ["/projects/hrs", "https://github.com/97kuek/HRS/pull/82"],
    ["/projects/hrs", "https://github.com/97kuek/HRS/pull/96"],
  ]) {
    const page = await readOutput(prefix + from)
    assert.ok(
      page.includes(`href="${to}"`),
      "Missing link from " + prefix + from + " to " + to,
    )
  }
  assert.ok(
    (await readOutput(prefix + "/experience")).includes(
      'id="jigjp-sabera-internship"',
    ),
  )

  const home = prefix || "/"
  const html = await readOutput(home)
  const profile = getStructuredData(html, home)
  assert.equal(profile["@type"], "ProfilePage")
  const person = profile.mainEntity
  assert.equal(person["@type"], "Person")
  assert.equal(person.url, profile.url)
  assert.equal(person["@id"], new URL("/#person", profile.url).href)
  assert.notEqual(person.name, person.alternateName)
  assert.ok(
    html.includes(`<title>${person.name} |`),
    `${home}: name must lead title`,
  )
  assert.equal(profile.isPartOf["@type"], "WebSite")
  assert.equal(profile.isPartOf.url, new URL("/", profile.url).href)
  assert.ok(
    (await stat(path.join(distDir, new URL(person.image).pathname))).isFile(),
  )
  for (const url of person.sameAs) {
    assert.match(url, /^https?:\/\//)
    assert.ok(
      html.includes(`rel="me" href="${url}"`),
      `${home}: missing profile link`,
    )
  }

  for (const [slug, expectedType] of [
    ["/blog/hello", "BlogPosting"],
    ["/blog/jigjp-sabera-internship", "BlogPosting"],
    ["/projects/wasa-chat", "SoftwareSourceCode"],
  ]) {
    const pathname = prefix + slug
    assert.ok(directory.includes(new URL(pathname, profile.url).href))
    const page = await readOutput(pathname)
    const data = getStructuredData(page, pathname)
    assert.equal(data["@type"], expectedType, `${pathname}: wrong JSON-LD type`)
    assert.equal(data.author["@id"], person["@id"])
    assert.equal(data.author.name, person.name)
    assert.ok(
      page.includes(` | ${person.name}</title>`),
      `${pathname}: author missing from title`,
    )
  }
}

// A draft has no published HTML and must not leak through an orphaned PNG.
for (const file of await readdir(path.join(distDir, "og/blog"), {
  recursive: true,
})) {
  if (file.endsWith(".png"))
    assert.ok(
      postCards.has(`/og/blog/${file}`),
      "Image for unpublished post in generated social cards",
    )
}

await readOutput("/privacy")
await readOutput("/en/privacy")
console.log(`Checked ${htmlFiles.length} generated HTML files.`)
