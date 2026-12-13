import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"

import { slug } from "github-slugger"
import { parse } from "yaml"

// Never forward Git stderr, metadata or YAML diagnostics. They can include
// unpublished paths and excerpts of unpublished text.
export function git(root, ...args) {
  return execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  })
}

function entry(file, text, legacyPublic = false) {
  const match = /^src\/content\/(blog|projects)\/(.+)\.md$/.exec(file)
  if (!match || /(?:^|\/)[._]/.test(match[2])) return
  const [, collection, stem] = match
  if (collection === "projects" && stem.endsWith("README")) return
  const header = text.match(
    /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/,
  )?.[1]
  if (!header) return
  const data = parse(header, { logLevel: "silent" })
  if (!data?.title || (data.draft !== undefined && data.draft !== false)) return
  if (collection === "blog" && data.draft !== false && !legacyPublic) return
  const lang = data.lang ?? "ja"
  if (lang !== "ja" && lang !== "en") return
  const id = stem
    .split("/")
    .map((segment) => slug(segment))
    .join("/")
    .replace(/\/index$/, "")
  const key = data.routeSlug ?? data.slug ?? id
  if (typeof key !== "string" || !key) return
  return { collection, key, lang }
}

// Work from Git blobs, never from local draft directories or an unmerged ref.
export function publishedRoutesAt(root, revision, cache = new Map()) {
  const routes = new Set()
  // Older releases published posts with a missing flag. Only trust that
  // convention when the schema in the deployed revision confirms it.
  let legacyPublic = false
  try {
    legacyPublic = /draft:\s*z\.boolean\(\)\.default\(false\)/.test(
      git(root, "show", revision + ":src/content.config.ts"),
    )
  } catch {
    /* No evidence that an implicit draft was ever published. */
  }
  const tree = git(root, "ls-tree", "-rz", revision, "--", "src/content/blog/")
  for (const row of tree.split("\0")) {
    const match = /^100\d+ blob ([a-f0-9]+)\t(.+\.md)$/.exec(row)
    if (!match) continue
    const [, object, file] = match
    const cacheKey = String(legacyPublic) + object + file
    if (!cache.has(cacheKey)) {
      cache.set(
        cacheKey,
        entry(file, git(root, "cat-file", "blob", object), legacyPublic),
      )
    }
    const post = cache.get(cacheKey)
    if (post) routes.add(`${post.lang === "en" ? "/en" : ""}/blog/${post.key}`)
  }
  return routes
}

export function translationWarnings(root, base) {
  const changed = new Set(
    git(
      root,
      "diff",
      "--no-ext-diff",
      "--name-only",
      "-z",
      "--no-renames",
      base,
      "--",
      "src/content/",
    )
      .split("\0")
      .filter(Boolean),
  )
  const untracked = git(
    root,
    "ls-files",
    "--others",
    "--exclude-standard",
    "-z",
    "--",
    "src/content/",
  )
  for (const file of untracked.split("\0")) if (file) changed.add(file)
  const files = git(root, "ls-files", "-z", "--", "src/content/") + untracked
  const pairs = new Map()
  for (const file of files.split("\0")) {
    if (!file.endsWith(".md")) continue
    const about = /^src\/content\/about(-en)?\.md$/.exec(file)
    let item
    if (about)
      item = { collection: "about", key: "about", lang: about[1] ? "en" : "ja" }
    else {
      if (!/^src\/content\/(blog|projects)\//.test(file)) continue
      let text
      try {
        text = readFileSync(`${root}/${file}`, "utf8")
      } catch {
        continue
      }
      item = entry(file, text)
    }
    if (!item) continue
    const key = item.collection + "/" + item.key
    const pair = pairs.get(key) ?? { collection: item.collection }
    pair[item.lang] = file
    pairs.set(key, pair)
  }
  const warnings = []
  for (const { collection, ja, en } of pairs.values()) {
    if (!ja || !en || changed.has(ja) === changed.has(en)) continue
    warnings.push({ collection, review: changed.has(ja) ? "en" : "ja" })
  }
  return warnings
}
