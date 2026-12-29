import { box, colors, ink, sprite, white } from './sprites.js'
import { castEnd, introEnd } from './skills.mjs'

const { round, sin, cos, PI } = Math
const blue = '#2189ff'
const cyan = '#87efff'
const gold = '#ffdf68'
const pink = colors.designer.a
const spectrum = ['#ff476f', '#ff9a47', gold, '#51ffc3', '#45c9ff', '#bd79ff']
const requests = {
  logo: 'Logo再大一点', breath: '要有呼吸感', luxury: '要有高级感',
  rainbow: '五彩斑斓的黑', focus: '要突出重点', v1: '还是用第一版',
}
const ramp = t => Math.max(0, Math.min(1, t))
const arrow = [
  '#............',
  '##...........',
  '#w#..........',
  '#ww#.........',
  '#www#........',
  '#wwww#.......',
  '#wwwww#......',
  '#wwwwww#.....',
  '#wwwwwww#....',
  '#wwwwwwww#...',
  '#wwwwwaaaa#..',
  '#www#ww####..',
  '#ww##ww#.....',
  '#w#..#ww#....',
  '##...#ww#....',
  '#.....#aa#...',
  '......####...',
]

function label(ctx, text, x, y, size, color) {
  ctx.fillStyle = color
  ctx.font = `bold ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`
  ctx.fillText(text, x, y)
}

function speech(ctx, variant) {
  for (const [pad, color] of [[0, ink], [2, pink], [5, '#fff8ef']]) {
    box(ctx, 74 + pad, 86 + pad, 236 - pad * 2, 39 - pad * 2, color)
    box(ctx, 70 + pad, 90 + pad, 244 - pad * 2, 31 - pad * 2, color)
    for (let i = 0; i < 5 - pad / 2; i++) {
      box(ctx, 115 + pad, 125 - pad + 2 * i, 20 - 2 * pad - 4 * i, 2, color)
    }
  }
  box(ctx, 79, 94, 50, 23, '#aa2455')
  label(ctx, '甲方', 104, 106, 17, white)
  label(ctx, requests[variant], 218, 106, 22, ink)
  if (variant === 'rainbow') {
    spectrum.forEach((c, i) => box(ctx, 153 + i * 22, 117, 22, 2, c))
  }
}

function star(ctx, x, y, r, c) {
  box(ctx, x - r, y - 1, r * 2, 2, c)
  box(ctx, x - 1, y - r, 2, r * 2, c)
  box(ctx, x - 2, y - 2, 4, 4, white)
}

function ring(ctx, x, y, r, color, thick = 2) {
  for (let i = -r; i <= r; i++) {
    const edge = round(Math.sqrt(r * r - i * i))
    const inner = round(Math.sqrt(Math.max(0, (r - thick) ** 2 - i * i)))
    for (const d of [-1, 1]) box(ctx, x + d * inner, y + i, d * (edge - inner), 1, color)
  }
}

function selection(ctx, x, y, w, h) {
  for (const d of [-1, 1]) {
    box(ctx, x - w, y + d * h - 1, 2 * w, 2, blue)
    box(ctx, x + d * w - 1, y - h, 2, 2 * h, blue)
  }
  for (const i of [-1, 0, 1]) {
    for (const j of [-1, 0, 1]) {
      if (!i && !j) continue
      const u = x + i * w, v = y + j * h
      box(ctx, u - 4, v - 4, 8, 8, '#0e2b85')
      box(ctx, u - 3, v - 3, 6, 6, cyan)
      box(ctx, u - 2, v - 2, 4, 4, blue)
    }
  }
}

function pointer(ctx, x, y, w, h, t) {
  const side = x + w < 354 ? 1 : -1
  const reach = 1 - ramp(t * 5)
  const endX = x + side * w
  const endY = y + h > 272 || Math.abs(endX - 122) < 26 ? y - h : y + h
  ctx.save()
  ctx.translate(round(endX + side * 48 * reach), round(endY + 22 * reach))
  ctx.scale(side * 2, 2)
  if (t > 0.17 && t < 0.33) star(ctx, 0, 0, 8, gold)
  sprite(ctx, arrow, 1, 1, { '#': '#e62c64', w: pink, a: pink })
  sprite(ctx, arrow, 0, 0, { '#': ink, w: '#ffffff', a: cyan })
  ctx.restore()
}

