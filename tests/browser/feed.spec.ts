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
  ["", "ai-poc", "帳票"],
  ["/en", "ai-poc", "forms"],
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
