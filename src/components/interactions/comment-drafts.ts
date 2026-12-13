interface Draft {
  author: string
  body: string
}

// Keep drafts across client-side navigation when tab storage is blocked.
const drafts = new Map<string, Draft>()
const draftKey = (target: string) => `comment-draft:${target}`

export function readDraft(target: string): Draft | undefined {
  const key = draftKey(target)
  if (drafts.has(key)) return drafts.get(key)
  try {
    const value = JSON.parse(sessionStorage.getItem(key) ?? "null")
    if (typeof value?.author === "string" && typeof value.body === "string")
      return value
  } catch {
    // The stored value may be corrupt or inaccessible.
  }
  return undefined
}

export function saveDraft(target: string, form: HTMLFormElement): Draft {
  const key = draftKey(target)
  const data = new FormData(form)
  const author = data.get("author")
  const body = data.get("body")
  const draft = {
    author: typeof author === "string" ? author : "",
    body: typeof body === "string" ? body : "",
  }
  try {
    if (draft.author || draft.body)
      sessionStorage.setItem(key, JSON.stringify(draft))
    else sessionStorage.removeItem(key)
    drafts.delete(key)
  } catch {
    // A failed write leaves an older value in storage.
    drafts.set(key, draft)
  }
  return draft
}
