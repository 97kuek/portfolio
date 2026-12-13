#!/usr/bin/env node
import { readFileSync } from "node:fs"
import { git, translationWarnings } from "./content-history.mjs"

function comparisonBase(root) {
  if (process.env.GITHUB_EVENT_PATH) {
    const event = JSON.parse(
      readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"),
    )
    const base = event.pull_request?.base?.sha ?? event.before
    if (/^[0-9a-f]{40}$/.test(base) && !/^0+$/.test(base)) {
      return event.pull_request
        ? git(root, "merge-base", base, "HEAD").trim()
        : base
    }
  }
  return git(root, "status", "--porcelain", "--", "src/content/")
    ? "HEAD"
    : "HEAD^"
}

try {
  const root = process.cwd()
  const warnings = translationWarnings(root, comparisonBase(root))
  const prefix = process.env.GITHUB_ACTIONS ? "::warning::" : "Warning: "
  for (const { collection, review } of warnings) {
    const language = review === "en" ? "英語" : "日本語"
    console.warn(
      `${prefix}${collection} の片方の言語だけが更新されました。${language}版の確認をお願いします。`,
    )
  }
  console.log(`Translation pairs requiring review: ${warnings.length}`)
} catch {
  console.warn(
    "Translation check skipped. A comparison revision or content was unavailable.",
  )
}
