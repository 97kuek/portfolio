import { expect, test } from "@playwright/test"

for (const prefix of ["", "/en"]) {
  test(`find the author and open a project from its image (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.route("**/api/**", (route) =>
      route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
    )
    const home = prefix || "/"
    await page.goto(`${prefix}/search`)
    const search = page.locator("#search-input")
    const first = page.locator(".search-result h2 a").first()
    for (const name of ["植木敬太郎", "KEITARO UEKI", "@97kuek", "@97kuek_"]) {
      await search.clear()
      await expect(first).toHaveCount(0)
      await search.fill(name)
      await search.press("Enter")
      await expect(first).toHaveAttribute("href", home)
      await expect(first).toHaveText(prefix ? "Keitaro Ueki" : "植木 敬太郎")
    }
    await first.click()
    await expect(page.locator("#profile")).toContainText("Keitaro Ueki")
    await expect(page.locator("#profile")).toContainText("植木 敬太郎")
    await expect(page.locator("#profile")).toContainText(
      prefix
        ? "School of Fundamental Science and Engineering"
        : "早稲田大学基幹理工学部情報通信学科に在学中",
    )
    const sections = ["experience", "projects", "blog"]
    await expect(page.locator("main > section.section-block")).toHaveCount(3)
    expect(
      await page
        .locator("main > section.section-block")
        .evaluateAll((nodes) => nodes.map((n) => n.id)),
    ).toEqual(sections)
    expect(
      await page
        .locator(".desktop-nav a")
        .evaluateAll((nodes) => nodes.map((n) => n.getAttribute("href"))),
    ).toEqual(sections.map((id) => prefix + "/" + id))
    await expect(page.locator('#profile a[href^="mailto:"]')).toHaveCount(1)
    await expect(page.locator('#profile a[rel~="me"]')).toHaveCount(3)
    await expect(
      page.locator(
        '#profile a[href^="https://www.linkedin.com/in/"][rel~="me"]',
      ),
    ).toBeVisible()
    const firstProject = page.locator("#projects .content-row").first()
    const image = firstProject.locator(".content-row-thumb")
    // The title link covers the thumbnail, the first child of the row.
    const position = await image.evaluate((node) => ({
      x: node.clientWidth / 2,
      y: node.clientHeight / 2,
    }))
    await firstProject.click({ position })
    await expect(page).toHaveURL(new RegExp(`${prefix}/projects/wasa-chat$`))
    await expect(
      page.locator(".entry-navigation a[aria-disabled=true]"),
    ).toHaveCount(0)
    await expect(page.locator(".entry-navigation .index-link")).toHaveAttribute(
      "href",
      `${prefix}/projects`,
    )
    await expect(
      page.locator('prose-content img[src*="wasa-wing"]'),
    ).toHaveCount(1)
    await page.locator(".site-title").click()
    await expect(page.locator("#profile")).toBeVisible()
  })

  test(`profile search survives an unavailable index (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.route("**/pagefind/pagefind.js", (route) => route.abort())
    await page.goto(`${prefix}/search?q=%4097kuek_`)
    const results = page.locator(".search-result h2 a")
    await expect(page.locator("[data-reload]")).toBeVisible()
    await expect(results).toHaveAttribute("href", prefix || "/")
    await expect(page.locator("site-search [data-status]")).toContainText(
      prefix ? "profile only" : "プロフィールのみ",
    )
    const input = page.locator("#search-input")
    await input.fill("WASA")
    await input.press("Enter")
    await expect(results).toHaveCount(0)
  })
}
