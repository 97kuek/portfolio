import { getContentHref, type LocalizedData } from "./content-locale.ts"
import { normalizePath } from "./i18n.ts"
import { splitLinkCards } from "./link-cards.ts"

interface Entry {
  id: string
  collection: string
  data: LocalizedData
  rendered?: { html: string }
}

// Preserve chronological neighbors. If the body already links to a neighbor,
// the corresponding navigation slot returns to the index instead of skipping it.
export function entryNavigation<T extends Entry>(
  current: T,
  entries: T[],
  site: string,
) {
  const origin = new URL(site).origin
  const shown = new Set([
    getContentHref(current.collection, current.id, current.data),
  ])
  for (const part of splitLinkCards(current.rendered?.html ?? "")) {
    if (part instanceof URL && part.origin === origin)
      shown.add(normalizePath(part.pathname))
  }
  const index = entries.findIndex((entry) => entry.id === current.id)
  const path = (entry: T) =>
    getContentHref(entry.collection, entry.id, entry.data)
  const neighbor = (offset: number) => {
    const entry = entries[index + offset]
    if (index < 0 || !entry || shown.has(path(entry))) return
    shown.add(path(entry))
    return entry
  }
  const older = neighbor(1)
  const newer = neighbor(-1)
  return {
    older,
    newer,
    remaining: entries.filter((entry) => !shown.has(path(entry))),
  }
}
