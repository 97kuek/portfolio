// Sätteri auto-links bare URLs. Only match a paragraph containing the URL
// itself. Named links, inline links, code and linked images stay untouched.
export function splitLinkCards(html: string) {
  const pattern = /<p><a href="(https?:\/\/[^"<>\s]+)"[^>]*>\1<\/a><\/p>/g
  const parts: (string | URL)[] = []
  let cursor = 0
  for (const match of html.matchAll(pattern)) {
    const href = match[1].replaceAll("&amp;", "&")
    if (!URL.canParse(href)) continue
    const url = new URL(href)
    if (url.username || url.password) continue
    parts.push(html.slice(cursor, match.index), url)
    cursor = match.index + match[0].length
  }
  parts.push(html.slice(cursor))
  return parts
}
