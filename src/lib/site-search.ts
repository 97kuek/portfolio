import { normalizePath } from "@/lib/i18n"
import { matchesProfile, matchingEntry, searchKey } from "@/lib/search-terms"

interface PagefindResultData {
  url: string
  meta: { title?: string; description?: string; project?: string }
  excerpt: string
}

interface PagefindResult {
  id: string
  data: () => Promise<PagefindResultData>
}

interface Pagefind {
  search: (
    query: string | null,
    options: { filters: Record<string, string> },
  ) => Promise<{ results: PagefindResult[] }>
}

/* Built after the site, so it has no module for TypeScript to resolve and
   no file at all during `astro dev`. A variable specifier keeps both the
   type checker and Vite's import analysis out of it. */
const PAGEFIND_URL = "/pagefind/pagefind.js"
const DEBOUNCE_MS = 180
const MAX_RESULTS = 20

function searchResult(entry: PagefindResultData, projectsOnly: boolean) {
  const item = document.createElement("li")
  item.className = "search-result"

  const heading = document.createElement("h2")
  const link = document.createElement("a")
  const url = new URL(entry.url, location.href)
  url.pathname = normalizePath(url.pathname)
  link.href = `${url.pathname}${url.search}${url.hash}`
  link.textContent =
    (projectsOnly && entry.meta.project) || entry.meta.title || entry.url
  heading.append(link)

  // Pagefind's excerpt carries <mark> around the matched words.
  const excerpt = document.createElement("p")
  if (entry.meta.description && !entry.excerpt.includes("<mark>"))
    excerpt.textContent = entry.meta.description
  else excerpt.innerHTML = entry.excerpt

  item.append(heading, excerpt)
  return item
}

class SiteSearch extends HTMLElement {
  private loading: Promise<Pagefind | null> | null = null
  private input: HTMLInputElement | null = null
  private kind: HTMLSelectElement | null = null
  private tag: HTMLSelectElement | null = null
  private terms = new Map<string, string>()
  private results: HTMLOListElement | null = null
  private status: HTMLElement | null = null
  private recovery: HTMLElement | null = null
  private timer: number | undefined
  private requestId = 0

  connectedCallback() {
    this.input = this.querySelector("[data-input]")
    this.results = this.querySelector("[data-results]")
    this.status = this.querySelector("[data-status]")
    this.recovery = this.querySelector("[data-recovery]")
    if (!this.input) return

    this.terms = new Map(JSON.parse(this.dataset.terms ?? "[]"))
    this.kind = this.querySelector('select[name="type"]')
    this.tag = this.querySelector('select[name="tag"]')
    const initial = new URLSearchParams(location.search)
    for (const field of [this.kind, this.tag]) {
      if (!field) continue
      field.value = initial.get(field.name) ?? ""
      if (field.selectedIndex < 0) field.value = ""
      field.addEventListener("change", () => {
        window.clearTimeout(this.timer)
        void this.run(this.input!.value)
      })
    }

    this.input.addEventListener("input", () => {
      this.updateLanguageSwitch(this.input!.value)
      this.requestId++
      window.clearTimeout(this.timer)
      this.timer = window.setTimeout(
        () => void this.run(this.input!.value),
        DEBOUNCE_MS,
      )
    })
    this.querySelector("[data-form]")?.addEventListener("submit", (event) => {
      event.preventDefault()
      window.clearTimeout(this.timer)
      void this.run(this.input!.value)
    })
    this.querySelector("[data-reload]")?.addEventListener("click", () => {
      window.clearTimeout(this.timer)
      // Reloading clears any cached module import failure.
      // Keep even edits made before the input debounce has run.
      this.updateQuery(this.input!.value)
      location.reload()
    })

    // A query in the URL makes a search shareable and survives a reload.
    this.input.value = initial.get("q") ?? ""
    if (this.input.value || initial.has("type") || initial.has("tag"))
      void this.run(this.input.value)
  }

  disconnectedCallback() {
    this.requestId++
    window.clearTimeout(this.timer)
  }

