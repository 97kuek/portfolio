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
    return heading ? [{ link, heading, top: 0, active: false }] : []
  })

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
    const first = entries.find((entry) => entry.active)?.link
    if (!first) return
    const top =
      first.getBoundingClientRect().top - panel.getBoundingClientRect().top
    panel.scrollTop += top - (panel.clientHeight - first.offsetHeight) / 2
  })

  function measure() {
    const y = window.scrollY
    for (const entry of entries) {
      entry.top = entry.heading.getBoundingClientRect().top + y
    }
  }

  function update(progress: number, top: number, bottom: number) {
    if (ring) ring.style.strokeDashoffset = String(100 * (1 - progress))
    const percent = String(Math.round(progress * 100))
    if (meter && meter.getAttribute("aria-valuenow") !== percent) {
      meter.setAttribute("aria-valuenow", percent)
    }
    let changed = false
    for (const [i, entry] of entries.entries()) {
      const active =
        entry.top <= bottom && (entries[i + 1]?.top ?? Infinity) >= top
      if (active === entry.active) continue
      entry.active = active
      entry.link.toggleAttribute("data-active", active)
      changed = true
    }
    if (changed && title) {
      const labels = entries
        .filter((entry) => entry.active)
        .map((entry) => entry.link.textContent?.trim())
      title.textContent = labels.join(", ") || title.dataset.defaultLabel || ""
    }
  }

  return { measure, update, disconnect: () => events.abort() }
}
