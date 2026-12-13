import { expect, test } from "@playwright/test"

for (const prefix of ["", "/en"]) {
  for (const colorScheme of ["light", "dark"] as const) {
    test.describe(`${prefix || "ja"} ${colorScheme}`, () => {
      test.use({ colorScheme })
      test.beforeEach(async ({ page }) => {
        await page.route("**/api/**", (route) =>
          route.fulfill({ json: { comments: [], counts: {}, mine: [] } }),
        )
        await page.route("https://www.youtube-nocookie.com/**", (route) =>
          route.abort(),
        )
      })

      test("search restores the query and page through back and forward navigation", async ({
        page,
      }) => {
        await page.goto(prefix || "/")
        await page.locator(`.site-actions a[href="${prefix}/search"]`).click()
        await expect(page).toHaveURL(new RegExp(`${prefix}/search$`))
        await page.evaluate(() => customElements.whenDefined("site-search"))
        const input = page.locator("#search-input")
        const results = page.locator(".search-result h2 a")
        await input.fill("WASA")
        await input.press("Enter")
        await expect.poll(() => results.count()).toBeGreaterThanOrEqual(2)
        await input.fill("WASA Chat")
        await input.press("Enter")
        await expect.poll(() => results.count()).toBeGreaterThanOrEqual(2)
        await expect(
          page.locator(
            `.search-result h2 a[href="${prefix}/projects/wasa-chat"]`,
          ),
        ).toBeVisible()

        const title = await results.first().textContent()
        const href = await results.first().getAttribute("href")
        await input.focus()
        await page.keyboard.press("Tab")
        await expect(results.first()).toBeFocused()
        await page.keyboard.press("Enter")
        await expect(page).toHaveURL(new RegExp(`${href}/?$`))
        await expect(page.locator("h1")).toHaveText(title!)

        for (let i = 0; i < 2; i++) {
          await page.goBack()
          await expect(input).toHaveValue("WASA Chat")
          await expect.poll(() => results.count()).toBeGreaterThanOrEqual(2)
          expect(new URL(page.url()).searchParams.get("q")).toBe("WASA Chat")
          await page.goForward()
          await expect(page.locator("h1")).toHaveText(title!)
          await expect(input).toHaveCount(0)
        }

        await page.goBack()
        await input.fill("")
        await input.press("Enter")
        await expect(results).toHaveCount(0)
        expect(new URL(page.url()).searchParams.has("q")).toBe(false)
        await page.goBack()
        await expect(page).toHaveURL(new RegExp(`${prefix}/?$`))
        await expect(input).toHaveCount(0)
        await page.goForward()
        await expect(input).toBeEmpty()
        await expect(results).toHaveCount(0)
      })

      test("a failed search download offers keyboard recovery and retains the query", async ({
        page,
      }, testInfo) => {
        await page.route("**/pagefind/pagefind.js", (route) => route.abort())
        await page.goto(`${prefix}/search?q=WASA`)
        const input = page.locator("#search-input")
        const status = page.locator("site-search [data-status]")
        const reload = page.getByRole("button", {
          name: prefix ? "Reload search" : "検索を再読み込み",
        })
        await expect(status).toContainText(prefix ? "Reload" : "再読み込み")
        await expect(status).toHaveAttribute("role", "status")
        await expect(reload).toBeVisible()
        await input.fill("")
        await input.press("Enter")
        await expect(status).toBeEmpty()
        await expect(reload).toBeHidden()
        await input.fill("WASA")
        await input.press("Enter")
        await expect(reload).toBeVisible()
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true)
        await page.screenshot({
          path: testInfo.outputPath("search-failure.png"),
        })

        await input.fill("WASA Chat")
        await input.press("Enter")
        await expect(reload).toBeVisible()
        // Restore the network immediately before the explicit recovery action.
        await page.unroute("**/pagefind/pagefind.js")
        await reload.focus()
        await page.keyboard.press("Enter")
        await expect
          .poll(() => page.locator(".search-result").count())
          .toBeGreaterThanOrEqual(2)
        await expect(input).toHaveValue("WASA Chat")
        expect(new URL(page.url()).searchParams.get("q")).toBe("WASA Chat")
        await expect(reload).toBeHidden()
        await expect(page.locator("html")).toHaveAttribute(
          "lang",
          prefix ? /^en/ : /^ja/,
        )
      })

      test("recovery retains edits made before the search debounce", async ({
        page,
      }) => {
        await page.route("**/pagefind/pagefind.js", (route) =>
          route.fulfill({ status: 503, body: "Unavailable" }),
        )
        await page.goto(`${prefix}/search?q=WASA`)
        await expect(page.locator("[data-reload]")).toBeVisible()
        await page.unroute("**/pagefind/pagefind.js")
        // Dispatch and reload in one turn, before the 180 ms timer can run.
        await page.evaluate(() => {
          const input =
            document.querySelector<HTMLInputElement>("#search-input")!
          input.value = "  WASA Chat  "
          input.dispatchEvent(new Event("input", { bubbles: true }))
          document.querySelector<HTMLButtonElement>("[data-reload]")!.click()
        })
        await expect(page.locator("#search-input")).toHaveValue("WASA Chat")
        await expect
          .poll(() => page.locator(".search-result").count())
          .toBeGreaterThanOrEqual(2)
        expect(new URL(page.url()).searchParams.get("q")).toBe("WASA Chat")
        await expect(page.locator("[data-recovery]")).toBeHidden()
      })
    })
  }
}

