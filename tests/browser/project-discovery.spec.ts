import { expect, test } from "@playwright/test"

for (const prefix of ["", "/en"]) {
  const home = prefix || "/"
  const locale = prefix ? "en" : "ja"
  const story = `${prefix}/blog/jigjp-sabera-internship`
  const title = prefix ? "Hoshishirube" : "星導"

  test(`a project story has one URL in both search categories (${locale})`, async ({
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
    await page.goto(
      `${prefix}/search?type=projects&q=${prefix ? "星導" : "Hoshishirube"}`,
    )
    const result = page.locator(".search-result h2 a")
    await expect(result).toHaveAttribute("href", story)
    await expect(result).toHaveText(title)
    await page.locator('select[name="type"]').selectOption("blog")
    await expect(result).toHaveAttribute("href", story)
    await expect(result).not.toHaveText(title)
  })

  test(`read a WASA answer without opening the member site (${locale})`, async ({
    page,
  }) => {
    await page.route("**/api/**", (route) =>
      route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
    )
    await page.goto(`${prefix}/projects`)
    const links = page.locator("main .project-links")
    await expect(links.locator('a[href*="hrs-ruddy"]')).toHaveText(
      prefix ? "Course demo" : "学習用デモ",
    )
    await expect(links.locator('a[href*="wasa-chat.pages.dev"]')).toHaveText(
      prefix ? "Member site" : "部員向けサイト",
    )
    await links
      .getByRole("link", { name: prefix ? "Sample answer" : "回答例" })
      .click()
    await expect(page.locator("prose-content h2:target")).toContainText(
      prefix ? "Sample answer" : "回答例",
    )
    await expect(
      page.locator('prose-content img[src*="wasa-chat-answer"]'),
    ).toBeInViewport()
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
