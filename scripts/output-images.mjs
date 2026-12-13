import { readFile, readdir } from "node:fs/promises"
import path from "node:path"

// Imports in unpublished Markdown can still cause Vite to emit an original.
// Only prune generated raster assets, never public images or social cards.
// A filename anywhere in the output (including CSS, JS or srcset) keeps it.
export async function unusedImages(root) {
  const files = await readdir(root, { recursive: true, withFileTypes: true })
  const candidates = []
  const documents = []
  const assets = path.join(root, "_astro")
  for (const entry of files) {
    if (!entry.isFile()) continue
    if (
      entry.parentPath === assets &&
      /\.(?:png|jpe?g|webp|avif|gif)$/i.test(entry.name)
    ) {
      candidates.push(entry.name)
    }
    if (/\.(?:html|xml|css|m?js|json|webmanifest|svg|txt)$/i.test(entry.name)) {
      documents.push(
        await readFile(path.join(entry.parentPath, entry.name), "utf8"),
      )
    }
  }
  const output = documents.join("\n")
  return candidates
    .filter(
      (name) =>
        !output.includes(name) && !output.includes(encodeURIComponent(name)),
    )
    .map((name) => path.join(assets, name))
}