function burst(ctx, x, y, t, palette, radius) {
  const r = round(radius * (1 - (1 - t) ** 2))
  if (t < 0.5) ring(ctx, x, y, r, '#ff6f9655', r)
  ring(ctx, x, y, r, palette[0], round(5 - 4 * t))
  for (let i = 0; i < 18; i++) {
    const angle = i * PI / 9
    const dist = r * (0.6 + (i * 7 % 9) / 14)
    const size = round(8 * (1 - t))
    box(ctx, x + 0.8 * dist * cos(angle), y + 0.8 * dist * sin(angle), size, size, palette[(i + 1) % palette.length])
    star(ctx, x + dist * cos(angle), y + dist * sin(angle), round(6 - 4 * t), palette[i % palette.length])
  }
}

function balloon(ctx, x, y, r, fly) {
  ring(ctx, x, y, r, '#66e5ff1f', r)
  ring(ctx, x, y, r, cyan)
  ring(ctx, x, y, r - 2, '#99ddff51', 4)
  box(ctx, x - r / 2, y - r + 7, 9, 4, white)
  box(ctx, x - r / 2 - 5, y - r + 11, 4, 4, white)
  for (let i = 0; i < 4; i++) box(ctx, x - i, y + r + i, 2 * i + 1, 1, pink)
  for (let i = -1; i <= 1; i++) {
    box(ctx, x + i * 12, y + r + 9, 2, round(fly * (i ? 26 : 48)), cyan)
  }
}

function laser(ctx, x, y, t) {
  const reach = round((y - 125) * ramp((t - 0.24) * 6))
  for (let i = 0; i < reach; i++) {
    const u = round(119 + (x - 119) * i / (y - 125))
    box(ctx, u - 17, 125 + i, 34, 1, '#030314')
    spectrum.forEach((c, j) => box(ctx, u - 15 + j * 4 + (j > 2 ? 6 : 0), 125 + i, 4, 1, c))
  }
  if (t > 0.4) star(ctx, x, y, 16, white)
}

function magnifier(ctx, x, y, t) {
  const dir = x > 300 ? -1 : 1
  const up = y < 192 ? -1 : 1
  const u = x + dir * 43, v = y - up * 53
  for (let i = 0; i < 26; i++) {
    const k = i / 26
    box(ctx, x + dir * 43 * k - i / 2, y - up * 53 * k, i + 3, 3, '#ffb12d80')
  }
  for (const size of [6, 3]) {
    for (let i = 13; i <= 36; i++) {
      box(ctx, u + dir * i - size, v - up * i - size, 2 * size, 2 * size, size === 6 ? ink : pink)
    }
  }
  ring(ctx, u, v, 25, ink, 8)
  ring(ctx, u, v, 23, gold, 4)
  ring(ctx, u, v, 17, '#60ddff66', 17)
  star(ctx, u - 7, v - 7, 6, white)
  for (let i = -4; i <= 4; i++) {
    const h = round((22 - Math.abs(i) * 4) * (1.4 + sin(30 * t + i * 4) * 0.5))
    box(ctx, x + i * 4, y - h, 5, h + 6, '#ff4a28')
    box(ctx, x + i * 4, y - h / 2, 5, round(h / 2) + 4, gold)
  }
  star(ctx, x, y, 11, white)
}

// Use a small editable component when the player casts in an empty street.
function component(ctx, gray) {
  box(ctx, -10, -7, 20, 14, ink)
  box(ctx, -9, -6, 18, 12, gray ? '#787782' : colors.designer.b)
  box(ctx, -9, -6, 18, 10, gray ? '#b8b7c2' : pink)
  for (let i = 0; i < 4; i++) box(ctx, -3 + 2 * i, -5 + i, 2, 8 - 2 * i, white)
}

function stoneBase(ctx, x, y, w, h, t) {
  const top = Math.min(302, y + h + 5)
  box(ctx, x - w, top, 2 * w, 6, '#8589a4')
  box(ctx, x - w, top, 2 * w, 2, '#c9cdd8')
  box(ctx, x - w - 3, top + 6, 2 * w + 6, 3, gold)
  for (const d of [-1, 1]) star(ctx, x + d * w, y - d * h / 2, round(7 + 3 * sin(t * 18 + d)), gold)
}

