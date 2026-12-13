import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

export function academicYear(now) {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(now)
  const number = (part) => Number(date.find(({ type }) => part === type).value)
  return number("year") - (number("month") < 4 ? 1 : 0)
}

export function reviewNeeded(entries, now) {
  const current = academicYear(now)
  return entries.some(({ category, startDate, endDate, yearOfStudy }) => {
    if (category !== "education" || endDate || !yearOfStudy) return false
    const start = academicYear(new Date(startDate))
    return current >= start && current !== start + yearOfStudy - 1
  })
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const entries = JSON.parse(
    readFileSync("src/content/experience.json", "utf8"),
  )
  const now = new Date()
  if (reviewNeeded(entries, now)) {
    const prefix = process.env.GITHUB_ACTIONS ? "::warning::" : "Warning: "
    console.warn(
      `${prefix}${academicYear(now)}年度の学年・在籍状況を確認してください。休学・留年などで変更が不要な場合はそのままで構いません。src/content/experience.json の yearOfStudy を参照しています。`,
    )
  } else {
    console.log(`Academic year check: ${academicYear(now)}`)
  }
}
