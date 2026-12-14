import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import test from "node:test"
import { parse } from "yaml"

import {
  taxonomyEntries,
  getRelatedPosts,
  pairPostsWithMetadata,
} from "../src/lib/blog/archive.ts"
import { contentRoutes } from "../src/lib/content-routes.ts"
import type { Project } from "../src/lib/projects"
import { createBlogDataLoader } from "../src/lib/blog/data.ts"
import type { AuthorData, Post } from "../src/lib/blog/types"
import { calculateWordCountFromHtml } from "../src/lib/blog/word-count.ts"

const siteAuthor: AuthorData = { id: "site", name: "Site Author", links: {} }
const alice: AuthorData = { id: "alice", name: "Alice", links: {} }
const bob: AuthorData = { id: "bob", name: "Bob", links: {} }

function post(
  id: string,
  createdAt: string,
  data: Partial<Post["data"]> = {},
  html = "<p>One two three.</p>",
): Post {
  return {
    id,
    collection: "blog",
    body: "",
    data: {
      title: id,
      createdAt: new Date(createdAt),
      lang: "ja",
      tags: [],
      authors: [],
      draft: false,
      ...data,
    },
    rendered: { html },
  }
}

function loader(posts: Post[], cache = true, authors = [alice, bob]) {
  return createBlogDataLoader({
    loadPosts: async () => posts,
    loadAuthors: async () => authors.map((data) => ({ id: data.id, data })),
    siteAuthor,
    locale: "ja-JP",
    cache,
  })
}

void test("pairing posts keeps listing order and skips missing metadata", async () => {
  const first = post("first", "2026-01-01")
  const second = post("second", "2026-01-02")
  const draft = post("draft", "2026-01-03", { draft: true })
  const { metadata } = await loader([first, second, draft])()
  const entries = pairPostsWithMetadata([second, draft, first], metadata)
  assert.deepEqual(
    entries.map(({ post, meta }) => [post.id, meta.id]),
    [
      ["second", "second"],
      ["first", "first"],
    ],
  )
})

void test("published catalog excludes drafts and orders main posts and subposts", async () => {
  const entries = [
    post("series/late", "2025-01-03", { order: -10 }),
    post("old", "2024-01-01"),
    post("series/tie-b", "2025-01-02", { order: 2 }),
    post("series", "2025-01-01"),
    post("series/tie-a", "2025-01-02", { order: 1 }),
    post("series/first", "2025-01-01"),
    post("draft", "2026-01-01", { draft: true }),
    post("series/draft", "2025-01-01", { draft: true }),
    post("new-en", "2025-02-01", { lang: "en" }),
    post("series/nested/child", "2025-01-04"),
  ]
  const catalog = await loader(entries)()
  assert.deepEqual(
    catalog.posts.map(({ id }) => id),
    [
      "series/late",
      "old",
      "series/tie-b",
      "series",
      "series/tie-a",
      "series/first",
      "new-en",
      "series/nested/child",
    ],
  )
  assert.deepEqual(
    catalog.mainPosts.map(({ id }) => id),
    ["new-en", "series", "old"],
  )
  assert.deepEqual(
    catalog.subpostsByParent.get("series")?.map(({ id }) => id),
    [
      "series/first",
      "series/tie-a",
      "series/tie-b",
      "series/late",
      "series/nested/child",
    ],
  )
  assert.equal(catalog.metadata.has("draft"), false)
  assert.equal(catalog.metadata.has("series/draft"), false)
  assert.equal(catalog.metadata.get("series")?.combinedWordCount, 18)
  assert.equal(catalog.metadata.get("series")?.subpostCount, 5)
  assert.equal(catalog.metadata.get("series/late")?.combinedWordCount, null)
  assert.equal(catalog.metadata.get("series/late")?.isSubpost, true)
  assert.equal(catalog.metadata.get("old")?.hasSubposts, false)
})

