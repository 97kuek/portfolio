import { execFileSync } from "node:child_process"
import { rmSync } from "node:fs"
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises"
import { join, resolve } from "node:path"
import { preview } from "astro"
import { decodeHTML } from "entities"
import { parseDocument } from "yaml"
import { previewHtml } from "./preview-ui.mjs"
import { readFeed } from "./read-feed.mjs"

// Keep the publish predicate, the real content and the deployable dist untouched.
const output = resolve("output")
await mkdir(output, { recursive: true })
const root = await mkdtemp(join(output, "post-preview-"))
process.on("exit", () => rmSync(root, { recursive: true, force: true }))
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => process.exit(0))
await Promise.all(
  [
    "src",
    "public",
    "scripts",
    "package.json",
    "tsconfig.json",
    "astro.config.ts",
  ].map((file) => cp(file, join(root, file), { recursive: true })),
)

const blog = join(root, "src/content/blog")
for (const file of await readdir(blog, { recursive: true })) {
  if (!file.endsWith(".md")) continue
  const path = join(blog, file)
  const text = await readFile(path, "utf8")
  const match = text.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
  if (!match) continue
  const doc = parseDocument(match[1])
  if (doc.errors.length) throw doc.errors[0]
  if (doc.get("draft") === false) continue
  doc.set("draft", false)
  // A marker in this copy lets Astro resolve slugs and translations itself.
  await writeFile(
    path,
    `---\n${doc.toString()}---\n${text.slice(match[0].length)}\n\n<span hidden data-preview-draft></span>\n`,
  )
}

for (const [tool, ...args] of [
  ["astro", "build"],
  ["pagefind", "--site", "dist"],
]) {
  execFileSync(resolve("node_modules/.bin", tool), args, {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      PORTFOLIO_LOCAL_PREVIEW: "1",
      ASTRO_TELEMETRY_DISABLED: "1",
    },
  })
}
const dist = join(root, "dist")
async function articles(locale) {
  const feed = readFeed(
    await readFile(join(dist, locale === "en" ? "en" : "", "rss.xml"), "utf8"),
  )
  return Promise.all(
    feed.map(async (item) => {
      const html = await readFile(
        join(dist, decodeURI(item.path), "index.html"),
        "utf8",
      )
      return {
        path: item.path,
        locale,
        feed: item,
        draft: html.includes("data-preview-draft"),
        title: decodeHTML(
          html.match(/<title>([^<]+)<\/title>/)?.[1] ?? item.title,
        ),
        description: decodeHTML(
          html.match(/<meta name="description" content="([^"]*)"/)?.[1] ??
            item.description,
        ),
        image: html.match(/<meta property="og:image" content="([^"]*)"/)?.[1],
      }
    }),
  )
}
const entries = (await Promise.all(["ja", "en"].map(articles))).flat()
entries.sort((a, b) => Number(b.draft) - Number(a.draft))
await mkdir(join(dist, "__preview"))
await writeFile(join(dist, "__preview", "index.html"), previewHtml(entries))
const server = await preview({
  root,
  server: { host: "127.0.0.1", port: 4439 },
})
console.log(`記事プレビュー http://127.0.0.1:${server.port}/__preview`)
