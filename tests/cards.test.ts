import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import test from "node:test"

import sharp from "sharp"

import { publicAddress, requestPublic } from "../scripts/public-fetch.mjs"
import { entryNavigation } from "../src/lib/entry-navigation.ts"
import { createCardLoader } from "../src/lib/external-card.ts"

void test("article cards take priority over chronological and related links", () => {
  const site = "https://example.org"
  const posts = ["new", "current", "old", "another", "unseen"].map((id) => ({
    id,
    collection: "blog",
    data: { routeSlug: id },
    rendered: { html: "" },
  }))
  posts[1].rendered.html = [
    site + "/blog/new/?query=1#top",
    site + "/blog/another",
    "https://other.org/blog/old",
  ]
    .map((url) => `<p><a href="${url}">${url}</a></p>`)
    .join("")
  const { older, newer, remaining } = entryNavigation(posts[1], posts, site)
  assert.equal(older, posts[2])
  assert.equal(newer, undefined)
  assert.deepEqual(remaining, [posts[4]])
})

void test("preview requests exclude credentials, internal destinations and nonstandard ports", async () => {
  for (const address of [
    "10.0.0.1",
    "169.254.169.254",
    "127.0.0.1",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::1",
    "fe80::1",
  ])
    assert.equal(publicAddress(address), false)
  for (const url of [
    "file:///etc/hosts",
    "http://localhost",
    "https://[::1]/",
    "https://127.1/",
    "https://name@example.org",
    "https://example.org:3000",
  ])
    await assert.rejects(requestPublic(url), /public HTTP/)
})

void test("previews resolve metadata against redirects, resize locally and survive offline builds", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "portfolio-cards-"))
  t.after(() => rm(directory, { recursive: true, force: true }))
  const png = await sharp({
    create: { width: 48, height: 32, channels: 3, background: "red" },
  })
    .png()
    .toBuffer()
  const calls: string[] = []
  const first = createCardLoader(directory, async (url, image) => {
    calls.push(url.href)
    return image
      ? { url, data: png }
      : {
          url: new URL("https://example.org/page/"),
          data: Buffer.from(
            '<head><title>Ignored</title><meta property="og:title" content="A &amp; B"><meta name="description" content="説明"><meta property="og:image" content="./photo.png"></head>',
          ),
        }
  })
  const url = new URL("https://example.org/old#top")
  const [card, other] = await Promise.all([
    first(url),
    first(new URL("/old#end", url)),
  ])
  assert.deepEqual(calls, [
    "https://example.org/old",
    "https://example.org/page/photo.png",
  ])
  assert.equal(card, other)
  assert.equal(card?.title, "A & B")
  assert.equal(card.description, "説明")
  assert.ok(card.thumbnail)
  assert.ok(card.thumbnail.startsWith("data:image/webp;base64,"))
  const meta = await sharp(
    Buffer.from(card.thumbnail.split(",")[1], "base64"),
  ).metadata()
  assert.deepEqual([meta.width, meta.height], [224, 144])
  const offline = createCardLoader(directory, async () => {
    throw new Error("offline")
  })
  assert.deepEqual(await offline(url), card)
  assert.equal(await offline(new URL("/missing", url)), undefined)
  const text = createCardLoader(directory, async (url, image) => {
    if (image) throw new Error("invalid image")
    return {
      url,
      data: Buffer.from(
        '<title>Title</title><meta property="og:image" content="/missing">',
      ),
    }
  })
  assert.equal((await text(new URL("/text", url)))?.title, "Title")
})
