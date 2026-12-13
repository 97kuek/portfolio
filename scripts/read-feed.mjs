import { XMLParser } from "fast-xml-parser"

const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: false,
  isArray: (_, path) => path === "rss.channel.item",
})

/** @param {string} xml */
export function readFeed(xml) {
  const items = parser.parse(xml).rss.channel.item ?? []
  return items.map((item) => ({
    path: new URL(item.link).pathname,
    title: item.title,
    description: item.description ?? "",
    guid: item.guid?.["#text"],
    creator: [item["dc:creator"]].flat().join(", "),
    updated: item["atom:updated"],
    thumbnail: item["media:thumbnail"]?.["@_url"],
  }))
}
