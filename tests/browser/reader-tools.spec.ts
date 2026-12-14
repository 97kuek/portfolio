import { expect, test } from "@playwright/test"

test.beforeEach(async ({ page }) => {
  await page.route("**/api/**", (route) =>
    route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
  )
})

test("a failed script cannot send a draft in a URL", async ({ page }) => {
  await page.route("**/*.js", (route) => route.abort())
  await page.goto("/blog/hello")
  const form = page.locator(".comment-form")
  await expect(form).toHaveAttribute("method", "post")
  await expect(form).toBeHidden()
  await expect(form.locator("button")).toBeDisabled()
})

for (const prefix of ["", "/en"]) {
  test(`comment form is immediately visible and rejects whitespace (${prefix || "ja"})`, async ({
    page,
  }) => {
    let posts = 0
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().includes("/api/comments")) posts++
    })
    await page.goto(prefix + "/blog/hello")
    const box = page.locator("post-comments")
    const textarea = box.locator("textarea")
    await expect(box.locator("details")).toHaveCount(0)
    await expect(textarea).toBeVisible()
    await textarea.fill("   \n")
    await box.locator(".comment-submit").click()
    await expect(box.getByRole("alert")).toHaveText(
      prefix
        ? "Enter a comment before posting."
        : "コメントを入力してください。",
    )
    await expect(textarea).toBeFocused()
    await textarea.fill("Draft")
    await expect(box.getByRole("alert")).toHaveCount(0)
    await page.reload()
    await expect(textarea).toBeVisible()
    await expect(textarea).toHaveValue("Draft")
    expect(posts).toBe(0)
  })

  test(`palette, theme and print controls (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto(prefix + "/experience")
    const theme = page.locator('meta[name="theme-color"]')
    await expect(theme).toHaveAttribute("content", "#eff1f5")
    await page.locator("[data-theme-toggle]").click()
    await expect(theme).toHaveAttribute("content", "#15151f")
    await expect(page.locator(".page-heading p")).toHaveCount(0)
    await expect(
      page.locator(
        'footer a[href$="/palette"], footer a[href*="astro.build"], footer a[href*="github.com/97kuek/portfolio"]',
      ),
    ).toHaveCount(0)
    await page.locator('footer a[href$="/privacy"]').click()
    await expect(page).toHaveURL(new RegExp(`${prefix}/privacy$`))
    await expect(theme).toHaveAttribute("content", "#15151f")
    await page.goto(prefix + "/palette")
    await expect(page.locator("html")).toHaveAttribute(
      "lang",
      prefix ? /^en/ : /^ja/,
    )
    await expect(page.locator("h1")).toHaveText(
      prefix ? "Color palette" : "カラーパレット",
    )
    await expect(theme).toHaveAttribute("content", "#15151f")
    await page.reload()
    await expect(theme).toHaveAttribute("content", "#15151f")
    await page.goto(prefix + "/experience")
    await expect(page.locator("main a[href*='linkedin.com']")).toHaveCount(0)
    await page.evaluate(() => {
      window.print = () => {
        document.body.setAttribute("data-printed", "yes")
      }
    })
    const save = page.getByRole("button", {
      name: prefix ? "Print or save as PDF" : "印刷・PDF保存",
    })
    await expect(save.locator("svg")).toBeVisible()
    await save.click()
    await expect(page.locator("body")).toHaveAttribute("data-printed", "yes")
    await page.emulateMedia({ media: "print" })
    await expect(page.locator("#main-header")).toBeHidden()
    await expect(page.locator(".print-identity")).toContainText(
      prefix ? "Keitaro Ueki" : "植木 敬太郎",
    )
    await expect(page.locator(".experience-actions")).toBeHidden()
    await expect(page.locator("footer")).toBeHidden()
  })
}
