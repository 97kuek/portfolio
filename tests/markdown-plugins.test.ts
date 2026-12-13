import { splitLinkCards } from "../src/lib/link-cards.ts"
import assert from "node:assert/strict"
import test from "node:test"
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri"
import { defineHastPlugin, markdownToHtml } from "satteri"

import { calloutDirective } from "../src/lib/callout.ts"
import { resolveIcon } from "../src/lib/icons.ts"
import {
  PROFILE_ICON_MAP,
  PROJECT_LINK_TYPES,
  SEMANTIC_ICONS,
} from "../src/icon.config.ts"
import { collapseCjkLineBreaks } from "../src/plugins/satteri-cjk-line-breaks.ts"
import { imageFigures } from "../src/plugins/satteri-image-figures.ts"
import { youtubeEmbed } from "../src/plugins/satteri-youtube.ts"
import { toggleDirective } from "../src/plugins/satteri-toggle.ts"
import { externalLinks } from "../src/lib/external-links.ts"
import { headingPlugins } from "../src/lib/heading-anchors.ts"
import { temmlMath } from "../src/lib/math.ts"
import { normalizeHeadings } from "../src/plugins/satteri-normalize-headings.ts"
import { satteriSidenotes } from "../src/plugins/satteri-sidenotes.ts"

void test("all configured icons resolve from the installed sets", () => {
  const icons = [
    ...Object.keys(SEMANTIC_ICONS),
    ...Object.values(PROFILE_ICON_MAP).map(({ iconName }) => iconName),
    ...Object.values(PROJECT_LINK_TYPES).map(({ iconName }) => iconName),
  ]
  for (const name of icons) assert.ok(resolveIcon(name).body, name)
})

void test("sidenote state resets between documents", async () => {
  const hastPlugins = satteriSidenotes()
  const first = await markdownToHtml("First.[^note]\n\n[^note]: First note.", {
    hastPlugins,
  })
  const second = await markdownToHtml(
    "Second.[^note]\n\n[^note]: Second note.",
    { hastPlugins },
  )

  assert.match(first.html, /id="sn-1"/)
  assert.match(second.html, /id="sn-1"/)
  assert.doesNotMatch(second.html, /id="sn-2"/)
  assert.match(second.html, /Second note/)
  assert.doesNotMatch(second.html, /First note/)
})

void test("repeated references receive unique controls and backrefs", async () => {
  const { html } = await markdownToHtml(
    "First.[^note] Second.[^note]\n\n[^note]: Shared note.",
    { hastPlugins: satteriSidenotes() },
  )
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1])

  assert.match(html, /id="sn-1"/)
  assert.match(html, /id="sn-1-2"/)
  assert.match(html, /href="#snref-1"/)
  assert.match(html, /href="#snref-1-2"/)
  assert.equal(new Set(ids).size, ids.length)
})

void test("footnote label stays accessible without entering the heading outline", async () => {
  const { html } = await markdownToHtml("Text.[^note]\n\n[^note]: Note.", {
    fileURL: new URL("file:///content/blog/notes-en.md"),
    hastPlugins: [...satteriSidenotes(), ...headingPlugins],
  })

  assert.match(
    html,
    /<div class="sr-only" id="footnote-label">Footnotes<\/div>/,
  )
  assert.doesNotMatch(html, /<h2[^>]*id="footnote-label"/)
  assert.doesNotMatch(html, /href="#footnote-label"/)
})

void test("footnote labels follow each document's language", async () => {
  const hastPlugins = satteriSidenotes()
  for (const [filename, heading, backref] of [
    ["notes.md", "脚注", "参照1に戻る"],
    ["notes-en.md", "Footnotes", "Back to reference 1"],
  ]) {
    const { html } = await markdownToHtml("Text.[^note]\n\n[^note]: Note.", {
      fileURL: new URL(`file:///content/blog/${filename}`),
      hastPlugins,
    })
    assert.ok(html.includes(`id="footnote-label">${heading}</div>`))
    assert.ok(html.includes(`aria-label="${backref}"`))
  }
})

void test("the configured Satteri feature pipeline composes correctly", async () => {
  const markdown = [
    "# Heading",
    "",
    "An [external link](https://example.com), a [[/projects|wikilink]], and a note.[^note]",
    "",
    ":::note[Callout]",
    "Callout body.",
    ":::",
    "",
    "$$",
    "x^2",
    "$$",
    "",
    "[^note]: Footnote body.",
  ].join("\n")
  const { html } = await markdownToHtml(markdown, {
    features: { directive: true, math: true, wikilinks: true },
    mdastPlugins: [normalizeHeadings, calloutDirective, temmlMath],
    hastPlugins: [externalLinks, ...satteriSidenotes(), ...headingPlugins],
  })

  assert.match(html, /<h2 id="heading">/)
  assert.match(html, /target="_blank"/)
  assert.match(html, /href="\/projects"/)
  assert.match(html, /<details data-callout="note" open>/)
  assert.match(html, /<math-display>/)
  assert.match(html, /class="sidenote"/)
})