export function drawDesign(ctx, run, reduced, drawEnemy) {
  const { age, variant, targets } = run.cast
  if (age < introEnd || age >= castEnd) return
  const t = reduced ? 0.67 : (age - introEnd) / (castEnd - introEnd)
  const camera = round(run.cameraX)
  const objects = targets.length ? targets : [{ type: 'button', x: camera + 182, y: 216, w: 20, h: 14 }]
  const logo = variant === 'logo'
  const zoom = 1 + round(7 * ramp((t - 0.2) * 2))
  const stone = variant === 'luxury' && t > 0.3
  const sketch = variant === 'v1' && t > 0.23
  const lift = (1 - (1 - ramp(t * 5)) ** 2) * (stone ? ramp((1 - t) * 5) : 1)
  const fly = variant === 'breath' ? ramp((t - 0.65) * 3) ** 2 : 0
  const erase = variant === 'v1' ? ramp((t - 0.49) * 2.3) : 0
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 82, 384, 232)
  ctx.clip()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (let i = objects.length - 1; i >= 0; i--) {
    const e = objects[i]
    const boss = e.type === 'deadline'
    const originX = round(e.x + e.w / 2) - camera, originY = round(e.y + e.h / 2)
    // Logo only grabs the first enemy. The others are hit by the shockwave.
    if (logo && i) {
      if (t < 0.85) drawEnemy(ctx, { ...e, x: e.x - camera, warning: 0 }, 0, false)
      else burst(ctx, originX, originY, (t - 0.85) / 0.15, [pink, gold], 31)
      continue
    }
    const slot = 384 / (logo ? 1 : objects.length)
    const move = boss ? 0 : lift
    const x = round(originX + ((logo ? 230 : slot * (i + 0.5)) - originX) * move)
    const y = round(originY + (213 - originY) * move - (boss ? 0 : fly * 169))
    // Integer magnification keeps the sprite strips flush. The viewport
    // follows the zoom when a tall terminal would extend into the HUD.
    const growth = variant === 'breath' ? 1 + ramp((t - 0.2) * 2.5) * 2 : 2
    const size = Math.floor(Math.min((slot - 27) / e.w, 150 / e.h))
    const scale = boss ? 1 : logo ? zoom : Math.min(1 + round(lift * growth), size)
    const w = round(scale * e.w / 2 + 5), h = Math.min(82, round(scale * e.h / 2 + 5))
    const cut = round((w - 1) * (1 - erase * 2))
    if (t > 0.77 && (logo || variant === 'rainbow' || variant === 'focus')) {
      burst(ctx, x, y, (t - 0.77) / 0.23, variant === 'rainbow' ? spectrum : [gold, pink, white], logo ? 128 : 66)
      continue
    }
    if (!boss) {
      ctx.save()
      ctx.translate(x, y)
      if (logo) {
        ctx.beginPath()
        ctx.rect(-w, -h, 2 * w, 2 * h)
        ctx.clip()
      }
      if (sketch) {
        box(ctx, 1 - w, 1 - h, w * 2 - 2, h * 2 - 2, white)
        ctx.beginPath()
        ctx.rect(1 - w, -h, w - 1 + cut, 2 * h)
        ctx.clip()
        ctx.filter = 'grayscale(1) brightness(1.7) contrast(2)'
      }
      ctx.scale(scale, scale)
      if (e.type === 'button') component(ctx, stone || sketch)
      else drawEnemy(ctx, { ...e, x: -e.w / 2, y: -e.h / 2, hit: 0, warning: 0, hp: e.maxHp }, 0, stone)
      ctx.restore()
    } else if (stone || sketch) {
      ctx.save()
      ctx.globalCompositeOperation = 'saturation'
      box(ctx, x - w, y - h, 2 * w, 2 * h, '#ffffff')
      ctx.restore()
    }
    selection(ctx, x, y, w, h)
    if (variant === 'breath' && t > 0.2) balloon(ctx, x, y, Math.max(w, h) + 8, fly)
    if (variant === 'rainbow' && t > 0.24) laser(ctx, x, y, t)
    if (variant === 'focus' && t > 0.24) magnifier(ctx, x, y, t)
    if (stone) stoneBase(ctx, x, y, w, h, t)
    if (sketch) {
      const v = round(y + (h - 6) * sin(32 * erase))
      box(ctx, x + cut - 9, v - 11, 18, 22, ink)
      box(ctx, x + cut - 7, v - 9, 14, 18, pink)
      box(ctx, x + cut - 7, v - 9, 14, 8, cyan)
    }
    if (logo) {
      const u = Math.max(28, Math.min(356, boss ? x : x + (x - w > 60 ? -1 : 1) * (w + 32)))
      const v = boss ? (y > 190 ? y - h - 19 : y + h + 19) : y
      box(ctx, u - 26, v - 12, 52, 24, '#1554bb')
      label(ctx, zoom * 100 + '%', u, v, 16, white)
    }
    if (!i) pointer(ctx, x, y, w, h, t)
  }
  speech(ctx, variant)
  ctx.restore()
}
