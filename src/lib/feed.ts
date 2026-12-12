import rss from "@astrojs/rss"
import type { APIContext } from "astro"

import { getSiteDescription, SITE } from "@site-config"
import { getDisplayName } from "@/components/profile/helper"
import { getPostsInLocale } from "@/lib/blog/listing"
import { getContentHref } from "@/lib/content-locale"
import { getLocaleTag, localizedPath, type SiteLocale } from "@/lib/i18n"

/**
 * One feed per language. A reader who subscribes from the Japanese pages
 * should not start receiving the English translations of the same posts.
 */
export const buildFeed = async (context: APIContext, locale: SiteLocale) => {
  const posts = await getPostsInLocale(locale)
  const origin = context.site ?? SITE.href
  const home = new URL(localizedPath("/", locale), origin)
  const self = new URL(context.url.pathname, origin).href
  // @astrojs/rss derives each GUID from its trailing-slash link. Override
  // only the link so readers keep the same IDs for already published posts.
  const canonicalLink = (url: URL) =>
    `<link>${url.href.replaceAll("&", "&amp;")}</link>`

  return rss({
    title: getDisplayName(locale),
    description: getSiteDescription(locale),
    site: home,
    xmlns: { atom: "http://www.w3.org/2005/Atom" },
    customData: `${canonicalLink(home)}
      <language>${getLocaleTag(locale)}</language>
      <atom:link href="${self}" rel="self" type="application/rss+xml"/>`,
    items: posts.map(({ id, data }) => {
      const link = getContentHref("blog", id, data)
      return {
        title: data.title,
        description: data.description,
        pubDate: data.createdAt,
        categories: data.tags,
        link,
        customData: canonicalLink(new URL(link, origin)),
      }
    }),
  })
}