  private writeParams(url: URL, query: string) {
    const values = {
      q: query.trim(),
      type: this.kind?.value,
      tag: this.tag?.value,
    }
    for (const [key, value] of Object.entries(values)) {
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
  }

  private updateLanguageSwitch(rawQuery: string) {
    const link = document.querySelector<HTMLAnchorElement>(
      "a[data-language-switch]",
    )
    if (!link) return
    const url = new URL(link.href)
    this.writeParams(url, rawQuery)
    link.href = url.href
  }

  /* The index is built after the site, so it does not exist during `astro
     dev`; the page stays usable and says so. */
  private async load(): Promise<Pagefind | null> {
    if (!this.loading) {
      this.loading = import(/* @vite-ignore */ PAGEFIND_URL).catch(() => {
        this.loading = null
        return null
      })
    }
    return this.loading
  }

  private setStatus(message: string) {
    if (this.status) this.status.textContent = message
  }

  private showError(hasProfile: boolean) {
    const message = hasProfile ? this.dataset.partial : this.dataset.error
    this.setStatus(message ?? "")
    if (this.recovery) this.recovery.hidden = false
  }

  private updateQuery(rawQuery: string) {
    const query = rawQuery.trim()
    this.updateLanguageSwitch(query)
    const url = new URL(location.href)
    this.writeParams(url, query)
    // Astro uses this state to restore the page on Back and Forward.
    history.replaceState(history.state, "", url)
    return query
  }

  private async run(rawQuery: string) {
    const filters: Record<string, string> = {}
    if (this.kind?.value) filters.type = this.kind.value
    if (this.tag) {
      this.tag.disabled = filters.type === "projects"
      if (this.tag.disabled) this.tag.value = ""
      if (this.tag.value) filters.tag = this.tag.value
    }
    const filtered = !!(filters.type || filters.tag)
    const requestId = ++this.requestId
    const query = this.updateQuery(rawQuery)
    const isCurrent = () => this.isConnected && requestId === this.requestId
    if (this.recovery) this.recovery.hidden = true

    if (!this.results) return
    this.results.replaceChildren()
    if (!query && !filtered) {
      this.setStatus("")
      return
    }

    // The profile comes from the page itself and stays available offline.
    const profile = this.querySelector<HTMLTemplateElement>(
      "[data-profile-match]",
    )
    const normalized = searchKey(query)
    const match =
      !filtered &&
      matchesProfile(
        profile?.dataset.profileMatch?.split("|") ?? [],
        normalized,
      )
    if (profile && match) this.results.append(profile.content.cloneNode(true))

    this.setStatus(this.dataset.searching ?? "")

    try {
      const pagefind = await this.load()
      if (!isCurrent()) return
      if (!pagefind) {
        this.showError(match)
        return
      }

      const term = query.normalize("NFKC").replace(/\s+/g, " ") || null
      const entry = matchingEntry(this.terms, normalized)
      const [fullText, direct] = await Promise.all([
        pagefind.search(term, { filters }),
        entry
          ? pagefind.search(null, { filters: { ...filters, entry } })
          : null,
      ])
      const results = [...fullText.results]
      for (const result of direct?.results ?? []) {
        if (!results.some((other) => other.id === result.id))
          results.unshift(result)
      }
      if (!isCurrent()) return
      const found = await Promise.all(
        results.slice(0, MAX_RESULTS).map((result) => result.data()),
      )

      if (!isCurrent()) return
      if (!match && found.length === 0) {
        this.setStatus(this.dataset.empty ?? "")
        return
      }

      const count = results.length + Number(match)
      this.setStatus(
        count === 1
          ? (this.dataset.singleResult ?? "1")
          : (this.dataset.resultCount ?? "{count}").replace(
              "{count}",
              String(count),
            ),
      )
      this.results.append(
        ...found.map((entry) =>
          searchResult(entry, filters.type === "projects"),
        ),
      )
    } catch {
      if (isCurrent()) this.showError(match)
    }
  }
}

if (!customElements.get("site-search")) {
  customElements.define("site-search", SiteSearch)
}
