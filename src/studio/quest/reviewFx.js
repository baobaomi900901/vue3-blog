import { box, colors, ink, sprite, white } from './sprites.js'
import { castEnd, introEnd, reviewAt } from './skills.mjs'

const { round, sin, cos, PI } = Math
const { a: gold, b: amber, d: shade, h: shine, n: steel, v: silver } = colors.pm
const mint = '#76ffbb'
const coral = '#ff798b'
const choices = [
  { action: 'accept', key: 'J', label: 'TRUE', x: 68, cap: coral },
  { action: 'reject', key: 'K', label: 'FALSE', x: 198, cap: mint },
]
const buttonY = 144
const buttonW = 118
const buttonH = 40

export function hitReview(x, y) {
  if (y >= buttonY && y < buttonY + buttonH) {
    for (const button of choices) {
      if (x >= button.x && x < button.x + buttonW) return button.action
    }
  }
  return null
}

function slab(ctx, x, y, w, h, color, cut = 3) {
  box(ctx, x, y + cut, w, h - 2 * cut, color)
  box(ctx, x + cut, y, w - 2 * cut, cut, color)
  box(ctx, x + cut, y + h - cut, w - 2 * cut, cut, color)
}

function label(ctx, text, x, y, size, color, mono = false) {
  ctx.font = mono ? `bold ${size}px Consolas, monospace` :
    `bold ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

function card(ctx, brief, decision) {
  slab(ctx, 54, 84, 276, 112, ink, 8)
  slab(ctx, 56, 86, 272, 106, gold, 6)
  slab(ctx, 59, 112, 266, 77, '#1c183b', 3)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = 192 + side * (79 + i * 12)
      for (let j = 0; j < 6; j++) box(ctx, x - j, 93 + j * 2, 6, 2, shade)
    }
  }
  label(ctx, '需求是否合理？', 196, 100, 18, ink)
  label(ctx, brief, 192, 129, 20, white)
  for (const { action, key, label: title, x, cap } of choices) {
    const y = buttonY + (decision === action ? 3 : 0)
    slab(ctx, x, buttonY, buttonW, buttonH, ink, 5)
    slab(ctx, x, y, buttonW, buttonH - 4, '#454879', 5)
    box(ctx, x + 5, y, buttonW - 10, 2, '#858bb9')
    slab(ctx, x + 9, y + 6, 25, 25, cap)
    label(ctx, key, x + 22, y + 19, 20, ink, true)
    label(ctx, title, x + 75, y + 19, 22, white, true)
  }
}

// A folded request sheet stands in for an empty lane.
const sheet = [
  '#########...',
  '#wwwwwwwb#..',
  '#waaaawwbw#.',
  '#wwwwwwwbbb#',
  '#wnnnnnnnhh#',
  '#wwwwwwwwhh#',
  '#wnnnnnwwhh#',
  '#wwwwwwwwhh#',
  '#wnnnnnnnhh#',
  '#wwwwwwwwhh#',
  '#wwwwwpwwhh#',
  '#wwwwpppwhh#',
  '#wwwwwpwwhh#',
  '#hhhhhhhhhh#',
  '############',
]

function claw(ctx, x, y, gap, scale) {
  ctx.save()
  ctx.translate(x, y)
  // Telescoping cable, twin articulated pincers and a striped motor housing.
  box(ctx, -8, -y, 16, y - 38, ink)
  box(ctx, -6, -y, 12, y - 38, steel)
  box(ctx, -4, -y, 3, y - 38, silver)
  for (let i = -53; i > -y; i -= 9) {
    box(ctx, -7, i, 14, 3, ink)
    box(ctx, -6, i, 6, 1, shine)
  }
  ctx.scale(scale, scale)
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    const elbow = gap + 11
    for (const [offset, width, color] of [[-6, 13, ink], [-4, 9, amber], [-4, 4, gold], [-3, 1, shine]]) {
      for (let i = 0; i <= 18; i++) {
        box(ctx, 12 + (elbow - 12) * i / 18 + offset, i - 38, width, 4, color)
        box(ctx, elbow - i / 3 + offset, i - 14, width, 5, color)
      }
    }
    slab(ctx, elbow - 8, -23, 17, 17, ink)
    slab(ctx, elbow - 6, -21, 13, 13, silver)
    box(ctx, elbow - 3, -18, 7, 7, steel)
    box(ctx, elbow - 2, -17, 4, 3, white)
    slab(ctx, gap - 4, 1, 16, 11, ink)
    slab(ctx, gap - 2, 3, 12, 7, gold, 2)
    box(ctx, gap - 1, 3, 8, 2, white)
    ctx.restore()
  }
  slab(ctx, -24, -50, 48, 26, ink, 6)
  slab(ctx, -22, -48, 44, 22, amber, 5)
  slab(ctx, -22, -48, 44, 17, gold, 5)
  box(ctx, -16, -48, 32, 2, shine)
  for (let i = -10; i <= 14; i += 8) {
    for (let j = 0; j < 7; j++) box(ctx, i - j, -43 + j, 4, 1, ink)
  }
  slab(ctx, -11, -34, 22, 8, ink, 2)
  box(ctx, -7, -32, 14, 3, mint)
  ctx.restore()
}

function burst(ctx, x, y, t, accent) {
  const size = round(6 * (1 - t))
  for (let i = 0; i < 20; i++) {
    const a = i * PI / 10
    const r = 6 + t * (44 + i % 3 * 17)
    const px = x + r * cos(a)
    const py = y + r * sin(a) + t * t * 22
    box(ctx, px - size, py - 1, 2 * size, 3, i % 3 ? accent : white)
    box(ctx, px - 1, py - size, 3, 2 * size, i % 2 ? gold : white)
  }
}

const progress = (age, start, end) => Math.min(1, Math.max(0, (age - start) / (end - start)))

function stamp(ctx, age, reduced) {
  const t = reduced ? 1 : progress(age, 1.1, 1.29)
  const scale = reduced ? 1 : 1.35 - 0.35 * progress(age, reviewAt, 1.03)
  ctx.save()
  ctx.translate(192, 252 - round(92 * t))
  ctx.rotate(-0.16)
  ctx.scale(scale, scale)
  slab(ctx, -68, -22, 136, 44, ink)
  slab(ctx, -66, -20, 132, 40, coral)
  slab(ctx, -63, -17, 126, 34, '#601837')
  label(ctx, 'REJECTED', 0, 1, 24, white, true)
  ctx.restore()
}

export function drawReview(ctx, run, reduced, drawEnemy) {
  const { age, targets, brief, decision } = run.cast
  if (age < introEnd || age >= castEnd) return
  const camera = round(run.cameraX)
  const count = targets.length || 1
  const spacing = Math.min(96, 384 / count)
  const boss = run.boss

  // All motion uses cast time so an arbitrarily long review stays on one frame.
  const drop = reduced ? 1 : progress(age, introEnd, 0.64)
  const grip = reduced ? 1 : progress(age, 0.64, 0.72)
  const lift = reduced ? 1 : progress(age, 0.72, 0.94)
  const scale = 1 - (1 - Math.min(1, spacing / 68)) * lift
  const accept = decision === 'accept'
  const reject = decision === 'reject'
  const squeeze = accept ? (reduced ? 1 : progress(age, 0.98, 1.12)) : 0
  const release = accept ? 1.18 : 1.08
  const retreat = reduced || !decision ? 0 : progress(age, release, castEnd)
  // Deadline survives the grip and lands back at its starting position.
  const flight = reject || (boss && accept) ? (reduced ? 1 : progress(age, release, 1.36)) : 0
  const crush = boss ? squeeze * 0.4 * (1 - flight) : squeeze
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.beginPath()
  const top = boss ? 81 : 47
  ctx.rect(0, top, 384, 304 - top)
  ctx.clip()
  for (let i = 0; i < count; i++) {
    const enemy = targets[i]
    const startX = enemy ? enemy.x + enemy.w / 2 - camera : 192
    const startY = enemy ? enemy.y + enemy.h / 2 : 275
    const slot = 192 + (i - (count - 1) / 2) * spacing
    const x = round(startX + (slot - startX) * lift)
    const y = round(startY + (252 - startY) * lift)
    const gap = round((enemy ? enemy.w / 2 : 12) * (1 - crush) + 17 * (1 - grip) + 32 * retreat)
    if (boss || (squeeze < 1 && flight < 1)) {
      const side = slot < 192 ? -1 : 1
      const endX = boss ? boss.origin + boss.w / 2 - camera : 192 + side * 224
      const endY = boss ? 304 - boss.h / 2 : 288
      const px = round(x + (endX - x) * flight)
      const py = round(y + (endY - y) * flight - 36 * sin(PI * flight))
      ctx.save()
      ctx.translate(px, py)
      if (flight > 0 && flight < 1) {
        for (let j = 0; j < 5; j++) {
          box(ctx, 0, j * 5 - 11, -side * (42 - (j % 2) * 16), 3, '#ff798b98')
        }
        if (!boss) ctx.rotate(flight * side * 2 * PI)
      }
      ctx.scale(scale * (1 - 0.9 * crush), scale * (1 + 0.25 * crush))
      if (enemy) {
        const held = { ...enemy, x: -enemy.w / 2, y: -enemy.h / 2, phase: 'idle', warning: 0, hit: 0 }
        drawEnemy(ctx, held, reduced ? 0 : run.time, false, 0)
      } else {
        ctx.scale(2, 2)
        sprite(ctx, sheet, -6, -7, colors.pm)
      }
      ctx.restore()
    }
    claw(ctx, x, round(y * drop * drop - 270 * retreat * retreat), gap, scale)
    if (squeeze === 1) burst(ctx, x, y, reduced ? 0.35 : progress(age, 1.12, castEnd), mint)
  }
  if (age >= 0.84 && (!decision || (!reduced && age < 1.08))) {
    ctx.save()
    if (!reduced) ctx.globalAlpha *= progress(age, 0.84, reviewAt) * (1 - progress(age, 1.02, 1.08))
    card(ctx, brief, decision)
    ctx.restore()
  }
  if (reject) stamp(ctx, age, reduced)
  ctx.restore()
}
