import { box, ink, white } from './sprites.js'
import { laserZone, slamZone } from './deadline.mjs'

const gold = '#ffdb58'
const fire = '#ff632e'
const red = '#ff3059'
const { round, sin } = Math

// The floor bracket stays put from the instant the clock hits the right wall.
function target(ctx, b, time) {
  const { x, y, w, h } = slamZone(b)
  const impact = b.phase === 'impact'
  const t = 1 - b.timer / b.duration
  const lock = b.phase === 'lock' ? t : 1
  box(ctx, x, y - 116, w, 116, '#ff2b491a')
  box(ctx, x, y, w, h, impact ? fire : '#e81b4c8a')
  for (const dir of [-1, 1]) {
    const edge = b.targetX + dir * w / 2
    box(ctx, edge, y, -dir * 3, h, white)
    box(ctx, edge, y, -dir * 10, 3, white)
    box(ctx, edge, y + h - 4, -dir * w / 2 * lock, 4, gold)
    for (let j = 0; j < 7; j++) {
      box(ctx, edge, y - j * 16, -dir * 2, 7, red)
      if (impact) {
        const dx = dir * (7 + j * 5 + t * 13)
        box(ctx, b.targetX + dx, y + h - (23 + j % 3 * 12) * sin(t * Math.PI), 5, 6, j % 2 ? gold : white)
      }
    }
    for (let j = 0; j < 8; j++) {
      box(ctx, b.targetX + dir * j * 2 - 2, y - 7 - j * 2 + 3 * sin(time * 17), 5, 5, gold)
    }
  }
}

function laser(ctx, b, time) {
  const { x, y, w, h } = laserZone(b)
  const active = b.phase === 'laser'
  const t = 1 - b.timer / b.duration
  const mid = y + h / 2
  box(ctx, x, y, w, h, active ? '#ff158fbd' : '#bc11785c')
  for (const side of [-1, 1]) {
    const edge = mid + side * h / 2
    box(ctx, x, edge, w, -side * 3, active ? white : '#ff72bc')
    if (active) {
      box(ctx, x, mid, w, side * 33, '#ff5cb7')
      box(ctx, x, mid, w, side * 20, '#ffb7ed')
      box(ctx, x, mid, w, side * 10, white)
      for (let j = 0; j < 10; j++) {
        const dx = (j * 89 + Math.floor(time * 490)) % (w - 50)
        box(ctx, x + w - dx, mid + side * (13 + j * 3), -48, 2, '#ffe5ff')
      }
    } else {
      for (let j = 0; j < w; j += 18) box(ctx, x + j, edge, 9, -side * 3, white)
      // The two charge lines meet just before firing.
      box(ctx, x, mid + side * 46 * (1 - t), w, 2, '#ffbcef')
      for (let dx = 30; dx < w - 40; dx += 62) {
        for (let i = 0; i < 6; i++) {
          const u = x + dx + side * 2 * i
          box(ctx, u, y + 10 + i * 2, 4, 4, white)
          box(ctx, u, y + 20 + i * 2, 4, 4, '#ff72bc')
        }
      }
    }
  }
}

export function drawRageAttack(ctx, b, time) {
  if (['lock', 'slam', 'impact'].includes(b.phase)) target(ctx, b, time)
  if (b.attack === 'laser' && (b.phase === 'warning' || b.phase === 'laser')) laser(ctx, b, time)
  if (b.attack === 'wave' && (b.phase === 'warning' || b.phase === 'volley')) {
    for (let i = 0; i < 3; i++) {
      const x = b.x + 6 + i * 15
      box(ctx, x, b.y - 54, 14, 14, ink)
      box(ctx, x + 2, b.y - 52, 10, 10, i < b.waves ? '#653058' : i === b.waves ? white : gold)
    }
  }
}

// A broken, burning crown behind the bells keeps the second form legible
// even in still frames, while the face remains inside the original hitbox.
export function crown(ctx, x, y, time, transforming) {
  const extra = transforming ? 14 : 0
  for (let i = -7; i <= 7; i++) {
    const h = round(15 + 6 * sin(i * 4 + time * 15) + (i % 3 === 0 ? 14 : 0)) + extra
    const base = y - 12 + Math.abs(i)
    box(ctx, x + i * 4 - 2, base - h, 4, h + 8, '#aa143f')
    box(ctx, x + i * 4 - 2, base - h + 5, 4, h, fire)
    box(ctx, x + i * 4 - 2, base - h / 2, 4, h / 2 + 4, gold)
    if (i % 2) box(ctx, x + i * 5, base - h - 5 - (time * 30 + i * i) % 14, 3, 4, gold)
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const px = x + side * (18 + 2 * i)
      const py = y - 17 - i * 3
      box(ctx, px - 7 + i / 2, py, 14 - i, 6, ink)
      box(ctx, px - 4 + i / 2, py + 2, 10 - i, 4, i > 4 ? white : gold)
    }
    for (let i = 0; i < 3; i++) {
      box(ctx, x + side * 18, y - 10 + i * 9, side * (17 - i * 2), 7, ink)
      box(ctx, x + side * 18, y - 9 + i * 9, side * (14 - i * 2), 4, fire)
    }
  }
}
