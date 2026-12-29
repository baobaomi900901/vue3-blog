import { onBeforeUnmount, ref } from 'vue'

export function useCoverPreview(menu) {
  const canvas = ref(null)
  const hovered = ref(false)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const image = new Image()
  let source, frame
  let progress = 0
  let x, y, width, height

  function position() {
    const list = menu.value
    const bounds = list.getBoundingClientRect()
    const header = list.firstElementChild.offsetHeight
    const aspect = image.naturalWidth / image.naturalHeight
    width = Math.min(800, list.clientWidth * 0.56, (bounds.height - header) * 0.82 * aspect)
    height = width / aspect
    const left = Math.max(0, Math.min(x - bounds.left - width / 2, list.clientWidth - width))
    const top = Math.max(header, Math.min(y - bounds.top + 20 - height / 2, bounds.height - height))
    const style = canvas.value.style
    style.width = width + 'px'
    style.height = height + 'px'
    style.transform = `translate3d(${left}px, ${top}px, 0)`
  }

  // Keep the CSS size fixed while increasing the number of pixels in the bitmap.
  function animate(target) {
    cancelAnimationFrame(frame)
    const start = performance.now()
    const from = progress
    const duration = Math.max(1, Math.abs(target - from) * (target ? 800 : 280))
    function draw(now) {
      const t = reduced.matches ? 1 : Math.min(1, Math.max(0, now - start) / duration)
      progress = from + (target - from) * t
      const scale = Math.max(0.01, progress ** 3) * window.devicePixelRatio
      const el = canvas.value
      el.width = Math.max(1, Math.round(width * scale))
      el.height = Math.max(1, Math.round(height * scale))
      el.getContext('2d').drawImage(image, 0, 0, el.width, el.height)
      el.style.opacity = Math.min(1, progress * 6)
      if (t < 1) frame = requestAnimationFrame(draw)
      else if (!target) clear()
    }
    draw(start)
  }

  function preview(cover, event) {
    if (event.pointerType !== 'mouse') return
    x = event.clientX
    y = event.clientY
    if (source === cover) {
      if (hovered.value) position()
      return
    }
    // Crossing straight into another row keeps the preview moving without a blank frame.
    cancelAnimationFrame(frame)
    progress = Math.min(progress, 0.32)
    source = cover
    image.onload = () => {
      position()
      canvas.value.hidden = false
      hovered.value = true
      animate(1)
    }
    image.src = cover
  }

  function leave() {
    source = null
    image.onload = null
    if (!hovered.value) return clear()
    hovered.value = false
    animate(0)
  }

  function clear() {
    cancelAnimationFrame(frame)
    source = null
    image.onload = null
    progress = 0
    hovered.value = false
    canvas.value.hidden = true
  }

  image.onerror = clear
  onBeforeUnmount(() => {
    image.onerror = null
    clear()
  })
  return { canvas, hovered, preview, leave, clear }
}
