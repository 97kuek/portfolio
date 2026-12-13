import { getImage } from "astro:assets"
import { profileImagePath } from "@/lib/social-card"
import { getCollection } from "astro:content"

import { SITE, getSiteDescription } from "@site-config"
import { portrait as profilePortrait } from "@/components/profile/portrait"
import {
  getTagline,
  getDisplayName,
  identityURLs,
} from "@/components/profile/helper"
import {
  DEFAULT_LOCALE,
  getLocaleTag,
  getOtherLocale,
  getSiteLocale,
  localizedPath,
  stripLocalePrefix,
  type SiteLocale,
} from "@/lib/i18n"

export interface PageMetadata {
  title?: string
  description?: string
  image?: string | URL
  noindex?: boolean
  type?: "website" | "article" | "profile"
  schemaType?: "WebPage" | "ProfilePage" | "BlogPosting" | "SoftwareSourceCode"
  publishedTime?: Date
  modifiedTime?: Date
  author?: string
  tags?: string[]
  section?: string
  codeRepository?: string
  programmingLanguages?: string[]
}

const getProfileDetails = async (locale: SiteLocale, origin: URL) => {
  const [portrait, experience] = await Promise.all([
    getImage(profilePortrait),
    getCollection("experience", ({ data }) => !data.endDate),
  ])
  const organizations = (category: "work" | "education") =>
    experience
      .filter(({ data }) => data.category === category)
      .map(({ data }) => ({
        "@type":
          category === "work" ? "Organization" : "EducationalOrganization",
        name: locale === "en" ? data.orgEn || data.org : data.org,
        url: data.orgUrl,
      }))
  return {
    image: new URL(portrait.src, origin).href,
    worksFor: organizations("work"),
    affiliation: organizations("education"),
  }
}

export async function getPageMetadata(
  page: PageMetadata & { hasTranslation: boolean },
  pathname: string,
  origin: URL,
) {
  const locale = getSiteLocale(pathname)
  const otherLocale = getOtherLocale(locale)
  const siteName = getDisplayName(locale)
  const otherName = getDisplayName(otherLocale)
  const type = page.type ?? "website"
  const schemaType =
    page.schemaType ?? (type === "article" ? "BlogPosting" : "WebPage")
  const isProfile = schemaType === "ProfilePage"
  const tagline = getTagline(locale)
  const title =
    isProfile || !page.title || page.title === siteName
      ? `${siteName} | ${tagline}`
      : `${page.title} | ${siteName}`
  const description =
    page.description?.replace(/\s+/g, " ").trim() || getSiteDescription(locale)
  const canonicalURL = new URL(pathname, origin).href
  const defaultImage =
    type === "article" ? SITE.defaultPostImage : SITE.defaultPageImage
  const image = new URL(
    page.image || defaultImage || profileImagePath(locale),
    origin,
  ).href
  const alternateUrl = (target: SiteLocale) =>
    new URL(localizedPath(stripLocalePrefix(pathname), target), origin).href
  const languageAlternates = page.hasTranslation
    ? [
        { hreflang: "ja", href: alternateUrl("ja") },
        { hreflang: "en", href: alternateUrl("en") },
        { hreflang: "x-default", href: alternateUrl(DEFAULT_LOCALE) },
      ]
    : []

  // The profile URLs are localized. The person behind both versions has one ID.
  const person = {
    "@type": "Person",
    "@id": new URL("/#person", origin).href,
    name: siteName,
    alternateName: otherName,
    url: new URL(localizedPath("/", locale), origin).href,
    sameAs: identityURLs,
  }
  const author =
    page.author && ![siteName, otherName, SITE.author].includes(page.author)
      ? { "@type": "Person", name: page.author }
      : person
  const structuredData = {
    "@context": "https://schema.org",
    "@type": schemaType,
    name: isProfile ? siteName : page.title || siteName,
    description,
    url: canonicalURL,
    image,
    inLanguage: getLocaleTag(locale),
    ...(isProfile
      ? {
          mainEntity: {
            ...person,
            description,
            ...(await getProfileDetails(locale, origin)),
          },
          isPartOf: {
            "@type": "WebSite",
            url: new URL("/", origin).href,
            name: getDisplayName(DEFAULT_LOCALE),
            alternateName: SITE.author,
          },
        }
      : { author }),
    ...(schemaType === "BlogPosting" && {
      headline: page.title || title,
      mainEntityOfPage: { "@type": "WebPage", "@id": canonicalURL },
      publisher: author === person ? { "@id": person["@id"] } : person,
      articleSection: page.section,
    }),
    ...(schemaType === "SoftwareSourceCode" && {
      creator: { "@id": person["@id"] },
      codeRepository: page.codeRepository,
      programmingLanguage: page.programmingLanguages?.length
        ? page.programmingLanguages
        : undefined,
    }),
    datePublished: page.publishedTime?.toISOString(),
    dateModified: page.modifiedTime?.toISOString(),
    keywords: page.tags?.join(", ") || undefined,
  }

  return {
    title,
    siteName,
    type,
    description,
    image,
    canonicalURL,
    languageAlternates,
    author: author.name,
    authorURL: author === person ? person.url : undefined,
    profileLinks: isProfile ? person.sameAs : [],
    ogLocale: getLocaleTag(locale).replace("-", "_"),
    ogAlternate: page.hasTranslation
      ? getLocaleTag(otherLocale).replace("-", "_")
      : undefined,
    // JSON-LD is inserted as raw script text. Quotes alone don't protect HTML.
    jsonLd: JSON.stringify(structuredData).replaceAll("<", "\\u003c"),
  }
}
