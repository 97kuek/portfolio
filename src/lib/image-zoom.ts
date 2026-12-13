interface Point {
  x: number
  y: number
}

const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(value, limit))

export function bindImageZoom(
  dialog: HTMLDialogElement,
  image: HTMLImageElement,
  signal: AbortSignal,
) {
  const stage = image.parentElement!
  const pointers = new Map<number, Point>()
  let zoom = 1
  let x = 0
  let y = 0

  function move(scale: number, left = 0, top = 0) {
    zoom = scale
    const {
      clientWidth: width,
      clientHeight: height,
      naturalWidth,
      naturalHeight,
    } = image
    // Clamp to the actual object-fit: contain rectangle, excluding letterboxing.
    const fit =
      naturalWidth && naturalHeight
        ? Math.min(width / naturalWidth, height / naturalHeight)
        : 0
    x = clamp(left, Math.max(0, (naturalWidth * fit * zoom - width) / 2))
    y = clamp(top, Math.max(0, (naturalHeight * fit * zoom - height) / 2))
    image.style.transform =
      zoom === 1 ? "" : `translate(${x}px, ${y}px) scale(${zoom})`
    stage.toggleAttribute("data-zoomed", zoom > 1)
  }

  function point(event: MouseEvent) {
    const bounds = stage.getBoundingClientRect()
    return {
      x: event.clientX - bounds.left - bounds.width / 2,
      y: event.clientY - bounds.top - bounds.height / 2,
    }
  }

  function gesture() {
    const [a, b = a] = pointers.values()
    return {
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
      distance: Math.hypot(b.x - a.x, b.y - a.y),
    }
  }

  stage.addEventListener(
    "pointerdown",
    (event) => {
      if (event.button !== 0 || pointers.size >= 2) return
      stage.setPointerCapture(event.pointerId)
      pointers.set(event.pointerId, point(event))
    },
    { signal },
  )
  stage.addEventListener(
    "pointermove",
    (event) => {
      if (!pointers.has(event.pointerId)) return
      const before = gesture()
      pointers.set(event.pointerId, point(event))
      const after = gesture()
      const next = before.distance
        ? Math.min(6, Math.max(1, (zoom * after.distance) / before.distance))
        : zoom
      // Keep the same pixel under the pinch midpoint as the fingers move.
      move(
        next,
        after.x + ((x - before.x) * next) / zoom,
        after.y + ((y - before.y) * next) / zoom,
      )
    },
    { signal },
  )
  stage.addEventListener(
    "lostpointercapture",
    (event) => pointers.delete(event.pointerId),
    { signal },
  )
  stage.addEventListener(
    "dblclick",
    (event) => {
      const center = point(event)
      if (zoom > 1) move(1)
      else move(2, -center.x, -center.y)
    },
    { signal },
  )

  dialog.addEventListener(
    "keydown",
    (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      switch (event.key) {
        case "+":
        case "=":
          move(Math.min(6, zoom * 1.5), x * 1.5, y * 1.5)
          break
        case "-":
          move(Math.max(1, zoom / 1.5), x / 1.5, y / 1.5)
          break
        case "0":
          move(1)
          break
        case "ArrowLeft":
          move(zoom, x + 48, y)
          break
        case "ArrowRight":
          move(zoom, x - 48, y)
          break
        case "ArrowUp":
          move(zoom, x, y + 48)
          break
        case "ArrowDown":
          move(zoom, x, y - 48)
          break
        default:
          return
      }
      event.preventDefault()
    },
    { signal },
  )
  dialog.addEventListener(
    "close",
    () => {
      pointers.clear()
      move(1)
    },
    { signal },
  )
  window.addEventListener(
    "resize",
    () => {
      if (dialog.open) move(zoom, x, y)
    },
    { signal },
  )
}
