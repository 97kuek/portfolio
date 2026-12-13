import { expect, test } from "@playwright/test"
import { serveDist } from "./dist"

for (const prefix of ["", "/en"]) {
  for (const width of [390, 1280]) {
    test(`${prefix || "ja"} profile, projects, articles and search at ${width}px`, async ({
      context,
      page,
    }) => {
      await serveDist(context)
      await page.setViewportSize({ width, height: 844 })
      await page.goto(prefix || "/")
      await expect(page.locator("#profile")).toContainText("Keitaro Ueki")
      await page.locator("#projects .content-row-title a").first().click()
      await expect(
        page.locator(".entry-navigation .index-link"),
      ).toHaveAttribute("href", prefix + "/projects")
      await page.goto(prefix + "/blog")
      await page.locator("[data-theme-toggle]").click()
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
      await page.locator(".content-row-title a").first().click()
      await expect(page.locator(".post-header")).toBeVisible()
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true)
      await page.locator(".author-profile a[rel=author]").click()
      await expect(page.locator("#profile")).toBeVisible()
      await page.goto(prefix + "/search?q=WASA")
      await expect(
        page
          .locator(`.search-result a[href="${prefix}/projects/wasa-chat"]`)
          .first(),
      ).toBeVisible()
    })
  }
}
