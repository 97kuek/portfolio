import { PROFILE_ICON_MAP, type ProfileLinkType } from "@icon-config"
import { PROFILE } from "@site-config"
import { DEFAULT_LOCALE, localizedPath, type SiteLocale } from "@/lib/i18n"
import { getUIStrings } from "@/lib/ui-strings"

export const getDisplayName = (locale: SiteLocale): string => {
  if (locale === DEFAULT_LOCALE) return PROFILE.name
  const otherName = Array.isArray(PROFILE.othernames)
    ? PROFILE.othernames[0]
    : PROFILE.othernames
  return otherName || PROFILE.name
}

export const getTagline = (locale: SiteLocale) =>
  locale === "ja" ? PROFILE.taglineJa || PROFILE.tagline : PROFILE.tagline

export type ProfileLinkLocation = "header" | "about" | "footer" | "author"

const configuredKeys = Object.keys(PROFILE.links)
const placements = {
  header: ["email", "cv", "googleScholar", "x"],
  about: configuredKeys,
  author: ["github", "linkedin"],
  footer: ["email", ...configuredKeys, "rss"],
}
const nonIdentity = new Set(["cv", "resume", "rss", "email", "calendar"])

export function getProfileLinkHref(
  key: ProfileLinkType,
  locale = DEFAULT_LOCALE,
) {
  const value = PROFILE.links[key]
  if (value) {
    const href = typeof value === "string" ? value : value.href
    return href.replace(/^\/public\//, "/")
  }
  if (key === "email" && PROFILE.email) return `mailto:${PROFILE.email}`
  if (key === "rss") return localizedPath("/rss.xml", locale)
}

/** Keep identity links, accessible labels and placement consistent across pages. */
export function getProfileLinks(
  location: ProfileLinkLocation,
  locale: SiteLocale,
) {
  const setting = PROFILE.linksPlacement?.[location]
  if (setting === false) return []
  const keys = Array.isArray(setting) ? setting : placements[location]
  return keys.flatMap((name) => {
    if (!Object.hasOwn(PROFILE_ICON_MAP, name)) return []
    const key = name as ProfileLinkType
    if (location === "about" && key === "email") return []
    const href = getProfileLinkHref(key, locale)
    if (!href) return []
    const value = PROFILE.links[key]
    const custom = typeof value === "object" && value.label
    const { iconName, label } = PROFILE_ICON_MAP[key]
    return [
      {
        href,
        iconName,
        rel: nonIdentity.has(key) ? undefined : "me",
        label:
          custom && custom !== "platform"
            ? custom
            : key === "email"
              ? getUIStrings(locale).email
              : label,
      },
    ]
  })
}

export const identityURLs = configuredKeys
  .filter((key) => !nonIdentity.has(key))
  .map((key) => getProfileLinkHref(key as ProfileLinkType))
  .filter((href): href is string => !!href && /^https?:\/\//.test(href))
