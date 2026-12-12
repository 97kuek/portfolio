import { expect, test } from "@playwright/test"

test("the blog, footer and feed reader use the same localized subscription URL", async ({
  page,
  request,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        async writeText(text: string) {
          document.body.dataset.copiedFeed = text
        },
      },
    })
  })
  for (const [prefix, language] of [
    ["", "ja-JP"],
    ["/en", "en-US"],
  ]) {
    await page.goto(`${prefix}/blog`)
    const path = `${prefix}/rss.xml`
    const url = `https://97kuek.pages.dev${path}`
    await expect(
      page.locator('head link[type="application/rss+xml"]'),
    ).toHaveAttribute("href", url)
    await expect(page.locator(`footer a[href="${path}"]`)).toBeVisible()
    const feedLink = page.locator('main a[type="application/rss+xml"]')
    await expect(feedLink).toBeVisible()
    await expect(feedLink).toHaveAttribute("href", path)
    await page.locator(".feed-actions [data-copy-btn]").click()
    await expect(page.locator("body")).toHaveAttribute("data-copied-feed", url)
    const xml = await (await request.get(path)).text()
    expect(xml).toContain(`<language>${language}</language>`)
    expect(xml).toContain(
      `<atom:link href="${url}" rel="self" type="application/rss+xml"/>`,
    )
  }
})

for (const [prefix, slug, query] of [
  ["", "ai-poc", "ヒアリング"],
  ["", "prompt-engineering", "ベースライン"],
  ["/en", "prompt-engineering", "baseline"],
  ["/en", "ai-poc", "interviews"],
]) {
  test(`the ${slug} article is discoverable in ${prefix || "ja"}`, async ({
    page,
    request,
  }) => {
    const article = `${prefix}/blog/${slug}`
    const link = `a[href="${article}"]`
    await page.goto(`${prefix}/blog`)
    await expect(page.locator(`.content-row-title ${link}`)).toBeVisible()
    const feed = await (await request.get(`${prefix}/rss.xml`)).text()
    expect(feed).toContain(`<link>https://97kuek.pages.dev${article}`)
    await page.goto(`${prefix}/search?q=${encodeURIComponent(query)}`)
    await expect(page.locator(`.search-result h2 ${link}`)).toBeVisible()
  })
}

for (const prefix of ["", "/en"]) {
  test(`link cards connect the two engineering articles (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.route("**/api/**", (route) =>
      route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
    )
    await page.goto(prefix + "/blog/ai-poc")
    for (const slug of ["prompt-engineering", "ai-poc"]) {
      const path = prefix + "/blog/" + slug
      const card = page.locator(
        'prose-content a.link-card[href="' + path + '"]',
      )
      await expect(card).toBeVisible()
      await expect(card.locator("img")).toHaveAttribute("loading", "lazy")
      const title = await card.locator("strong").innerText()
      await card.click()
      await expect(page.locator("h1")).toHaveText(title)
    }
  })
}
