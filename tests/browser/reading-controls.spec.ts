import { expect, test } from "@playwright/test"

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) =>
    route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
  )
  await page.emulateMedia({ reducedMotion: "reduce" })
})

test("the handwritten forms article links to its translation in both directions", async ({
  page,
}) => {
  const ja = "/blog/handwritten-forms"
  const en = "/en/blog/handwritten-forms"
  for (const [path, language, target] of [
    [ja, "en", en],
    [en, "ja", ja],
  ]) {
    await page.goto(path)
    const link = page.locator(`[data-language-switch="${language}"]`)
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute("href", target)
    await expect(page.locator(`link[hreflang="${language}"]`)).toHaveAttribute(
      "href",
      new RegExp(`^https://[^/]+${target}$`),
    )
  }
})

test("switching article language keeps the current section in both directions", async ({
  page,
}) => {
  await page.goto("/blog/hello")
  const section = page.locator("[data-article-body] h2").nth(2)
  await section.evaluate((heading) => heading.scrollIntoView())
  for (const language of ["en", "ja"]) {
    // Locator.click() scrolls the sticky link to the center before clicking it,
    // changing the current section. Click its visible position as a reader would.
    const control = page.locator(`[data-language-switch="${language}"]`)
    await expect(control).toBeInViewport()
    const bounds = (await control.boundingBox())!
    await page.mouse.click(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
    )
    await expect(page.locator("html")).toHaveAttribute(
      "lang",
      new RegExp(`^${language}`),
    )
    await expect
      .poll(() =>
        page.evaluate(() => decodeURIComponent(location.hash.slice(1))),
      )
      .toBe(await section.getAttribute("id"))
    await expect(section).toBeInViewport()
  }
})

test("mobile headings use the available width before wrapping", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [path, selector] of [
    ["/blog", ".content-row-title"],
    [
      "/blog/hello",
      "#post-title, [data-article-body] h2, [data-article-body] h3",
    ],
  ]) {
    await page.goto(path)
    await page.evaluate(() => document.fonts.ready)
    const widths = await page.locator(selector).evaluateAll((headings) =>
      headings.map((heading) => {
        const em = parseFloat(getComputedStyle(heading).fontSize)
        const width = heading.parentElement!.closest(
          "prose-content, .content-row-body, .post-header",
        )!.clientWidth
        const title = heading.querySelector("a") ?? heading
        title.textContent = "幅".repeat(Math.floor(width / em) + 4)
        const range = document.createRange()
        range.selectNodeContents(title)
        return range.getClientRects()[0].width / width
      }),
    )
    expect(widths.length).toBeGreaterThan(0)
    for (const width of widths) expect(width).toBeGreaterThan(0.85)
  }
})

test("larger text preserves names, header controls and section links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  for (const path of ["/", "/en"]) {
    await page.goto(path)
    await page.addStyleTag({ content: "html { font-size: 150% }" })
    const clipped = await page
      .locator(
        ".site-header, .site-title, .site-actions, section-heading, .section-more",
      )
      .evaluateAll((nodes) =>
        nodes
          .filter(
            (node) =>
              node.scrollWidth > node.clientWidth + 1 ||
              node.getBoundingClientRect().right > innerWidth,
          )
          .map((node) => node.className),
      )
    expect(clipped).toEqual([])
  }
})

test("mobile image viewer supports pinch, pan, keyboard and reset on close", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "mobile", "Uses a phone-sized touch screen")
  await page.goto("/blog/hello")
  const trigger = page.locator("prose-content .image-viewer-trigger").first()
  await trigger.click()
  const image = page.locator(".viewer-image")
  await image.evaluate((node: HTMLImageElement) => node.decode())
  const width = () =>
    image.evaluate((node) => node.getBoundingClientRect().width)
  const initial = await width()
  expect(initial).toBeGreaterThan((await trigger.boundingBox())!.width)
  const box = (await image.boundingBox())!
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  const client = await page.context().newCDPSession(page)
  const touch = (
    type: "touchStart" | "touchMove" | "touchEnd",
    offsets: number[],
  ) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: offsets.map((offset, id) => ({ id, x: x + offset, y })),
    })
  await touch("touchStart", [-40, 40])
  await touch("touchMove", [-90, 90])
  await touch("touchEnd", [])
  await expect.poll(width).toBeGreaterThan(initial * 1.5)
  const left = () => image.evaluate((node) => node.getBoundingClientRect().left)
  const start = await left()
  await touch("touchStart", [0])
  await touch("touchMove", [55])
  await touch("touchEnd", [])
  await expect.poll(left).toBeGreaterThan(start)
  await page.keyboard.press("0")
  expect(await width()).toBe(initial)
  await page.keyboard.press("=")
  expect(await width()).toBeGreaterThan(initial)
  const before = await left()
  await page.keyboard.press("ArrowRight")
  expect(await left()).toBeLessThan(before)
  await page.keyboard.press("Escape")
  await expect(trigger).toBeFocused()
  await trigger.click()
  expect(await width()).toBe(initial)
})