void test("metadata preserves frontmatter and ordered authors with a site fallback", async () => {
  const entry = post("authored", "2025-01-01", {
    authors: [
      { collection: "people", id: "bob" },
      { collection: "people", id: "missing" },
      { collection: "people", id: "alice" },
    ],
    tags: ["astro"],
    description: "A description",
    routeSlug: "shared",
    stage: "budding",
    audience: "Readers",
  })
  const catalog = await loader([
    entry,
    post("unknown", "2025-01-01", {
      authors: [{ collection: "people", id: "missing" }],
    }),
    post("no-authors", "2025-01-01"),
    post("no-rendered", "2025-01-01", {}, ""),
  ])()
  assert.deepEqual(catalog.metadata.get("authored"), {
    ...entry.data,
    id: "authored",
    authors: [bob, alice],
    wordCount: 3,
    combinedWordCount: null,
    isSubpost: false,
    subpostCount: 0,
    hasSubposts: false,
  })
  assert.deepEqual(catalog.metadata.get("unknown")?.authors, [siteAuthor])
  assert.deepEqual(catalog.metadata.get("no-authors")?.authors, [siteAuthor])
  assert.equal(catalog.metadata.get("no-rendered")?.wordCount, 0)
})

void test("build requests share concurrent loads and overlapping metadata", async () => {
  let postLoads = 0
  let authorLoads = 0
  const load = createBlogDataLoader({
    loadPosts: async () => {
      postLoads++
      return [post("one", "2025-01-01"), post("two", "2025-01-02")]
    },
    loadAuthors: async () => {
      authorLoads++
      return []
    },
    siteAuthor,
    locale: "ja-JP",
    cache: true,
  })
  const [first, second] = await Promise.all([load(), load()])
  const third = await load()
  assert.equal(first.metadata.get("one"), second.metadata.get("one"))
  assert.equal(second.metadata.get("two"), third.metadata.get("two"))
  assert.equal(postLoads, 1)
  assert.equal(authorLoads, 1)
})

void test("development requests see changed posts and authors without a persistent cache", async () => {
  let entries = [
    post("before", "2025-01-01", {
      authors: [{ collection: "people", id: "alice" }],
    }),
  ]
  let author = alice
  const load = createBlogDataLoader({
    loadPosts: async () => entries,
    loadAuthors: async () => [{ id: "alice", data: author }],
    siteAuthor,
    locale: "ja-JP",
    cache: false,
  })
  const first = await load()
  entries = [
    post("after", "2025-01-02", {
      authors: [{ collection: "people", id: "alice" }],
    }),
  ]
  author = { ...alice, name: "Edited Alice" }
  const second = await load()
  assert.deepEqual(
    first.posts.map(({ id }) => id),
    ["before"],
  )
  assert.deepEqual(
    second.posts.map(({ id }) => id),
    ["after"],
  )
  assert.equal(second.metadata.get("after")?.authors[0].name, "Edited Alice")
  assert.equal(second.metadata.has("before"), false)
})

void test("word counts ignore code, styles, scripts and math", () => {
  const html = `<p>One two three.</p>
<style>ignored words</style><script>ignored words</script>
<pre><code>ignored words</code></pre><code>ignored</code>
<math-inline>ignored</math-inline><math-display>ignored</math-display>
<math><mi>ignored</mi></math> $$ignored words$$ $ignored$`
  assert.equal(calculateWordCountFromHtml(html, "ja-JP"), 3)
  assert.equal(calculateWordCountFromHtml(undefined, "ja-JP"), 0)
})

void test("word counts retain multilingual fallback when the segmenter cannot initialize", () => {
  assert.equal(
    calculateWordCountFromHtml(
      "<p>Hello 日本語 العربية русский עברית</p>",
      "invalid_locale",
    ),
    7,
  )
})

void test("archives index published main posts in their own language, newest first", async () => {
  const { archives } = await loader([
    post("one", "2025-01-01", { tags: ["astro", "学習"], stage: "seedling" }),
    post("two", "2025-01-02", { tags: ["astro"], stage: "seedling" }),
    post("two/child", "2025-01-03", { tags: ["child"], stage: "budding" }),
    post("draft", "2025-01-04", { tags: ["secret"], draft: true }),
    post("one-en", "2025-01-01", { tags: ["astro"], lang: "en" }),
  ])()
  assert.deepEqual(taxonomyEntries(archives.ja.tag), [
    { value: "astro", count: 2 },
    { value: "学習", count: 1 },
  ])
  assert.deepEqual(taxonomyEntries(archives.en.tag), [
    { value: "astro", count: 1 },
  ])
  assert.deepEqual(
    archives.ja.tag.get("astro")?.map(({ id }) => id),
    ["two", "one"],
  )
  assert.deepEqual(archives.ja.stage.get("seedling"), archives.ja.posts)
  assert.equal(archives.ja.stage.has("budding"), false)
  assert.equal(archives.en.stage.size, 0)
})