void test("repeated headings are numbered only within the same page", () => {
  for (const project of ["hrs", "wasa-chat"]) {
    const { html } = markdownToHtml("## Overview\n\n## Overview", {
      hastPlugins: headingPlugins,
      fileURL: new URL(`file:///content/projects/${project}.md`),
    })
    assert.match(html, /href="#overview"/)
    assert.match(html, /id="overview"/)
    assert.match(html, /id="overview-1"/)
  }
})

void test("subpost heading namespaces reset for every document", () => {
  const hastPlugins = headingPlugins
  const first = markdownToHtml("## Repeated\n\n## Repeated", {
    hastPlugins,
    fileURL: new URL("file:///content/blog/series/first.md"),
  })
  const second = markdownToHtml("## Repeated", {
    hastPlugins,
    fileURL: new URL("file:///content/blog/series/second.md"),
  })

  assert.match(first.html, /id="first-repeated"/)
  assert.match(first.html, /id="first-repeated-1"/)
  assert.match(second.html, /id="second-repeated"/)
  assert.doesNotMatch(second.html, /id="second-repeated-1"/)
})

void test("a wrapped Japanese paragraph loses the space its line break implies", () => {
  const { html } = markdownToHtml(
    "早稲田大学で情報通信を学びながら、\n機械学習の応用に取り組んでいます。",
    { mdastPlugins: [collapseCjkLineBreaks] },
  )

  assert.match(html, /学びながら、機械学習/)
  assert.doesNotMatch(html, /、\s+機械/)
})

void test("a line break beside Latin text keeps its space", () => {
  const { html } = markdownToHtml(
    "Machine learning and\nsoftware development.\n\nPyTorch\nと機械学習。",
    { mdastPlugins: [collapseCjkLineBreaks] },
  )

  assert.match(html, /and\s+software/)
  assert.match(html, /PyTorch\s+と機械学習/)
})

void test("a line break across an inline element is collapsed too", () => {
  const { html } = markdownToHtml(
    "**AIエンジニア**\nとして働いています。\n\n設計と\n**実装**を担当。",
    { mdastPlugins: [collapseCjkLineBreaks] },
  )

  assert.match(html, /<\/strong>として/)
  assert.match(html, /設計と<strong>/)
})

void test("a standalone image becomes a figure with its alt text as caption", () => {
  const { html } = markdownToHtml("![滑走路の機体](/photo.jpg)", {
    hastPlugins: [imageFigures],
  })

  assert.match(html, /<figure><img src="\/photo.jpg" alt=""/)
  assert.match(html, /<figcaption>滑走路の機体<\/figcaption>/)
})

void test("standalone article photos use the prose width when choosing responsive candidates", () => {
  const { html } = markdownToHtml("![滑走路の機体](/photo.jpg)", {
    hastPlugins: [imageFigures],
  })

  assert.match(html, /sizes="\(min-width: 44rem\) 42rem, calc\(100vw - 2rem\)"/)
})

void test("article image sizes survive Astro's image marker for local asset processing", async () => {
  const processor = await createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    hastPlugins: [imageFigures],
  })
  const { code } = await processor.render(
    "![滑走路の機体](../../assets/photos/wasa-test-flight.jpg)",
  )
  const marker = code.match(/__ASTRO_IMAGE_="([^"]+)"/)
  assert.ok(marker)
  const properties = JSON.parse(marker[1].replaceAll("&quot;", '"'))

  assert.equal(properties.sizes, "(min-width: 44rem) 42rem, calc(100vw - 2rem)")
  assert.equal(properties.src, "../../assets/photos/wasa-test-flight.jpg")
  assert.equal(properties.alt, "")
  assert.match(code, /<figcaption>滑走路の機体<\/figcaption>/)
})

