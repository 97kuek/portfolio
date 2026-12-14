import { existsSync, readFileSync } from "node:fs"
import { resolve } from "node:path"
import { fileURLToPath } from "node:url"

import satori from "satori"
import sharp from "sharp"

import { portrait } from "@/components/profile/portrait"
import type { APIRoute } from "astro"
import type { SocialCard } from "./social-card"

const width = 1200
const height = 630

function readFont(relativePath: string, sourcePath: string): Buffer {
  const modulePath = fileURLToPath(new URL(relativePath, import.meta.url))
  return readFileSync(
    existsSync(modulePath) ? modulePath : resolve(process.cwd(), sourcePath),
  )
}

const regularFont = readFont(
  "../assets/og/DMSans-Regular.ttf",
  "src/assets/og/DMSans-Regular.ttf",
)
const boldFont = readFont(
  "../assets/og/DMSans-Bold.ttf",
  "src/assets/og/DMSans-Bold.ttf",
)

/* DM Sans covers Latin only, so a Japanese title would render as blanks. These
   are Noto Sans JP subset to kana, punctuation and the 3,000 most common kanji
   (see scripts/subset-og-font.mjs). They are read at build time to draw the
   images and never reach a browser, so their size costs nothing at runtime. */
const japaneseRegularFont = readFont(
  "../assets/og/NotoSansJP-Regular-subset.ttf",
  "src/assets/og/NotoSansJP-Regular-subset.ttf",
)
const japaneseBoldFont = readFont(
  "../assets/og/NotoSansJP-Bold-subset.ttf",
  "src/assets/og/NotoSansJP-Bold-subset.ttf",
)

const avatarSize = 48
const avatar = sharp(Reflect.get(portrait.src, "fsPath"))
  .resize(avatarSize * 2, avatarSize * 2, {
    fit: portrait.fit,
    position: portrait.position,
  })
  .png()
  .toBuffer()
  .then((png) => "data:image/png;base64," + png.toString("base64"))

async function readCover(image: SocialCard["image"]) {
  // Astro's proxy exposes fsPath through get(), but hides it from the "in" operator.
  const path = image && Reflect.get(image, "fsPath")
  if (typeof path !== "string") return
  try {
    return await sharp(path)
      .rotate()
      .resize(width, height, { fit: "cover", position: "center" })
      .toBuffer()
  } catch {
    return
  }
}

export async function renderPostImage({
  title,
  description,
  image,
  signature,
}: SocialCard): Promise<Buffer> {
  const [cover, avatarSrc] = await Promise.all([readCover(image), avatar])
  // The portrait has clear space to the left. Other covers carry a short
  // caption on a gradient at the bottom so the illustration stays visible.
  const profile = !signature
  const overlay = cover && !profile
  // Fit short titles on a single line, including mixed Latin and CJK text.
  const ems = Array.from(title).reduce(
    (sum, ch) => sum + (/^[\x20-\x7e]$/.test(ch) ? 0.54 : 1),
    0,
  )
  const fit = Math.floor((width - 128) / ems)
  let titleSize = profile ? 76 : fit >= 42 ? Math.min(fit, 56) : 56
  let textHeight = 0
  let titleHeight = 0
  const render = (size: number) =>
    satori(
      <div
        style={{
          display: "flex",
          width,
          height,
          fontFamily: "DM Sans, Noto Sans JP",
          color: overlay ? "white" : "#142E50",
          padding: profile ? "74px 64px" : "60px 64px 72px",
          alignItems: profile ? "flex-start" : "flex-end",
          ...(overlay
            ? {
                backgroundImage:
                  "linear-gradient(to bottom, rgba(8,16,35,0) 32%, rgba(8,16,35,0.78) 77%, rgba(8,16,35,0.95) 100%)",
              }
            : {}),
        }}
      >
        <div
          id="caption"
          style={{
            display: "flex",
            flexDirection: "column",
            width: profile ? 540 : width - 128,
          }}
        >
          <div
            id="card-title"
            style={{ fontSize: size, fontWeight: 700, lineHeight: 1.15 }}
          >
            {title}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              fontSize: profile ? 28 : 27,
              marginTop: 14,
              lineHeight: 1.3,
            }}
          >
            {signature && (
              <img
                alt=""
                src={avatarSrc}
                width={avatarSize}
                height={avatarSize}
                style={{
                  marginRight: 14,
                  borderRadius: "50%",
                  border: "2px solid white",
                }}
              />
            )}
            <span>{signature ?? description}</span>
          </div>
        </div>
      </div>,
      {
        width,
        height,
        onNodeDetected(node) {
          if (node.props.id === "caption") textHeight = node.height
          if (node.props.id === "card-title") titleHeight = node.height
        },
        fonts: [
          { name: "DM Sans", data: regularFont, weight: 400, style: "normal" },
          { name: "DM Sans", data: boldFont, weight: 700, style: "normal" },
          {
            name: "Noto Sans JP",
            data: japaneseRegularFont,
            weight: 400,
            style: "normal",
          },
          {
            name: "Noto Sans JP",
            data: japaneseBoldFont,
            weight: 700,
            style: "normal",
          },
        ],
      },
    )

  let svg = await render(titleSize)
  // Mixed scripts can wrap the final character despite the width estimate.
  while (
    !profile &&
    fit >= 42 &&
    titleHeight > titleSize * 1.5 &&
    titleSize > 40
  ) {
    titleSize -= 2
    svg = await render(titleSize)
  }
  for (
    let size = titleSize - 4;
    textHeight > (profile ? 162 : 202) && size >= 28;
    size -= 4
  ) {
    svg = await render(size)
  }
  const base = cover
    ? sharp(cover)
    : sharp({ create: { width, height, channels: 3, background: "#FFF0D6" } })
  return base
    .composite([{ input: Buffer.from(svg) }])
    .png({ compressionLevel: 9, palette: true, colours: 256, dither: 0.3 })
    .toBuffer()
}

export const serveCard: APIRoute<SocialCard> = async ({ props }) => {
  const png = await renderPostImage(props)
  return new Response(new Uint8Array(png), {
    headers: { "content-type": "image/png" },
  })
}
