import {
  getContentLocale,
  getContentHref,
  getContentSlug,
  type LocalizedData,
} from "./content-locale.ts"
import type { SiteLocale } from "./i18n.ts"

/** Compare whole names and titles without changing the query shown in the URL. */
export const searchKey = (value: string) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60))
    .replace(/^@|[\s・.‐‑–—-]+/g, "")

/** Include the short organization names readers use alongside the formal ones. */
function organizationAliases(name?: string) {
  if (!name) return []
  const short = name
    .replace(/^株式会社/, "")
    .replace(/\s+Inc\.?$/i, "")
    .replace(/大学\s+.*$/, "大学")
    .replace(/^.*,\s*(.+ University)$/i, "$1")
  return [name, short, short.replace(/大学$| University$/i, "")]
}

/** Precompute exact keys so a general query such as "AI" stays a content search. */
export function profileSearchKeys(profile: {
  names: string[]
  taglines: string[]
  organizations: (string | undefined)[]
  urls: string[]
}) {
  const keys = new Set<string>()
  for (const name of profile.names) {
    const parts = name.split(/\s+/)
    for (const part of parts) keys.add(searchKey(part))
    keys.add(searchKey(name))
    keys.add(searchKey(parts.reverse().join(" ")))
  }
  for (const line of profile.taglines) {
    keys.add(searchKey(line))
    for (const role of line.split(/[・&]/)) keys.add(searchKey(role))
  }
  for (const name of profile.organizations.flatMap(organizationAliases))
    keys.add(searchKey(name))
  for (const href of profile.urls) {
    const handle = decodeURI(new URL(href).pathname)
      .split("/")
      .filter(Boolean)
      .at(-1)
    if (handle) keys.add(searchKey(handle))
  }
  return [...keys].filter(Boolean)
}

/** Match a sequence of complete aliases, including names and affiliations
 * without spaces. Every part of the query must belong to the profile. */
export function matchesProfile(aliases: string[], term: string) {
  if (!term) return false
  const ends = new Set([0])
  for (const start of ends) {
    for (const alias of aliases) {
      if (!term.startsWith(alias, start)) continue
      const end = start + alias.length
      if (end === term.length) return true
      ends.add(end)
    }
  }
  return false
}

interface SearchEntry {
  collection: string
  id: string
  data: LocalizedData & { title: string; projectTitle?: string }
}

/** Resolve translated titles and route spellings against the current index. */
export function titleAliases(entries: SearchEntry[], locale: SiteLocale) {
  const key = ({ collection, id, data }: SearchEntry) =>
    `${collection}/${getContentSlug(id, data)}`
  const paths = new Map(
    entries
      .filter(({ data }) => getContentLocale(data) === locale)
      .map((entry) => [
        key(entry),
        getContentHref(entry.collection, entry.id, entry.data),
      ]),
  )
  const aliases = new Map<string, string>()
  for (const entry of entries) {
    const path = paths.get(key(entry))
    if (!path) continue
    aliases.set(searchKey(entry.data.title), path)
    if (entry.data.projectTitle)
      aliases.set(searchKey(entry.data.projectTitle), path)
    aliases.set(searchKey(getContentSlug(entry.id, entry.data)), path)
  }
  return [...aliases]
}

// A long Japanese title may tokenize differently in the index and query.
// Select its indexed URL directly, retaining the reader's type and tag filters.
export function matchingEntry(aliases: Map<string, string>, term: string) {
  const exact = aliases.get(term)
  if (exact || term.length < 3) return exact
  const paths = new Set<string>()
  for (const [alias, path] of aliases) {
    if (alias.includes(term)) paths.add(path)
    if (paths.size > 1) return
  }
  return paths.values().next().value
}