test("RSS links are canonical and existing article IDs stay stable", async ({
  page,
}) => {
  for (const prefix of ["", "/en"]) {
    const response = await page.goto(`${prefix}/rss.xml`)
    expect(response?.ok()).toBe(true)
    const feed = await page.evaluate(() => ({
      home: document.querySelector("channel > link")?.textContent,
      articles: Array.from(document.querySelectorAll("item"), (item) => ({
        link: item.querySelector("link")?.textContent,
        guid: item.querySelector("guid")?.textContent,
      })),
    }))
    expect(feed.home).toBe(`https://97kuek.pages.dev${prefix || "/"}`)
    expect(feed.articles.length).toBeGreaterThan(0)
    for (const { link, guid } of feed.articles) {
      expect(link?.startsWith(`https://97kuek.pages.dev${prefix}/blog/`)).toBe(
        true,
      )
      expect(link?.endsWith("/")).toBe(false)
      expect(guid).toBe(`${link}/`)
    }
  }
})

for (const prefix of ["", "/en"]) {
  test(`narrow searches by type and tag (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.goto(`${prefix}/search?type=blog&tag=intro`)
    const kind = page.locator('select[name="type"]')
    const tag = page.locator('select[name="tag"]')
    const results = page.locator(".search-result h2 a")
    await expect(kind).toHaveValue("blog")
    await expect(tag).toHaveValue("intro")
    await expect(results).toHaveAttribute("href", `${prefix}/blog/hello`)
    await expect(page.locator("site-search [data-status]")).toHaveText(
      prefix ? "1 result" : "1件見つかりました",
    )
    const input = page.locator("#search-input")
    await input.fill("ＷＡＳＡ　Ｃｈａｔ")
    await input.press("Enter")
    await expect(results).toHaveAttribute("href", `${prefix}/blog/hello`)
    await kind.selectOption("projects")
    await expect(tag).toBeDisabled()
    await expect(results).toHaveAttribute(
      "href",
      `${prefix}/projects/wasa-chat`,
    )
    expect(new URL(page.url()).searchParams.has("tag")).toBe(false)
    await page.locator("a[data-language-switch]").click()
    const other = prefix ? "" : "/en"
    await expect(kind).toHaveValue("projects")
    await expect(input).toHaveValue("ＷＡＳＡ　Ｃｈａｔ")
    await expect(results).toHaveAttribute("href", `${other}/projects/wasa-chat`)
    await kind.selectOption("")
    await tag.selectOption("intro")
    await expect(results).toHaveAttribute("href", `${other}/blog/hello`)
    await page.reload()
    await expect(tag).toHaveValue("intro")
    await expect(results).toHaveAttribute("href", `${other}/blog/hello`)
  })

  test(`accept alternate spellings without changing search language (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.goto(`${prefix}/search`)
    const input = page.locator("#search-input")
    for (const [query, path] of [
      ["UEKI Keitaro", "/"],
      ["wasachat", "/projects/wasa-chat"],
      [prefix ? "自己紹介" : "Introduction", "/blog/hello"],
    ]) {
      await input.fill(query)
      await input.press("Enter")
      const href = path === "/" ? prefix || "/" : prefix + path
      await expect(
        page.locator(`.search-result h2 a[href="${href}"]`),
      ).toBeVisible()
      await expect(input).toHaveValue(query)
    }
  })

  test(`find the author by role, organization and kana without bypassing filters (${prefix || "ja"})`, async ({
    page,
  }) => {
    await page.goto(`${prefix}/search`)
    const input = page.locator("#search-input")
    const profile = page.locator(`.search-result h2 a[href="${prefix || "/"}"]`)
    const first = page.locator(".search-result h2 a").first()
    for (const query of [
      "AIエンジニア",
      "AI Engineer",
      "ＭＬ　Ｒｅｓｅａｒｃｈｅｒ",
      "早稲田",
      "Waseda",
      "うえき けいたろう",
      "ｳｴｷｹｲﾀﾛｳ",
      "neoAI",
    ]) {
      await input.clear()
      await input.press("Enter")
      await expect(profile).toHaveCount(0)
      await input.fill(query)
      await input.press("Enter")
      await expect(first).toHaveAttribute("href", prefix || "/")
    }
    await page.locator('select[name="tag"]').selectOption("intro")
    await expect(profile).toHaveCount(0)
    await page.locator('select[name="tag"]').selectOption("")
    await expect(profile).toBeVisible()
    await page.locator('select[name="type"]').selectOption("projects")
    await expect(profile).toHaveCount(0)
  })

  test(`recover from a missing URL with localized profile, posts and search (${prefix || "ja"})`, async ({
    page,
  }) => {
    const response = await page.goto(`${prefix}/missing-page`)
    expect(response?.status()).toBe(404)
    await expect(
      page.locator(`main .destinations a[href="${prefix || "/"}"]`),
    ).toBeVisible()
    await expect(
      page.locator(`#latest-posts li a[href^="${prefix}/blog/"]`).first(),
    ).toBeVisible()
    await page.locator("#search-input").fill("WASA")
    await page.locator('main form button[type="submit"]').click()
    await expect(page).toHaveURL(new RegExp(`${prefix}/search[?]q=WASA$`))
    await expect(
      page.locator(`.search-result h2 a[href="${prefix}/projects/wasa-chat"]`),
    ).toBeVisible()
  })
}
