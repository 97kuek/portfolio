import { icons as academicons } from "@iconify-json/academicons"
import { icons as mingcute } from "@iconify-json/mingcute"
import { getIconData, iconToHTML, iconToSVG, replaceIDs } from "@iconify/utils"

import { SEMANTIC_ICONS } from "../icon.config.ts"

const iconSets = { mingcute, academicons }
const cache = new Map<string, ReturnType<typeof iconToSVG>>()

/** Astro components and Markdown directives use the same installed sets. */
export function resolveIcon(name: string) {
  const key = SEMANTIC_ICONS[name as keyof typeof SEMANTIC_ICONS] ?? name
  let svg = cache.get(key)
  if (!svg) {
    const [prefix, id] = key.split(":")
    const set = iconSets[prefix as keyof typeof iconSets]
    const data = set && id && getIconData(set, id)
    if (!data) throw new Error(`Unknown Iconify icon "${key}"`)
    svg = iconToSVG(data, { height: "1em" })
    cache.set(key, svg)
  }
  return { attributes: svg.attributes, body: replaceIDs(svg.body) }
}

export function decorativeIcon(name: string) {
  const { attributes, body } = resolveIcon(name)
  return iconToHTML(body, { ...attributes, "aria-hidden": "true" })
}
