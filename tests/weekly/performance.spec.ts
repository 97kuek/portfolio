import { appendFileSync } from "node:fs"
import { expect, test } from "@playwright/test"
import { serveDist } from "./dist"

declare global {
  interface Window {
    weeklyLCP: number
  }
}

for (const [path, jsLimit, imageLimit] of [
  ["/", 40, 144],
  ["/blog/hello", 48, 112],
  ["/projects/wasa-chat", 48, 224],
] as const) {
  test(`initial display ${path}`, async ({ browser, baseURL }) => {
    const results: { js: number; images: number; paint: number }[] = []
    for (let run = 0; run < 3; run++) {
      const context = await browser.newContext({ baseURL })
      try {
        const bytes = await serveDist(context)
        const page = await context.newPage()
        await page.addInitScript(() => {
          new PerformanceObserver((list) => {
            for (const paint of list.getEntries())
              window.weeklyLCP = paint.startTime
          }).observe({ type: "largest-contentful-paint", buffered: true })
        })
        const response = await page.goto(path)
        expect(page.viewportSize()?.width).toBe(390)
        expect(await page.evaluate(() => devicePixelRatio)).toBe(2)
        expect(response?.status()).toBe(200)
        await page.waitForLoadState("networkidle")
        await page.waitForFunction(() => window.weeklyLCP > 0, undefined, {
          timeout: 5000,
        })
        const { inline, paint } = await page.evaluate(() => ({
          inline: Array.from(document.scripts).reduce(
            (total, script) =>
              total +
              (script.src || script.type.includes("json")
                ? 0
                : new TextEncoder().encode(script.text).length),
            0,
          ),
          paint: window.weeklyLCP,
        }))
        results.push({ js: bytes.js + inline, images: bytes.images, paint })
      } finally {
        await context.close()
      }
    }
    const median = (metric: keyof (typeof results)[number]) =>
      results.map((item) => item[metric]).sort((a, b) => a - b)[1]
    const js = Math.ceil(median("js") / 1024)
    const images = Math.ceil(median("images") / 1024)
    const paint = Math.round(median("paint"))
    const report = `${path} · JS ${js}/${jsLimit} KiB · images ${images}/${imageLimit} KiB · LCP ${paint}/1500 ms`
    console.log(report)
    if (process.env.GITHUB_STEP_SUMMARY)
      appendFileSync(process.env.GITHUB_STEP_SUMMARY, `- ${report}\n`)
    expect(js, report).toBeGreaterThan(0)
    expect(images, report).toBeGreaterThan(0)
    expect.soft(js, report).toBeLessThanOrEqual(jsLimit)
    expect.soft(images, report).toBeLessThanOrEqual(imageLimit)
    expect.soft(paint, report).toBeLessThanOrEqual(1500)
  })
}