void test("dynamic pages share slugs, skip empty project details and paginate per language", async () => {
  const blog = await loader([
    post("one", "2025-01-01", { tags: ["学習"], stage: "budding" }),
    post("one/child", "2025-01-01"),
    post("one-en", "2025-01-01", { lang: "en", routeSlug: "one" }),
    post("two", "2025-01-02"),
    post("draft", "2025-01-03", { draft: true }),
  ])()
  const project: Project = {
    id: "work",
    collection: "projects",
    data: {
      title: "Work",
      lang: "ja",
      selected: false,
      skills: [],
      types: [],
      programmingLanguages: [],
    },
    body: "About this project",
  }
  const projects = [
    project,
    { ...project, id: "link-only", body: "  \n " },
    {
      ...project,
      id: "work-en",
      data: { ...project.data, lang: "en" as const, routeSlug: "work" },
    },
  ]
  const ja = contentRoutes("ja", blog, projects, 1)
  const en = contentRoutes("en", blog, projects, 1)
  assert.deepEqual(ja.project, [{ params: { id: "work" }, props: { project } }])
  assert.deepEqual(en.project, [
    { params: { id: "work" }, props: { project: projects[2] } },
  ])
  assert.deepEqual(
    ja.post.map(({ params }) => params.id),
    ["one", "one/child", "two"],
  )
  assert.deepEqual(
    en.post.map(({ params }) => params.id),
    ["one"],
  )
  assert.deepEqual(ja.page, [{ params: { page: "2" }, props: { page: 2 } }])
  assert.deepEqual(ja.tag, [
    { params: { tag: "学習" }, props: { kind: "tag", value: "学習" } },
  ])
  assert.deepEqual(ja.stage, [
    {
      params: { stage: "budding" },
      props: { kind: "stage", value: "budding" },
    },
  ])
  assert.deepEqual(en.page, [])
  assert.deepEqual(en.tag, [])
  assert.deepEqual(en.stage, [])
})

void test("publishing requires an explicit false flag", async () => {
  const omitted = post("omitted", "2026-01-01", { draft: undefined })
  const published = post("published", "2026-01-01")
  const result = await loader([omitted, published])()
  assert.deepEqual(result.posts, [published])
  assert.ok(!result.metadata.has(omitted.id))
})
void test("recommendations require shared tags and rank overlap before date", () => {
  const current = post("current", "2026-02-01", { tags: ["a", "b"] })
  const first = post("old", "2026-01-01", { tags: ["a", "b"] })
  const second = post("new", "2026-01-02", { tags: ["a"] })
  const unrelated = post("unrelated", "2026-01-03", { tags: ["c"] })
  assert.deepEqual(getRelatedPosts(current, [unrelated, second, first], 3), [
    first,
    second,
  ])
  assert.deepEqual(getRelatedPosts(current, [unrelated], 3), [])
})

void test("blog posts use CMS tags consistently across translations", () => {
  const cms = parse(readFileSync(".pages.yml", "utf8"))
  const blog = cms.content.find(({ name }: { name: string }) => name === "blog")
  const tags = blog.fields.find(({ name }: { name: string }) => name === "tags")
  assert.equal(tags.type, "select")
  const allowed = new Set(tags.options.values)
  const translations = new Map<string, string[]>()
  for (const file of readdirSync("src/content/blog", {
    recursive: true,
    encoding: "utf8",
  })) {
    if (!file.endsWith(".md")) continue
    const source = readFileSync(join("src/content/blog", file), "utf8")
    const header = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)
    assert.ok(header, file)
    const post = parse(header[1])
    const values = post.tags ?? []
    assert.ok(Array.isArray(values), file)
    assert.equal(new Set(values).size, values.length, file + ": duplicate tag")
    for (const value of values)
      assert.ok(allowed.has(value), file + ": unknown tag " + value)
    if (!post.routeSlug || post.draft !== false) continue
    const other = translations.get(post.routeSlug)
    if (other)
      assert.deepEqual(values, other, file + ": translation tags differ")
    translations.set(post.routeSlug, values)
  }
})
