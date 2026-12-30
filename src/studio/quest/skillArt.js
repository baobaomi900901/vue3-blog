import { box, colors, drawHero, ink, white } from './sprites.js'
import { introEnd, roles } from './skills.mjs'

// The camera has already followed the player. All coordinates here are CRT pixels.
export function backdrop(ctx, run, reduced) {
  const { role, cast } = run
  const tint = colors[role].a
  const top = run.boss ? 81 : 47
  box(ctx, 0, top, 384, 304 - top, '#090a24bf')
  if (role === 'dev') return
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, top, 384, 304 - top)
  ctx.clip()
  const offset = reduced ? 0 : Math.floor(cast.age * 24)
  const thin = tint + '21'
  const bright = tint + '4a'
  if (role === 'designer') {
    for (let x = 0; x < 384; x += 24) {
      box(ctx, x, top, 1, 304 - top, thin)
      for (let y = 48; y < 304; y += 24) box(ctx, x - 1, y - 1, 3, 3, bright)
    }
    for (let y = 48; y < 304; y += 24) box(ctx, 0, y, 384, 1, thin)
  } else if (role === 'pm') {
    for (let i = 0; i < 10; i++) {
      const y = 58 + 32 * i - offset
      for (const x of [16, 288]) {
        box(ctx, x, y, 15, 15, bright)
        box(ctx, x + 2, y + 2, 11, 11, ink)
        if (i % 3) box(ctx, x + 4, y + 4, 7, 7, bright)
        box(ctx, x + 20, y + 2, 60, 4, thin)
        box(ctx, x + 20, y + 10, 24 + i * 9 % 37, 3, thin)
      }
    }
  } else {
    for (let i = 0; i < 12; i++) {
      const y = 66 + 21 * i
      const x = (i * 107 + 31) % 384
      box(ctx, 0, y, 384, 1, thin)
      box(ctx, x, y, 1, 42, bright)
      box(ctx, x - 3, y - 3, 7, 7, bright)
      box(ctx, (x + offset * 3) % 384, y - 1, 18, 3, bright)
    }
  }
  ctx.restore()
}

export function cutIn(ctx, run, reduced) {
  const role = roles.find(r => r.id === run.role)
  const { a, b, d } = colors[role.id]
  const t = reduced ? 0.5 : run.cast.age / introEnd
  const slide = Math.round(160 * Math.max(0, 1 - t * 4) ** 2)
  ctx.save()
  ctx.globalAlpha = Math.min(1, (1 - t) * 6)
  box(ctx, 0, 94, 384, 166, ink)
  box(ctx, 0, 97, 384, 160, a)
  box(ctx, 0, 101, 384, 152, d)
  for (let i = 0; i < 36; i++) {
    const x = (i * 83 + Math.floor(t * (i % 3 + 1) * 145)) % 504 - 120
    box(ctx, x, 102 + i * 17 % 144, 32 + i * 11 % 84, i % 5 + 1, i % 4 ? b : a)
  }
  for (let i = 0; i < 31; i++) {
    const x = 168 - 2 * i
    box(ctx, x, 100 + i * 5, 384 - x, 5, ink)
    box(ctx, x, 100 + i * 5, 6, 5, a)
    box(ctx, x - 13, 100 + i * 5, 5, 5, white)
  }
  ctx.beginPath()
  ctx.rect(0, 101, 384, 152)
  ctx.clip()
  drawHero(ctx, role.id, 70 - slide, 332, 8, 0)
  ctx.translate(259 + slide, 0)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 17px "Microsoft YaHei", sans-serif'
  ctx.fillStyle = a
  ctx.fillText(role.name, 0, 133)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) box(ctx, side * (57 + i * 10) - 3, 128, 6, 10, i === 0 ? a : d)
  }
  ctx.font = '900 38px "Microsoft YaHei", "PingFang SC", sans-serif'
  ctx.fillStyle = b
  ctx.fillText(role.skill, -2, 181, 207)
  ctx.fillStyle = white
  ctx.fillText(role.skill, 0, 177, 207)
  ctx.font = 'bold 15px Consolas, monospace'
  ctx.fillStyle = a
  ctx.fillText('★  S P E C I A L  ★', 0, 220)
  ctx.restore()
}

export function drawFeedback(ctx, run, reduced) {
  const { text, ttl } = run.feedback
  const { player: p } = run
  const accent = colors[run.role].a
  ctx.save()
  ctx.font = 'bold 16px Consolas, monospace'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const w = Math.ceil(ctx.measureText(text).width / 2) + 7
  const x = Math.round(Math.max(w + 3, Math.min(381 - w, p.x + p.w / 2 - run.cameraX)))
  const y = Math.round(Math.max(run.boss ? 97 : 62, p.y - 18 - (reduced ? 0 : (1.08 - ttl) * 18)))
  ctx.globalAlpha = Math.min(1, ttl * 5)
  box(ctx, x - w, y - 11, 2 * w, 22, ink)
  box(ctx, x - w, y + 10, 2 * w, 2, accent)
  ctx.fillStyle = accent
  ctx.fillText(text, x, y)
  ctx.restore()
}
