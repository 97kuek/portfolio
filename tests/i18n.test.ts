import assert from "node:assert/strict"
import test from "node:test"

import { translatedHeadingPairs } from "../src/lib/content-locale.ts"
import {
  getOtherLocale,
  getSiteLocale,
  localizedPath,
  normalizePath,
  stripLocalePrefix,
  translatedPathFromAvailable,
} from "../src/lib/i18n.ts"

const availablePaths = new Set([
  "/",
  "/en",
  "/blog/hello",
  "/en/blog/hello",
  "/blog/tags/astro",
  "/en/blog/tags/astro",
  "/projects/japanese-only",
])

void test("locale helpers handle the default and prefixed routes", () => {
  assert.equal(getOtherLocale("ja"), "en")
  assert.equal(getOtherLocale("en"), "ja")
  assert.equal(getSiteLocale("/"), "ja")
  assert.equal(getSiteLocale("/en/projects"), "en")
  assert.equal(stripLocalePrefix("/en/blog/hello"), "/blog/hello")
  assert.equal(localizedPath("/projects", "en"), "/en/projects")
})

void test("translations preserve sections only when the outlines align", () => {
  const ja = [
    { depth: 2, slug: "はじめに" },
    { depth: 3, slug: "例" },
    { depth: 2, slug: "まとめ" },
  ]
  const en = [
    { depth: 2, slug: "intro" },
    { depth: 3, slug: "example" },
    { depth: 2, slug: "summary" },
  ]
  assert.deepEqual(translatedHeadingPairs(ja, en), [
    ["はじめに", "intro"],
    ["例", "example"],
    ["まとめ", "summary"],
  ])
  assert.deepEqual(translatedHeadingPairs([en[0], en[2]], ja), [
    ["intro", "はじめに"],
    ["summary", "まとめ"],
  ])
  assert.equal(translatedHeadingPairs(ja, en.slice(0, 2)), undefined)
  assert.equal(translatedHeadingPairs([], []), undefined)
})

void test("translation lookup returns only an exact generated counterpart", () => {
  assert.equal(
    translatedPathFromAvailable("/blog/hello", availablePaths),
    "/en/blog/hello",
  )
  assert.equal(
    translatedPathFromAvailable("/en/blog/hello/", availablePaths),
    "/blog/hello",
  )
  assert.equal(
    translatedPathFromAvailable("/blog/tags/astro", availablePaths),
    "/en/blog/tags/astro",
  )
  assert.equal(
    translatedPathFromAvailable("/projects/japanese-only", availablePaths),
    null,
  )
})

void test("encoded Japanese paths find the generated translation", () => {
  const paths = new Set(["/blog/tags/学習", "/en/blog/tags/学習"])
  assert.equal(
    translatedPathFromAvailable("/blog/tags/%E5%AD%A6%E7%BF%92/", paths),
    "/en/blog/tags/学習",
  )
  assert.equal(normalizePath("/blog/tags/bad%tag/"), "/blog/tags/bad%tag")
  assert.equal(normalizePath("/blog/tags/a%2Fb/"), "/blog/tags/a%2Fb")
})
