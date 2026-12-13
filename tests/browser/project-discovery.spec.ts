import { expect, test } from "@playwright/test"

for (const prefix of ["", "/en"]) {
  const home = prefix || "/"
  const locale = prefix ? "en" : "ja"
  const story = `${prefix}/blog/jigjp-sabera-internship`
  const title = prefix ? "Hoshishirube" : "星導"

  test(`a project story has one URL in listings and search (${locale})`, async ({
    page,
  }) => {
    for (const path of [home, `${prefix}/projects`]) {
      await page.goto(path)
      const listing = page.locator(path === home ? "#projects" : "main")
      const link = listing.getByRole("link", { name: title, exact: true })
      await expect(link).toHaveAttribute("href", story)
      if (path === home)
        await expect(page.locator(`#blog a[href="${story}"]`)).toHaveCount(0)
      await expect(listing).toContainText(
        prefix ? "Audience Award" : "オーディエンス賞",
      )
    }
    await page.goto(`${prefix}/search?q=${prefix ? "星導" : "Hoshishirube"}`)
    const result = page.locator(`.search-result h2 a[href="${story}"]`)
    await expect(result).toHaveCount(1)
    await expect(result).not.toHaveText(title)
  })

  test(`show only public demos and source links in a consistent order (${locale})`, async ({
    page,
  }) => {
    await page.route("**/api/**", (route) =>
      route.fulfill({ json: { comments: [] } }),
    )
    const code = prefix ? "Source code" : "ソースコード"
    const demo = prefix ? "Demo" : "デモ"
    for (const path of [home, prefix + "/projects"]) {
      await page.goto(path)
      const listing = page.locator(path === home ? "#projects" : "main")
      const links = (slug: string) =>
        listing.locator(
          `.content-row:has(a[href="${prefix}/projects/${slug}"]) .project-links a`,
        )
      await expect(links("wasa-chat")).toHaveText([code])
      await expect(links("wasa-chat")).toHaveAttribute(
        "href",
        "https://github.com/97kuek/wasa-chat",
      )
      await expect(links("hrs")).toHaveText([demo, code])
      await expect(links("hrs").first()).toHaveAttribute(
        "href",
        "https://hrs-ruddy.vercel.app",
      )
    }
    await page.goto(prefix + "/projects/hrs")
    await expect(page.locator("main .project-links a")).toHaveText([demo, code])
    await page.goto(prefix + "/projects/wasa-chat")
    await expect(page.locator("main .project-links a")).toHaveText([code])
    await expect(
      page.locator('prose-content img[src*="wasa-chat-answer"]'),
    ).toBeVisible()
  })

  test(`combine a name and affiliation when looking up the profile (${locale})`, async ({
    page,
  }) => {
    await page.goto(`${prefix}/search`)
    const profile = page.locator(`.search-result h2 a[href="${home}"]`)
    const input = page.locator("#search-input")
    for (const query of [
      "植木 敬太郎　neoAI",
      "Waseda University Keitaro Ueki",
      "早稲田うえきけいたろう",
    ]) {
      await input.fill(query)
      await input.press("Enter")
      await expect(profile).toBeVisible()
      await input.clear()
      await input.press("Enter")
      await expect(profile).toHaveCount(0)
    }
    await input.fill("植木敬太郎 WASA Chat")
    await input.press("Enter")
    await expect(profile).toHaveCount(0)
  })
}
