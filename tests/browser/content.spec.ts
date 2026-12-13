import { expect, test } from "@playwright/test"
import { markdownToHtml } from "satteri"

import { satteriSidenotes } from "../../src/plugins/satteri-sidenotes"

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme })
    test.beforeEach(async ({ page }) => {
      await page.route("**/api/**", (route) =>
        route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
      )
    })

    test("blog tags open the matching article list", async ({ page }) => {
      await page.goto("/blog/jigjp-sabera-internship")
      await page.locator(".post-badges a").filter({ hasText: "sabera" }).click()
      await expect(page).toHaveURL(/\/blog\/tags\/sabera$/)
      await expect(page.locator("h1")).toContainText("sabera")
      await expect(
        page.locator('main a[href="/blog/jigjp-sabera-internship"]'),
      ).toBeVisible()
    })

    test("footnotes toggle by pointer and keyboard without overflowing", async ({
      page,
    }, testInfo) => {
      const { html } = await markdownToHtml(
        `本文の終わりにある脚注です。[^note]\n\n[^note]: 長い注釈です。${"longword".repeat(30)}`,
        { hastPlugins: satteriSidenotes() },
      )
      await page.goto("/blog/hello")
      await page
        .locator("prose-content")
        .first()
        .evaluate((element, content) => {
          element.innerHTML = content
        }, html)
      const note = page.locator(".sidenote")
      const toggle = page.locator(".sidenote-toggle-checkbox")
      const label = page.locator("label.sidenote-number")
      await expect(note).toBeHidden()
      await label.click()
      await expect(note).toBeVisible()
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true)
      await toggle.focus()
      await page.keyboard.press("Space")
      await expect(note).toBeHidden()
      await page.keyboard.press("Space")
      await expect(note).toBeVisible()
      await expect
        .poll(() =>
          label.evaluate((element) => getComputedStyle(element).outlineStyle),
        )
        .not.toBe("none")
      await page.screenshot({
        path: testInfo.outputPath("footnotes.png"),
        fullPage: true,
      })
    })
  })
}

test("tag counts use the language of the current page", async ({ page }) => {
  for (const prefix of ["", "/en"]) {
    await page.goto(prefix + "/blog/tags")
    const tags = page.locator(".tag-list a")
    await expect(tags.first()).toBeVisible()
    for (const tag of await tags.all()) {
      const value = await tag
        .locator("[data-taxonomy-surface] > span:not([aria-hidden])")
        .innerText()
      const count = Number(
        (await tag.locator("[data-taxonomy-count]").innerText()).slice(1, -1),
      )
      await expect(tag).toHaveAccessibleName(
        prefix
          ? `${value}, ${count} ${count === 1 ? "post" : "posts"}`
          : `${value}、${count}件`,
      )
    }
  }
})
