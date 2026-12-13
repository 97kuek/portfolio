import { AxeBuilder } from "@axe-core/playwright"
import { expect, test } from "@playwright/test"
import { articlePath } from "./articles"

for (const prefix of ["", "/en"]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`WCAG A/AA and keyboard entry points (${prefix || "ja"}, ${colorScheme})`, async ({
      page,
    }) => {
      test.setTimeout(90000)
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" })
      await page.route("**/api/**", (route) =>
        route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
      )
      await page.route("https://**/*", (route) =>
        new URL(route.request().url()).hostname === "127.0.0.1"
          ? route.fallback()
          : route.abort(),
      )
      for (const path of [
        prefix || "/",
        prefix + "/blog",
        articlePath(prefix, "toc"),
        prefix + "/projects",
        prefix + "/search?q=neoAI",
        prefix + "/missing-page",
      ]) {
        await page.goto(path)
        if (path.includes("search?"))
          await expect(
            page.locator(".search-result mark").first(),
          ).toBeVisible()
        await page.keyboard.press("Tab")
        await expect(page.locator(".skip-link")).toBeFocused()
        await page.keyboard.press("Enter")
        await expect(page.locator("#main-content")).toBeFocused()
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze()
        expect
          .soft(
            violations.map((v) => [
              v.id,
              v.nodes[0]?.target,
              v.nodes[0]?.failureSummary,
            ]),
            path,
          )
          .toEqual([])
      }
    })
  }
}
