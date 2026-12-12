import { expect, test } from "@playwright/test"

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) =>
    route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
  )
})

for (const [prefix, initial, next, label, reverse] of [
  ["", "light", "dark", "ダークモードに切り替える", "ライトモードに切り替える"],
  ["/en", "dark", "light", "Switch to light mode", "Switch to dark mode"],
] as const) {
  test(`one click switches theme and retains it across navigation from ${initial}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: initial })
    await page.goto(prefix + "/blog")
    const root = page.locator("html")
    const button = page.locator("[data-theme-toggle]")
    await expect(root).toHaveAttribute("data-theme", initial)
    await expect(button).toHaveAccessibleName(label)
    await expect(button).toBeVisible()
    await button.click()
    await expect(root).toHaveCSS("color-scheme", next)
    await expect(button).toHaveAccessibleName(reverse)
    await page.locator(".content-row-title a").first().click()
    await expect(page.locator(".post-header")).toBeVisible()
    await expect(root).toHaveAttribute("data-theme", next)
    await page.reload()
    await expect(root).toHaveAttribute("data-theme", next)
    await button.press("Enter")
    await expect(root).toHaveCSS("color-scheme", initial)
    await expect(button).toHaveAccessibleName(label)
  })
}

test("reading progress stays in sync and table of contents follows jumps", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto("/blog/ai-poc")
  const nav = page.locator("#mobile-toc-container")
  const meter = nav.getByRole("progressbar")
  await page.evaluate(() =>
    window.scrollTo(0, document.documentElement.scrollHeight / 2),
  )
  await expect
    .poll(async () => Number(await meter.getAttribute("aria-valuenow")))
    .toBeGreaterThan(35)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const ring = document.querySelector<SVGCircleElement>(
          "#mobile-toc-progress-circle",
        )
        const bar = document.querySelector<HTMLElement>(
          "[data-scroll-progress]",
        )
        return Math.abs(
          100 -
            parseFloat(ring?.style.strokeDashoffset ?? "") -
            100 * parseFloat(bar?.style.scale ?? ""),
        )
      }),
    )
    .toBeLessThan(0.01)
  await nav.locator("summary").click()
  await expect(nav.locator("toc-panel")).toHaveCSS("animation-name", "none")
  const first = nav.locator("[data-heading-link]").first()
  const label = await first.innerText()
  await first.click()
  await expect(nav.locator("toc-panel")).toBeHidden()
  await expect(nav.locator("toc-current")).toContainText(label)
})

test("the contents panel releases focus and never hides the next link", async ({
  page,
  hasTouch,
}) => {
  await page.goto("/blog/hello")
  const nav = page.locator("#mobile-toc-container")
  const summary = nav.locator("summary")
  const links = nav.locator("[data-heading-link]")
  const panel = nav.locator("toc-panel")
  await summary.press("Enter")
  await expect(panel).toBeVisible()
  if (hasTouch) {
    const heights = await links.evaluateAll((items) =>
      items.map((item) => (item as HTMLElement).offsetHeight),
    )
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44)
  }
  await links.first().press("Escape")
  await expect(panel).toBeHidden()
  await expect(summary).toBeFocused()

  await summary.press("Enter")
  await links.last().press("Tab")
  await expect(panel).toBeHidden()
  await expect(page.locator(".breadcrumb-region a").first()).toBeFocused()

  await summary.click()
  await expect(panel).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(panel).toBeHidden()
})

for (const prefix of ["", "/en"]) {
  test(`article metadata wraps compactly and the stage stays legible (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto(`${prefix}/blog/ai-poc`)
    const header = page.locator(".post-header")
    const stage = header.locator('[data-badge][data-variant="success"]')
    await expect(stage).toHaveCSS(
      "color",
      await header.evaluate((element) => getComputedStyle(element).color),
    )
    const metadata = header.locator(".meta-full")
    await expect(metadata.locator(".post-meta-author-link")).toBeVisible()
    const date = metadata.locator('time:not([datetime^="PT"])').first()
    const readingTime = metadata.locator('time[datetime^="PT"]').first()
    await expect(date).toBeVisible()
    await expect(readingTime).toBeVisible()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    const dateTop = await date.evaluate((el) => el.getBoundingClientRect().top)
    const readingTop = await readingTime.evaluate(
      (el) => el.getBoundingClientRect().top,
    )
    expect(Math.abs(readingTop - dateTop)).toBeLessThan(3)
  })
}
