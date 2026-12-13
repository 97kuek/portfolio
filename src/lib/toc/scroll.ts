/** Bind only to the current page. The header drives the bar and ring together. */
export function bindTableOfContents(nav: HTMLElement) {
  const details = nav.querySelector("details")
  const panel = nav.querySelector<HTMLElement>("[data-scroll-area]")
  const title = nav.querySelector<HTMLElement>("toc-current")
  const ring = nav.querySelector<SVGCircleElement>(
    "#mobile-toc-progress-circle",
  )
  const meter = nav.querySelector("[role=progressbar]")
  const entries = Array.from(
    nav.querySelectorAll<HTMLElement>("[data-heading-link]"),
  ).flatMap((link) => {
    const heading = document.getElementById(link.dataset.headingLink ?? "")
    return heading ? [{ link, heading, top: 0 }] : []
  })
  let current: (typeof entries)[number] | undefined
  let anchorOffset = 0
  let lastProgress = -1

  const events = new AbortController()
  const { signal } = events
  function dismiss(event: Event) {
    if (!details?.open || !(event.target instanceof Element)) return
    if (
      !details.contains(event.target) ||
      (event.target.closest("[data-heading-link]") && event.type === "click")
    )
      details.open = false
  }
  document.addEventListener("click", dismiss, { signal })
  document.addEventListener("focusin", dismiss, { signal })
  document.addEventListener(
    "keydown",
    (event) => {
      if (!details?.open || event.key !== "Escape") return
      event.preventDefault()
      details.open = false
      details.querySelector("summary")?.focus({ preventScroll: true })
    },
    { signal },
  )
  details?.addEventListener("toggle", () => {
    if (!details.open || !panel) return
    if (!current) {
      panel.scrollTop = 0
      return
    }
    const { link } = current
    const top =
      link.getBoundingClientRect().top - panel.getBoundingClientRect().top
    panel.scrollTop += top - (panel.clientHeight - link.offsetHeight) / 2
  })

  function measure() {
    // Use the same reading line for native hash jumps and manual scrolling.
    anchorOffset =
      parseFloat(
        getComputedStyle(document.documentElement).scrollPaddingBlockStart,
      ) || 0
    const y = window.scrollY
    for (const entry of entries) {
      entry.top = entry.heading.getBoundingClientRect().top + y
    }
  }

  function update(progress: number, y: number) {
    if (progress !== lastProgress) {
      if (ring) ring.style.strokeDashoffset = String(100 * (1 - progress))
      const percent = Math.floor(progress * 100)
      if (percent !== Math.floor(lastProgress * 100))
        meter?.setAttribute("aria-valuenow", String(percent))
      lastProgress = progress
    }

    // Scrolling to a fragment rounds the final position to a device pixel.
    const line = y + anchorOffset + 1
    const next = entries.findLast((entry) => entry.top <= line)
    if (next === current) return
    current?.link.removeAttribute("aria-current")
    current = next
    current?.link.setAttribute("aria-current", "location")
    if (title)
      title.textContent =
        current?.link.textContent?.trim() || title.dataset.defaultLabel || ""
  }

  return { measure, update, disconnect: () => events.abort() }
}
