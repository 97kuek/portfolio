import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { Readable } from "node:stream"
import test from "node:test"
import { fileURLToPath } from "node:url"

import { git, translationWarnings } from "../scripts/content-history.mjs"
import { deployedPosts, retiredPosts } from "../scripts/deployed-posts.mjs"
import { unusedImages } from "../scripts/output-images.mjs"
import { collectLinks } from "../scripts/site-links.mjs"
import {
  checkRetiredPost,
  checkSitemaps,
  externalStatus,
  isRemoved,
} from "../scripts/public-checks.mjs"

async function fixture(t, files) {
  const root = await mkdtemp(path.join(tmpdir(), "portfolio-links-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(root, file)
    await mkdir(path.dirname(target), { recursive: true })
    await writeFile(target, text)
  }
  return root
}

void test("resolve same-page and cross-page links, including encoded fragments", async (t) => {
  const root = await fixture(t, {
    "index.html": `<link rel="canonical" href="https://example.org/">
       <a href="/en/notes#%E4%BE%8B">Japanese</a>
       <a href="/en/notes?q=1#ok">query</a>
       <a href="/en/notes#missing">missing anchor</a>
       <a href="/en">an empty directory does not count</a>
       <a href="#absent">broken</a>
       <a href="https://example.org/en/notes#ok">absolute</a>
       <a href="https://example.com/news?a=1&amp;b=2#heading">outside</a>
       <a href="https://x.com/intent/tweet?text=test">share</a>
       <script>const example = '<a href="/hidden">';</script>`,
    "en/notes.html": `<h1 id="例">Example</h1><p id='ok'></p>
       <a href='#ok'>local</a><a href="../#top">home</a>
       <a href="https://example.com/news?a=1&amp;b=2">outside</a>`,
  })
  const { broken, external, routes } = await collectLinks(root)
  assert.deepEqual(routes, new Set(["/", "/en/notes"]))
  assert.deepEqual(
    new Set(broken.map(({ href }) => href)),
    new Set(["#absent", "/en", "/en/notes#missing"]),
  )
  assert.deepEqual([...external.keys()], ["https://example.com/news?a=1&b=2"])
})

void test("unused asset checks preserve responsive, CSS, script and RSS-only images", async (t) => {
  const root = await fixture(t, {
    "index.html": '<img srcset="/_astro/one.webp 1x, /_astro/two.webp 2x">',
    "en/rss.xml":
      '<media:thumbnail url="https://example.org/_astro/feed.jpg"/>',
    "_astro/site.css": "body {background: url(bg.png)}",
    "_astro/viewer.js": 'const image = "full.avif"',
    "_astro/one.webp": "",
    "_astro/two.webp": "",
    "_astro/feed.jpg": "",
    "_astro/bg.png": "",
    "_astro/full.avif": "",
    "_astro/orphan.png": "",
    "img/manual.png": "",
  })
  assert.deepEqual(await unusedImages(root), [
    path.join(root, "_astro/orphan.png"),
  ])
})

void test("GET confirms a broken external link without treating access limits as a missing page", async () => {
  const probe = (status) =>
    externalStatus("https://example.org/", async (_, { method }) => ({
      statusCode: method === "HEAD" ? 405 : status,
      destroy() {},
    }))
  assert.equal((await probe(200)).type, "ok")
  assert.equal((await probe(404)).type, "failed")
  assert.equal((await probe(403)).type, "restricted")
  assert.equal((await probe(429)).type, "restricted")
})

void test("a noindex 404 page can be served as 200 but cached article markup is never accepted", () => {
  const page =
    '<meta name="robots" content="noindex, nofollow"><main><h1>404</h1></main>'
  assert.ok(isRemoved(404, ""))
  assert.ok(isRemoved(410, "Gone"))
  assert.ok(isRemoved(200, page))
  const placeholder =
    '<meta name="robots" content="noindex"><title>404</title><a href="/blog">Back to blog</a>'
  assert.ok(isRemoved(200, placeholder))
  assert.ok(!isRemoved(200, placeholder + "<p>Old text</p>"))
  assert.ok(isRemoved(404, page + "<prose-content>Not found</prose-content>"))
  assert.ok(
    !isRemoved(
      200,
      page + "<prose-content data-article-body>Old text</prose-content>",
    ),
  )
  assert.ok(!isRemoved(200, "<h1>404</h1>"))
  assert.ok(!isRemoved(404, "<main><h1>Old article</h1><p>Old text</p></main>"))
  assert.ok(!isRemoved(200, page + "<article>Old text</article>"))
  assert.ok(
    !isRemoved(
      404,
      page +
        '<script type="application/ld+json">{"@type":"BlogPosting"}</script>',
    ),
  )
  assert.ok(!isRemoved(503, page))
})

void test("the removal probe only accepts explicit same-origin blog routes", async () => {
  let calls = 0
  async function request(url) {
    calls++
    return Object.assign(Readable.from([Buffer.from("Gone")]), {
      statusCode: 410,
      responseUrl: url,
    })
  }
  const probe = (route) =>
    checkRetiredPost("https://example.org", route, request)
  assert.ok(await probe("/en/blog/example"))
  assert.ok(await probe("/blog/例"))
  assert.ok(!(await probe("//other.example/blog/example")))
  assert.ok(!(await probe("/blog/../profile")))
  assert.ok(!(await probe("/blog/example?query=1")))
  assert.equal(calls, 2)
})

function snapshot(root) {
  git(root, "add", "--all")
  return git(root, "write-tree").trim()
}

const post = (metadata = "") =>
  `---\ntitle: Test\n${metadata.includes("draft:") ? "" : "draft: false\n"}${metadata}\n---\nExample\n`

void test("only production deployments on main supply retired routes", async (t) => {
  const root = await fixture(t, {
    "src/content/blog/example.md": post(),
    "src/content/blog/translation.md": post("routeSlug: example\nlang: en"),
    "src/content/blog/implicit.md": "---\ntitle: Private\n---\n",
    "src/content/blog/never-public.md": post("draft: true"),
    "src/content/blog/current.md": post("draft: false"),
  })
  git(root, "init", "--quiet")
  const deployed = snapshot(root)
  await writeFile(path.join(root, "src/content/blog/skipped.md"), post())
  const skipped = snapshot(root)
  const calls = []
  function api(endpoint) {
    calls.push(endpoint)
    if (endpoint.startsWith("workflows/"))
      return `${"a".repeat(40)}\t123\n${skipped}\t456\n${deployed}\t789`
    return endpoint.startsWith("runs/789/") ? "success" : ""
  }
  const retired = deployedPosts(
    root,
    new Set(["/blog/current"]),
    api,
    new Set([deployed, skipped]),
  )
  assert.deepEqual(retired, ["/blog/example", "/en/blog/example"])
  assert.equal(calls.length, 3)
  assert.deepEqual(deployedPosts(root, new Set(), api, new Set()), [])
  assert.equal(calls.length, 3)
})

void test("manual withdrawals remain available when history is missing", async (t) => {
  const root = await fixture(t, {})
  const manual = ["/blog/one", "/blog/one", "/en/blog/two", "/blog/active"]
  assert.deepEqual(retiredPosts(new Set(["/blog/active"]), manual, {}), [
    "/blog/one",
    "/en/blog/two",
  ])
  const cli = fileURLToPath(
    new URL("../scripts/check-translations.mjs", import.meta.url),
  )
  execFileSync(process.execPath, [cli], { cwd: root, stdio: "pipe" })
})

void test("translation warnings compare published pairs by shared route without emitting paths", async (t) => {
  const root = await fixture(t, {
    "src/content/about.md": "日本語",
    "src/content/about-en.md": "English",
    "src/content/blog/example.md": post(),
    "src/content/blog/other.md": post("routeSlug: example\nlang: en"),
    "src/content/blog/solo.md": post(),
    "src/content/blog/solo-en.md": post(
      "routeSlug: solo\nlang: en\ndraft: true",
    ),
    "src/content/projects/work.md": post(),
  })
  git(root, "init", "--quiet")
  const base = snapshot(root)
  const update = (file, text = post() + "change") =>
    writeFile(path.join(root, "src/content", file), text)
  await Promise.all([
    update("blog/example.md"),
    update("blog/solo.md"),
    update("about-en.md", "Updated"),
    update("projects/work-en.md", post("routeSlug: work\nlang: en")),
  ])
  assert.deepEqual(translationWarnings(root, base), [
    { collection: "about", review: "ja" },
    { collection: "blog", review: "en" },
    { collection: "projects", review: "ja" },
  ])
  await Promise.all([
    update("blog/other.md", post("routeSlug: example\nlang: en") + "changed"),
    update("about.md", "更新"),
    update("projects/work.md"),
  ])
  assert.deepEqual(translationWarnings(root, base), [])
})

void test("check published robots and sitemap index including single-file maps", async () => {
  const origin = "https://example.org"
  const files = new Map([
    ["/robots.txt", "Sitemap: " + origin + "/sitemap-index.xml"],
    [
      "/sitemap-index.xml",
      `<sitemapindex><sitemap><loc>${origin}/sitemap-0.xml</loc></sitemap></sitemapindex>`,
    ],
    ["/sitemap-0.xml", `<urlset><url><loc>${origin}/</loc></url></urlset>`],
  ])
  const request = async (url) =>
    Object.assign(Readable.from([Buffer.from(files.get(url.pathname))]), {
      statusCode: 200,
      responseUrl: url,
    })
  assert.equal(await checkSitemaps(origin, request), 1)
  files.set("/sitemap-0.xml", "<html>404</html>")
  await assert.rejects(checkSitemaps(origin, request), /Empty sitemap/)
  files.set(
    "/sitemap-index.xml",
    "<sitemapindex><sitemap><loc>https://other.example/map</loc></sitemap></sitemapindex>",
  )
  await assert.rejects(checkSitemaps(origin, request), /origin/)
})
