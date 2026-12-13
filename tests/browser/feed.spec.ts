import { articlePath } from "./articles"
import { expect, test } from "@playwright/test"

test("blog lists start with articles and retain localized RSS in the footer", async ({
  page,
  request,
}) => {
  for (const [prefix, language] of [
    ["", "ja-JP"],
    ["/en", "en-US"],
  ]) {
    await page.goto(`${prefix}/blog`)
    await expect(page.locator(".page-heading p")).toHaveCount(0)
    await expect(page.locator('meta[name="description"]')).toHaveAttribute(
      "content",
      /.+/,
    )
    const path = `${prefix}/rss.xml`
    const url = `https://97kuek.pages.dev${path}`
    await expect(
      page.locator('head link[type="application/rss+xml"]'),
    ).toHaveAttribute("href", url)
    await expect(page.locator(`footer a[href="${path}"]`)).toBeVisible()
    await expect(page.locator(".feed-actions")).toHaveCount(0)
    await expect(page.locator('main a[href*="/blog/stages/"]')).toHaveCount(0)
    await expect(
      page.locator("main a[data-taxonomy-chip]").first(),
    ).toBeVisible()
    const xml = await (await request.get(path)).text()
    expect(xml).toContain(`<language>${language}</language>`)
    expect(xml).toContain(
      `<atom:link href="${url}" rel="self" type="application/rss+xml"/>`,
    )
  }
})

for (const prefix of ["", "/en"]) {
  test(`article titles are searchable (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.goto(`${prefix}/blog`)
    const first = page.locator(".content-row-title a").first()
    const article = await first.getAttribute("href")
    const title = (await first.innerText()).trim()
    await page.goto(`${prefix}/search?q=${encodeURIComponent(title)}`)
    await expect(
      page.locator(`.search-result h2 a[href="${article}"]`),
    ).toBeVisible()
  })

  test(`article recommendations and author links (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.route("**/api/**", (route) =>
      route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
    )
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
    await page.goto(articlePath(prefix))

    const author = page.locator(".author-profile")
    await expect(author.locator("a[rel=author]")).toHaveAttribute(
      "href",
      (prefix || "/") + "#profile",
    )
    await expect(author.locator("a[rel~=me]")).toHaveCount(2)
    await expect(author.locator('[data-journey="projects"]')).toHaveAttribute(
      "href",
      prefix + "/projects",
    )
    await expect(
      author.locator('a[type="application/rss+xml"]'),
    ).toHaveAttribute("href", prefix + "/rss.xml")
    await author.locator("[data-copy-btn]").click()
    await expect(page.locator("body")).toHaveAttribute(
      "data-copied-feed",
      `https://97kuek.pages.dev${prefix}/rss.xml`,
    )
    await expect(page.locator(".share-actions")).toContainText(
      prefix ? "Share on X" : "Xで共有",
    )
    const paths = (selector: string) =>
      page
        .locator(selector)
        .evaluateAll((nodes) =>
          nodes.map((n) =>
            (n as HTMLAnchorElement).pathname.replace(/\/$/, ""),
          ),
        )
    const cards = await paths('prose-content .link-card[href^="/"]')
    const secondary = await paths(
      ".related-posts .content-row-title a, .entry-navigation a.adjacent",
    )

    expect(new Set([...cards, ...secondary]).size).toBe(
      new Set(cards).size + secondary.length,
    )
    for (const image of await page
      .locator("prose-content .link-card img")
      .all()) {
      await expect(image).toHaveAttribute("loading", "lazy")
    }
  })
}
