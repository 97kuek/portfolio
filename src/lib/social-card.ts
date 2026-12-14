import { createHash } from "node:crypto"
import type { ImageMetadata } from "astro"
import type { CollectionEntry } from "astro:content"

import { getTagline, getDisplayName } from "@/components/profile/helper"
import { portrait } from "@/components/profile/portrait"
import type { SiteLocale } from "@/lib/i18n"

type Entry = CollectionEntry<"blog" | "projects">
export type SocialCard = {
  title: string
  signature?: string
  description?: string
  image?: ImageMetadata
}

export const profileCard = (locale: SiteLocale): SocialCard => ({
  title: getDisplayName(locale),
  description: getTagline(locale),
  image: portrait.src,
})

function entryCard({ data }: Entry): SocialCard {
  return {
    title: data.title,
    signature: getDisplayName(data.lang),
    image: data.image,
  }
}

export const entryCardPaths = (entries: Entry[]) =>
  entries.map((entry) => ({
    params: { id: entry.id },
    props: entryCard(entry),
  }))

// Reading src on Astro's live metadata marks the original for publication.
// The detached copy has the same content-hashed filename without that effect.
function imageSource(image: SocialCard["image"]) {
  if (!image) return
  return ((Reflect.get(image, "clone") as ImageMetadata | undefined) ?? image)
    .src
}

// Keep the public file path stable. A new cover or text gets a fresh share URL.
// Bump the layout revision when the renderer or its fonts change.
function cardURL(path: string, { image, ...text }: SocialCard) {
  const avatar = text.signature && imageSource(portrait.src)
  const version = createHash("sha256")
    .update(JSON.stringify([7, text, imageSource(image), avatar]))
    .digest("hex")
    .slice(0, 12)
  return `/og/${path}.png?v=${version}`
}

export const ogImagePath = (entry: Entry) =>
  cardURL(`${entry.collection}/${entry.id}`, entryCard(entry))

export const profileImagePath = (locale: SiteLocale) =>
  cardURL(`profile/${locale}`, profileCard(locale))
