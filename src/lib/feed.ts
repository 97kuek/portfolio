import { getImage } from "astro:assets"
import { escapeUTF8 } from "entities"
import { getAuthorName } from "@/lib/blog/author"
import rss from "@astrojs/rss"
import type { APIContext } from "astro"

import { getSiteDescription, SITE } from "@site-config"
import { getDisplayName } from "@/components/profile/helper"
import { getPostsInLocale, withMetadata } from "@/lib/blog/listing"
import { getContentHref } from "@/lib/content-locale"
import { getLocaleTag, localizedPath, type SiteLocale } from "@/lib/i18n"

/**
 * One feed per language. A reader who subscribes from the Japanese pages
 * should not start receiving the English translations of the same posts.
 */
export const buildFeed = async (context: APIContext, locale: SiteLocale) => {
  const posts = await withMetadata(await getPostsInLocale(locale))
  const origin = context.site ?? SITE.href
  const home = new URL(localizedPath("/", locale), origin)
  const self = new URL(context.url.pathname, origin).href
  // @astrojs/rss derives each GUID from its trailing-slash link. Override
  // only the link so readers keep the same IDs for already published posts.
  const canonicalLink = (url: URL) => `<link>${escapeUTF8(url.href)}</link>`

  return rss({
    title: getDisplayName(locale),
    description: getSiteDescription(locale),
    site: home,
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
      dc: "http://purl.org/dc/elements/1.1/",
      media: "http://search.yahoo.com/mrss/",
    },
    customData: `${canonicalLink(home)}
      <language>${getLocaleTag(locale)}</language>
      <atom:link href="${self}" rel="self" type="application/rss+xml"/>`,
    items: await Promise.all(
      posts.map(async ({ post: { id, data }, meta }) => {
        const link = getContentHref("blog", id, data)
        const image =
          data.image &&
          (await getImage({
            src: data.image,
            width: 480,
            height: 270,
            fit: "cover",
            format: "jpeg",
            quality: 80,
          }))
        const authors = meta.authors.map((author) =>
          author.name === SITE.author
            ? getDisplayName(locale)
            : getAuthorName(author, locale),
        )
        const updated = data.updatedAt ?? data.createdAt
        return {
          title: data.title,
          description: data.description,
          pubDate: data.createdAt,
          categories: data.tags,
          link,
          customData: [
            canonicalLink(new URL(link, origin)),
            ...authors.map(
              (name) => `<dc:creator>${escapeUTF8(name)}</dc:creator>`,
            ),
            `<atom:updated>${updated.toISOString()}</atom:updated>`,
            image
              ? `<media:thumbnail url="${escapeUTF8(new URL(image.src, origin).href)}" width="480" height="270"/>`
              : "",
          ].join(""),
        }
      }),
    ),
  })
}
