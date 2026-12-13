#!/usr/bin/env node
import path from "node:path"
import { collectLinks } from "./site-links.mjs"

const { broken, pageCount } = await collectLinks(path.resolve("dist"))
for (const { source, href } of broken) console.error(`${source} → ${href}`)
console.log(
  `Checked ${pageCount} pages and fragments. Found ${broken.length} broken internal links.`,
)
if (broken.length) process.exitCode = 1
