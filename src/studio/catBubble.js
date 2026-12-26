import * as T from 'three'

function floatingSprite(anchor, map) {
  const material = new T.SpriteMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
  const sprite = new T.Sprite(material)
  sprite.visible = false
  sprite.raycast = () => {}
  anchor.add(sprite)
  return sprite
}

export function createPetHearts(s, anchor, camera, canvas, reduced) {
  const map = s.texture(128, 128, (ctx) => {
    const fill = ctx.createLinearGradient(0, 12, 0, 116)
    fill.addColorStop(0, '#ff9db7')
    fill.addColorStop(0.48, '#ff527e')
    fill.addColorStop(1, '#ee295f')
    ctx.fillStyle = fill
    ctx.lineWidth = 5
    ctx.strokeStyle = '#ffe4ea'
    ctx.shadowColor = '#ff337e'
    ctx.shadowBlur = 12
    ctx.beginPath()
    ctx.moveTo(64, 112)
    ctx.bezierCurveTo(52, 103, 11, 74, 11, 44)
    ctx.bezierCurveTo(11, 12, 48, 5, 64, 32)
    ctx.bezierCurveTo(80, 5, 117, 12, 117, 44)
    ctx.bezierCurveTo(117, 74, 76, 103, 64, 112)
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.stroke()
    ctx.lineCap = 'round'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(26, 46)
    ctx.bezierCurveTo(26, 38, 30, 32, 37, 31)
    ctx.stroke()
  })
  // Reuse two bursts so a new stroke never cuts off a fading heart.
  const stagger = 0.15
  const lifetime = 1.8
  const lanes = [0, -1, 1]
  const sizes = [1, 0.72, 0.85]
  const duration = lifetime + (lanes.length - 1) * stagger
  const bursts = [1, -1].map((direction) => ({
    direction,
    age: Infinity,
    origin: new T.Vector3(),
    sprites: lanes.map(() => floatingSprite(anchor, map)),
  }))
  const offset = new T.Vector3()
  const { clamp, smoothstep } = T.MathUtils
  let next = 0
  return (dt, start, head) => {
    if (start && bursts[next].age >= duration && bursts[1 - next].age > 0.85) {
      const burst = bursts[next]
      burst.age = 0
      head.getWorldPosition(burst.origin)
      next = 1 - next
    }
    for (const burst of bursts) {
      if (burst.age >= duration) continue
      burst.age += dt
      const depth = -offset.copy(burst.origin).applyMatrix4(camera.matrixWorldInverse).z
      const pixel = (2 * depth) / (camera.projectionMatrix.elements[5] * canvas.clientHeight)
      const size = clamp(18 * pixel, 0.121, 0.33)
      for (let i = 0; i < burst.sprites.length; i++) {
        const heart = burst.sprites[i]
        const t = (burst.age - i * stagger) / lifetime
        heart.visible = t >= 0 && t < 1
        if (!heart.visible) continue
        const lane = lanes[i] * burst.direction
        const rise = reduced ? 0 : t
        const drift = 0.028 * Math.sin(rise * 5 + i * 2)
        offset.set(
          lane * (size + 0.145 * rise) + drift,
          0.394 + 0.24 * size + rise * (0.27 + size) - 0.035 * Math.abs(lane),
          0.045
        )
        heart.position.copy(burst.origin).add(offset.applyQuaternion(camera.quaternion))
        anchor.worldToLocal(heart.position)
        const pop = reduced ? 1 : 0.55 + 0.55 * smoothstep(t, 0, 0.12) - 0.1 * smoothstep(t, 0.12, 0.24)
        heart.scale.setScalar(size * sizes[i] * pop)
        heart.material.rotation = -0.25 * lane + 3 * drift
        heart.material.opacity = smoothstep(t, 0, 0.09) * (1 - smoothstep(t, 0.47, 1))
      }
    }
    return bursts.some((burst) => burst.age < duration)
  }
}

// A single camera-facing thought bubble. Draw the lettering as strokes so
// the spacing and weight stay the same regardless of the available fonts.
export function createSleepBubble(s, anchor, camera, canvas, reduced) {
  const map = s.texture(384, 280, (ctx) => {
    const fill = ctx.createLinearGradient(0, 10, 0, 205)
    fill.addColorStop(0, '#fffdf9')
    fill.addColorStop(1, '#f5eaff')
    ctx.fillStyle = fill
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.strokeStyle = '#503456'
    ctx.lineWidth = 6
    ctx.shadowColor = 'rgba(30,10,45,0.34)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 6
    for (const [x, y, r] of [
      [43, 246, 12],
      [81, 211, 20],
    ]) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(114, 18)
    ctx.lineTo(260, 18)
    ctx.bezierCurveTo(403, 18, 403, 192, 260, 192)
    ctx.lineTo(114, 192)
    ctx.bezierCurveTo(-20, 192, -20, 18, 114, 18)
    ctx.fill()
    ctx.stroke()
    ctx.shadowColor = 'transparent'
    ctx.strokeStyle = '#452f50'
    for (const [x, y, w] of [
      [75, 58, 83],
      [192, 83, 53],
      [276, 102, 35],
    ]) {
      ctx.beginPath()
      ctx.lineWidth = w * 0.25
      ctx.moveTo(x, y + 4)
      ctx.lineTo(x + w, y)
      ctx.lineTo(x + 4, y + w)
      ctx.lineTo(x + w + 4, y + w - 4)
      ctx.stroke()
    }
  })
  const bubble = floatingSprite(anchor, map)
  const material = bubble.material
  const offset = new T.Vector3()
  return (time, opacity, head) => {
    bubble.visible = opacity > 0
    if (!bubble.visible) return
    // Keep the text legible in the full-room view without inflating the
    // gap between the thought trail and the ear in close-up.
    const depth = -offset.copy(head).applyMatrix4(camera.matrixWorldInverse).z
    const pixel = (2 * depth) / (camera.projectionMatrix.elements[5] * canvas.clientHeight)
    const width = T.MathUtils.clamp(45 * pixel, 0.315, 0.94)
    const drift = reduced ? 0 : Math.sin(time * 1.59 - 0.7)
    offset.set(0.228 + 0.32 * width, 0.391 + (0.24 + 0.047 * drift) * width, 0.04)
    bubble.position.copy(head).add(offset.applyQuaternion(camera.quaternion))
    anchor.worldToLocal(bubble.position)
    const size = width * (0.88 + 0.12 * opacity)
    bubble.scale.set(size, (size * map.image.height) / map.image.width, 1)
    material.rotation = 0.075 + drift * 0.034
    material.opacity = opacity * 0.91
  }
}
