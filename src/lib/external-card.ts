import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { decodeHTML } from "entities"
import sharp from "sharp"
import { parse, ELEMENT_NODE, TEXT_NODE } from "ultrahtml"
import { querySelectorAll } from "ultrahtml/selector"
import { requestPublic } from "../../scripts/public-fetch.mjs"

interface Preview {
  title?: string
  description?: string
  thumbnail?: string
}

async function download(url: URL, image: boolean, signal: AbortSignal) {
  const response = await requestPublic(url, { signal })
  const limit = image ? 4_000_000 : 512_000
  const mime = response.headers["content-type"]
    ?.split(";")[0]
    .trim()
    .toLowerCase()
  const supported = image
    ? /^image\/(?:jpeg|png|webp|avif|gif)$/
    : /^text\/html$/
  try {
    if (response.statusCode !== 200 || !supported.test(mime ?? ""))
      throw new Error("Unavailable preview")
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of response) {
      size += chunk.length
      if (size > limit && image) throw new Error("Oversized image")
      chunks.push(chunk)
      if (!image && (size >= limit || /<\/head>/i.test(chunk.toString()))) break
    }
    return { url: response.responseUrl, data: Buffer.concat(chunks) }
  } finally {
    response.destroy()
  }
}

function readHead(html: string) {
  const fields = new Map<string, string>()
  const head = parse(html.split(/<\/head>|<body\b/i, 1)[0])
  for (const node of querySelectorAll(head, "meta,title")) {
    if (node.type !== ELEMENT_NODE) continue
    const { property, name, content } = node.attributes
    const key =
      node.name === "title" ? "title" : (property || name)?.toLowerCase()
    const value =
      key === "title"
        ? node.children
            .filter((child) => child.type === TEXT_NODE)
            .map((child) => child.value)
            .join("")
        : content
    if (key && value && !fields.has(key))
      fields.set(key, decodeHTML(value).replace(/\s+/g, " ").trim())
  }
  return {
    title:
      fields.get("og:title") ||
      fields.get("twitter:title") ||
      fields.get("title"),
    description:
      fields.get("og:description") ||
      fields.get("description") ||
      fields.get("twitter:description"),
    image: fields.get("og:image") || fields.get("twitter:image"),
  }
}

async function preview(url: URL, load: typeof download): Promise<Preview> {
  const signal = AbortSignal.timeout(6000)
  const page = await load(url, false, signal)
  const head = readHead(page.data.toString("utf8"))
  const result: Preview = {
    title: head.title?.slice(0, 150),
    description: head.description?.slice(0, 300),
  }
  if (head.image) {
    try {
      const { data } = await load(new URL(head.image, page.url), true, signal)
      const source = sharp(data, { limitInputPixels: 16_000_000 })
      const { format } = await source.metadata()
      if (!["jpeg", "png", "webp", "heif", "gif"].includes(format))
        return result
      const bytes = await source
        .autoOrient()
        .resize(224, 144)
        .webp({ quality: 76 })
        .toBuffer()
      result.thumbnail = "data:image/webp;base64," + bytes.toString("base64")
    } catch {
      // A missing image should not discard a usable title.
    }
  }
  return result
}

const week = 7 * 86400000

// Keep this build-only. No reader requests a third-party pixel or sends the
// referring article to the destination just by scrolling past its preview.
export function createCardLoader(directory: string, load = download) {
  const pending = new Map<string, Promise<Preview | undefined>>()
  async function cached(url: URL) {
    const file = join(
      directory,
      createHash("sha256").update(url.href).digest("hex") + ".json",
    )
    let old: { saved: number; card: Preview } | undefined
    try {
      old = JSON.parse(await readFile(file, "utf8"))
      if (old?.card && Date.now() - old.saved < week) return old.card
    } catch {
      // First build or incomplete cache.
    }
    const card = await preview(url, load).catch(() => undefined)
    if (!card || !(card.title || card.description || card.thumbnail))
      return old?.card
    try {
      await mkdir(directory, { recursive: true })
      await writeFile(file, JSON.stringify({ saved: Date.now(), card }))
    } catch {
      // Read-only builds can still display the freshly fetched metadata.
    }
    return card
  }
  return (input: URL) => {
    const url = new URL(input)
    url.hash = ""
    const existing = pending.get(url.href)
    if (existing) return existing
    const task = cached(url)
    pending.set(url.href, task)
    return task
  }
}

export const getExternalCard = createCardLoader(
  "node_modules/.cache/link-cards",
)
