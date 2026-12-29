import * as T from 'three'
import { groundY } from './layout'

// The text and its hit regions share one horizontal plane. The camera never
// changes its transform, only the responsive layout does.
export function createFloorMenu(s, element, requestFrame) {
  const name = element.querySelector('strong').textContent
  const role = element.querySelector('p').textContent
  const links = Array.from(element.querySelectorAll('button'), button => ({
    floor: button.dataset.target,
    text: button.textContent.trim(),
  }))
  const mask = s.texture(1024, 512, () => {})
  mask.encoding = T.LinearEncoding
  const ctx = mask.image.getContext('2d')
  const ink = s.basic(0xffffff, 0xffffff, { alphaMap: mask, transparent: true, depthWrite: false })
  // Restore contrast at glyph edges after filtering the mask at a grazing angle.
  ink.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphamap_fragment>',
      '#include <alphamap_fragment>\n diffuseColor.a = smoothstep(0.085, 0.98, diffuseColor.a);'
    )
  }
  const geometry = new T.PlaneGeometry(1, 1).translate(0.5, -0.5, 0).rotateX(-Math.PI / 2)
  const plane = s.mesh(s.root, geometry, ink)
  plane.name = 'Studio floor menu'
  plane.matrixAutoUpdate = false
  let compact, highlighted

  function draw() {
    const height = compact ? 168 : 304
    const rowHeight = compact ? 54 : 44
    ctx.setTransform(2, 0, 0, 512 / height, 0, 0)
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, 512, height)
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'middle'
    ctx.font = '700 62px "Segoe UI", sans-serif'
    ctx.fillText(name, 6, 38)
    ctx.fillStyle = '#bbb'
    ctx.font = '600 29px "Segoe UI", sans-serif'
    ctx.fillText(role, 8, 89, 496)
    ctx.font = compact ? '500 30px "Segoe UI", sans-serif' : '400 38px "Segoe UI", sans-serif'
    let x = 8
    links.forEach((link, i) => {
      const y = compact ? 131 : 134 + rowHeight * i
      const end = x + ctx.measureText(link.text).width
      ctx.fillStyle = link.floor === highlighted ? '#fff' : '#ddd'
      ctx.fillText(link.text, x, y)
      if (link.floor === highlighted) {
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = 3
        ctx.lineJoin = ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(end + 10, y)
        ctx.lineTo(end + 36, y)
        ctx.moveTo(end + 25, y - 10)
        ctx.lineTo(end + 36, y)
        ctx.lineTo(end + 25, y + 10)
        ctx.stroke()
      }
      link.bounds = new T.Box2(
        new T.Vector2((x - 8) / 512, 1 - (y + rowHeight / 2) / height),
        new T.Vector2((end + 42) / 512, 1 - (y - rowHeight / 2) / height)
      )
      if (compact) x = end + 52
    })
    mask.needsUpdate = true
  }
  function highlight(id) {
    if (highlighted === id) return
    highlighted = id
    draw()
    requestFrame()
  }
  function resize(width, height, pixelsPerUnit) {
    const short = height <= 616 && width >= height
    if (short !== compact) {
      compact = short
      draw()
    }
    const size = Math.min(T.MathUtils.clamp(height / 800, 0.82, 1.6), width / 350, height / 460)
    const scale = size * 61 / pixelsPerUnit
    const left = Math.min(0.9, (width / 2 - (compact ? 352 : 296) * size) / pixelsPerUnit - 1.32)
    const depth = (compact ? 1.08 : 2.05) * scale * T.MathUtils.clamp(height / width, 1, 1.25)
    const shear = width < height ? 0.13 : 0.24
    // Slant the lines of type in the XZ plane to compensate for the oblique
    // starting view. Every corner stays at the same height above the ground.
    plane.matrix.set(
      4.4 * scale, 0, -depth * shear, left,
      0, 1, 0, groundY + 0.012,
      0, 0, depth, 3.3,
      0, 0, 0, 1
    )
    plane.updateMatrixWorld(true)
  }
  return { plane, resize, highlight, pick: uv => links.find(link => link.bounds.containsPoint(uv)) }
}