void test("custom image sizing and high resolution candidates are preserved", () => {
  for (const properties of [
    { sizes: "24px", srcSet: "/small.jpg 24w, /original.jpg 2400w" },
    { width: 24 },
    { height: 24 },
  ]) {
    const { html } = markdownToHtml("![An icon](/icon.jpg)", {
      hastPlugins: [
        defineHastPlugin({
          name: "custom-image-sizing",
          element: {
            filter: ["img"],
            visit(node, ctx) {
              for (const [key, value] of Object.entries(properties))
                ctx.setProperty(node, key, value)
            },
          },
        }),
        imageFigures,
      ],
    })

    assert.doesNotMatch(html, /42rem/)
    if (properties.sizes) {
      assert.match(html, /sizes="24px"/)
      assert.match(html, /srcset="\/small.jpg 24w, \/original.jpg 2400w"/)
    } else {
      assert.doesNotMatch(html, /sizes=/)
      assert.match(html, /(?:width|height)="24"/)
    }
  }
})

void test("images without alt text, and images inside a sentence, are left alone", () => {
  const { html } = markdownToHtml(
    "![](/bare.jpg)\n\nSee ![a chart](/chart.jpg) here.",
    { hastPlugins: [imageFigures] },
  )

  assert.doesNotMatch(html, /<figure>/)
  assert.match(html, /See <img src="\/chart.jpg" alt="a chart"> here/)
})

void test("YouTube directives embed a titled, lazy player without autoplay", () => {
  const { html } = markdownToHtml(
    '::youtube[OpenAI公式：Dotsの紹介]{id="uXspbC2srEQ"}',
    { features: { directive: true }, mdastPlugins: [youtubeEmbed] },
  )
  assert.match(html, /<figure class="video-embed"><iframe/)
  assert.match(
    html,
    /src="https:\/\/www.youtube-nocookie.com\/embed\/uXspbC2srEQ\?playsinline=1"/,
  )
  assert.match(html, /title="OpenAI公式：Dotsの紹介"/)
  assert.match(html, /loading="lazy"/)
  assert.match(html, /referrerpolicy="strict-origin-when-cross-origin"/)
  assert.match(html, /allowfullscreen/)
  assert.match(html, /<figcaption>OpenAI公式：Dotsの紹介<\/figcaption>/)
  assert.doesNotMatch(html, /autoplay|<script/)
})

void test("YouTube directives reject arbitrary URLs and missing titles", () => {
  for (const markdown of [
    '::youtube[Video]{id="https://example.com/embed"}',
    '::youtube[Video]{id="uXspbC2srEQ?autoplay=1"}',
    "::youtube[Video]",
    '::youtube[]{id="uXspbC2srEQ"}',
  ]) {
    assert.throws(
      () =>
        markdownToHtml(markdown, {
          features: { directive: true },
          mdastPlugins: [youtubeEmbed],
        }),
      /YouTube embeds require/,
    )
  }
})

void test("a toggle directive becomes a closed details with its label as summary", () => {
  const { html } = markdownToHtml(
    ":::toggle[実験の**詳細**ログ]\n- 一つ目\n- 二つ目\n:::",
    { features: { directive: true }, mdastPlugins: [toggleDirective] },
  )

  assert.match(
    html,
    /^<details data-toggle="" data-disclosure="" data-disclosure-rotation="quarter"><summary>/,
  )
  assert.match(
    html,
    /<span data-disclosure-chevron=""><svg\b[^>]*\baria-hidden="true"/,
  )
  assert.match(html, /<span>実験の詳細ログ<\/span><\/summary>/)
  assert.match(html, /<li>二つ目<\/li>/)
})

void test("a toggle opens with the open attribute and requires a summary", () => {
  const options = {
    features: { directive: true },
    mdastPlugins: [toggleDirective],
  }
  const { html } = markdownToHtml(":::toggle[Open]{open}\nBody.\n:::", options)

  assert.match(html, /data-disclosure-rotation="quarter" open>/)
  assert.throws(() => markdownToHtml(":::toggle\nBody.\n:::", options))
})

void test("only a standalone bare web URL becomes a link card", () => {
  const { html } = markdownToHtml(
    [
      "https://example.com/path?a=1&b=2#part",
      "https://97kuek.pages.dev/blog/hello",
      "[read more](https://example.org)",
      "see https://example.com",
      "`https://example.com`",
    ].join("\n\n"),
    { hastPlugins: [externalLinks] },
  )
  const parts = splitLinkCards(html)
  assert.deepEqual(
    parts.filter((part) => part instanceof URL).map((url) => url.href),
    [
      "https://example.com/path?a=1&b=2#part",
      "https://97kuek.pages.dev/blog/hello",
    ],
  )
  assert.match(parts.join(""), /read more/)
  assert.match(parts.join(""), /<code>https:\/\/example.com<\/code>/)
})
