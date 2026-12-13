import { expect, test } from "@playwright/test"
import { articlePath } from "./articles"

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
  await page.goto(articlePath("", "toc"))
  const nav = page.locator("#mobile-toc-container")
  const meter = nav.getByRole("progressbar")
  await expect(meter).toHaveAttribute("aria-valuenow", "0")
  const article = page.locator("[data-article-body]")
  await article.evaluate((element) => {
    const bounds = element.getBoundingClientRect()
    const start =
      bounds.top - document.getElementById("main-header")!.offsetHeight
    const end = bounds.bottom - document.documentElement.clientHeight
    window.scrollBy(0, (start + end) / 2)
  })
  await expect(meter).toHaveAttribute("aria-valuenow", /^(49|50)$/)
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
  await article.evaluate((element) => element.scrollIntoView({ block: "end" }))
  await expect(meter).toHaveAttribute("aria-valuenow", "100")
  await expect(page.locator("[data-scroll-progress]")).toHaveCSS("scale", "1")
  await page.locator("footer").last().scrollIntoViewIfNeeded()
  await expect(meter).toHaveAttribute("aria-valuenow", "100")
  await nav.locator("summary").click()
  await expect(nav.locator("toc-panel")).toHaveCSS("animation-name", "none")
  const first = nav.locator("[data-heading-link]").first()
  const label = await first.innerText()
  await first.click()
  await expect(nav.locator("toc-panel")).toBeHidden()
  await expect(nav.locator("toc-current")).toHaveText(label)
  await expect(nav.locator('[aria-current="location"]')).toHaveCount(1)
  await expect(first).toHaveAttribute("aria-current", "location")
  const anchorGap = await page.evaluate(() => {
    const heading = document.getElementById(
      decodeURIComponent(location.hash.slice(1)),
    )!
    return (
      heading.getBoundingClientRect().top -
      document.getElementById("main-header")!.getBoundingClientRect().bottom
    )
  })
  expect(anchorGap).toBeGreaterThan(0)
  expect(anchorGap).toBeLessThan(32)
})

test("tables and code stay inside the article on narrow screens", async ({
  page,
}) => {
  for (const [url, selector] of [
    ["/projects/hrs", "table"],
    ["/blog/jigjp-sabera-internship", ".expressive-code pre"],
  ]) {
    await page.goto(url)
    const block = page.locator("prose-content").locator(selector).first()
    await block.scrollIntoViewIfNeeded()
    await expect(block).toBeVisible()
    expect(
      await block.evaluate((element) => {
        const body = element.closest("prose-content")!.getBoundingClientRect()
        const rect = element.getBoundingClientRect()
        return (
          rect.left >= body.left &&
          rect.right <= body.right + 1 &&
          document.documentElement.scrollWidth <= innerWidth
        )
      }),
    ).toBe(true)
  }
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
  test(`article metadata wraps compactly with topic tags only (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto(articlePath(prefix, "tags"))
    const header = page.locator(".post-header")
    await expect(header.locator("a[data-taxonomy-chip]").first()).toBeVisible()
    await expect(header.locator('a[href*="/blog/stages/"]')).toHaveCount(0)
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
