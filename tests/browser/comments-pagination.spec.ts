import { expect, test } from "@playwright/test"

test("a failed initial read can be retried without losing the draft", async ({
  page,
}) => {
  let attempts = 0
  await page.route("**/api/comments**", (route) => {
    attempts++
    return attempts === 1
      ? route.fulfill({ status: 503, json: {} })
      : route.fulfill({ json: { comments: [], nextCursor: null } })
  })
  await page.goto("/blog/hello")
  const body = page.locator('textarea[name="body"]')
  await page.locator("post-comments summary").click()
  await body.fill("unsent")
  await page.getByRole("button", { name: "コメントを再読み込み" }).click()
  await expect(page.locator("post-comments [data-status]")).toContainText(
    "まだコメントはありません",
  )
  await expect(page.locator("[data-load-more]")).toBeHidden()
  await expect(body).toHaveValue("unsent")
  expect(attempts).toBe(2)
})

test("a late first page preserves the moderation message and pagination", async ({
  page,
}) => {
  let release!: () => void
  const delayed = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route("**/api/comments**", async (route) => {
    if (route.request().method() === "GET") {
      await delayed
      return route.fulfill({ json: { comments: [], nextCursor: null } })
    }
    return route.fulfill({
      json: {
        comments: [
          {
            id: 2,
            author: null,
            body: "earlier",
            createdAt: "2026-11-09T02:00:00Z",
          },
        ],
        nextCursor: 2,
        pending: true,
      },
    })
  })
  await page.goto("/blog/hello")
  const older = page.locator("[data-load-more]")
  const status = page.locator("post-comments [data-status]")
  await expect(older).toBeDisabled()
  await page.locator("post-comments summary").click()
  await page.locator('textarea[name="body"]').fill("awaiting review")
  await page.locator(".comment-submit").click()
  await expect(status).toContainText("確認後")
  release()
  await expect(older).toBeEnabled()
  await expect(older).toBeVisible()
  await expect(status).toContainText("確認後")
})

test("a failed storage write during submission preserves the new draft", async ({
  page,
}) => {
  let release!: () => void
  const delayed = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route("**/api/comments**", async (route) => {
    if (route.request().method() === "POST") await delayed
    return route.fulfill({ json: { comments: [], nextCursor: null } })
  })
  await page.goto("/blog/hello")
  const body = page.locator('textarea[name="body"]')
  await page.locator("post-comments summary").click()
  await body.fill("first")
  const submit = page.locator(".comment-submit")
  await submit.click()
  await expect(submit).toBeDisabled()
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("quota", "QuotaExceededError")
    }
  })
  await body.fill("second")
  release()
  await expect(submit).toBeEnabled()
  await expect(body).toHaveValue("second")
})

for (const locale of ["", "/en"]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${locale || "ja"} ${colorScheme}`, () => {
      test.use({ colorScheme })

      test("posting after an initial load failure restores access to older comments", async ({
        page,
      }, testInfo) => {
        const comment = (id: number) => ({
          id,
          author: "Reader",
          body: `comment-${id}`,
          createdAt: "2026-11-09T02:00:00.000Z",
        })
        await page.route("**/api/**", (route) =>
          route.fulfill({ json: { counts: {}, mine: [] } }),
        )
        await page.route("**/api/comments**", (route) => {
          if (route.request().method() === "POST") {
            return route.fulfill({
              json: {
                comments: [comment(2), comment(3)],
                nextCursor: 2,
                pending: false,
              },
            })
          }
          if (
            new URL(route.request().url()).searchParams.get("before") === "2"
          ) {
            return route.fulfill({
              json: { comments: [comment(1)], nextCursor: null },
            })
          }
          return route.fulfill({ status: 503, json: { error: "Unavailable" } })
        })
        await page.goto(`${locale}/blog/hello`)
        await expect(page.locator("post-comments [data-status]")).toContainText(
          locale ? "could not" : "読み込めません",
        )
        await page.locator("post-comments summary").click()
        await page.locator('textarea[name="body"]').fill("comment-3")
        await page.locator(".comment-submit").click()
        await expect(page.locator(".comment-item")).toHaveCount(2)
        const older = page.locator("[data-load-more]")
        await expect(older).toBeVisible()
        await page
          .locator("post-comments")
          .screenshot({ path: testInfo.outputPath("comment-pagination.png") })
        await older.click()
        await expect(page.locator(".comment-body")).toHaveText([
          "comment-1",
          "comment-2",
          "comment-3",
        ])
        await expect(older).toBeHidden()
      })
    })
  }
}
