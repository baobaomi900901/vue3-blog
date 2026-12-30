import { box, colors, drawHero, drawItem, ink, sprite, white } from './sprites.js'
import { introEnd } from './skills.mjs'
import { backdrop, cutIn, drawFeedback } from './skillArt.js'
import { drawDesign } from './designFx.js'
import { drawReview } from './reviewFx.js'
import { agentColors, drawCluster } from './clusterFx.js'
import { crown, drawRageAttack } from './deadlineFx.js'

export { drawHero, drawItem }

const width = 384
const floor = 304
const red = '#ff485e'
const gold = '#ffcf55'
const ice = '#8ff4ff'
const { round, sin, cos, PI } = Math
const turn = PI * 2

// Draw on an integer grid even for sloping lines and orbiting particles.
function line(ctx, x, y, dx, dy, color, size = 1) {
  const steps = Math.max(Math.abs(dx), Math.abs(dy), 1)
  for (let i = 0; i <= steps; i += size) {
    box(ctx, x + i * dx / steps, y + i * dy / steps, size, size, color)
  }
}

function disc(ctx, x, y, r, color) {
  for (let i = -r; i <= r; i++) {
    const half = round(Math.sqrt(r * r - i * i))
    box(ctx, x - half, y + i, half * 2 + 1, 1, color)
  }
}

function glint(ctx, x, y, r, color) {
  box(ctx, x - r, y, 2 * r + 1, 1, color)
  box(ctx, x, y - r, 1, 2 * r + 1, color)
}

const themes = {
  idea: {
    sky: ['#171446', '#2e286d', '#514096', '#9456ac', '#f38698'],
    tint: '#a873c3', far: '#684a98', mid: '#393678', near: '#211e50',
    neon: '#7cdfff', sun: '#ffdfac',
  },
  prototype: {
    sky: ['#101942', '#153872', '#1261a0', '#299ebb', '#76d7c2'],
    tint: '#459dcb', far: '#29619d', mid: '#204579', near: '#172753',
    neon: '#5bfad8', sun: '#b4ffec',
  },
  debug: {
    sky: ['#1c1040', '#422476', '#752e90', '#af487f', '#ff8e69'],
    tint: '#cb6298', far: '#733883', mid: '#4c296a', near: '#291b46',
    neon: '#f690ff', sun: '#ffc271',
  },
  deadline: {
    sky: ['#1b1036', '#441842', '#7c2449', '#ba345d', '#ff714c'],
    tint: '#cb4963', far: '#81304b', mid: '#521e49', near: '#2b143a',
    neon: '#ff9677', sun: '#ff9457',
  },
}

// Quantized colour ramps keep the sunset banding at the same resolution as
// the scenery. Precompute them once instead of mixing colours every frame.
for (const theme of Object.values(themes)) {
  const stops = theme.sky.map(hex => hex.slice(1).match(/../g).map(n => parseInt(n, 16)))
  theme.bands = Array.from({ length: 48 }, (_, i) => {
    const a = Math.floor(i / 12)
    const rgb = stops[a].map((v, j) => round(v + (stops[a + 1][j] - v) * (i % 12) / 12))
    return '#' + rgb.map(n => n.toString(16).padStart(2, '0')).join('')
  })
}

function planet(ctx, x, y, theme) {
  disc(ctx, x, y, 47, '#ffc9ba10')
  disc(ctx, x, y, 39, '#ffd8ab16')
  disc(ctx, x, y, 31, theme.sun)
  // The planet's night side and two parallel rings.
  disc(ctx, x - 5, y + 4, 28, theme.tint)
  disc(ctx, x - 11, y - 5, 5, '#fff3cf35')
  disc(ctx, x + 7, y + 8, 8, '#32207032')
  disc(ctx, x + 17, y + 2, 3, '#32207032')
  for (let i = -58; i <= 58; i += 2) {
    const h = Math.sqrt(58 * 58 - i * i) / 5
    const top = y - i / 4
    if (Math.abs(i) > 30) box(ctx, x + i, top - h, 2, 2, theme.tint)
    box(ctx, x + i, top + h, 2, 3, theme.sun)
    box(ctx, x + i, top + h + 5, 2, 1, theme.tint)
  }
}

function blueprint(ctx, camera, time, theme) {
  for (let x = -camera % 24; x < width; x += 24) {
    box(ctx, x, 52, 1, 164, '#aaffef18')
    for (let y = 74; y <= 194; y += 24) glint(ctx, x, y, 1, '#afffea56')
  }
  for (let y = 74; y <= 194; y += 24) box(ctx, 0, y, width, 1, '#aaffef18')
  for (let i = 0; i < 4; i++) {
    const x = (i * 144 - camera % 576 + 576) % 576 - 54
    const y = 109 + (i % 2) * 30 + round(5 * sin(i + time))
    const r = i % 2 ? 28 : 12
    const color = '#8afce2a8'
    // Axonometric construction planes in the prototype district.
    for (const dir of [-1, 1]) {
      line(ctx, x, y - r, dir * r, r / 2, color)
      line(ctx, x, y, dir * r, -r / 2, color)
      line(ctx, x, y + r, dir * r, -r / 2, color)
      box(ctx, x + dir * r, y - r / 2, 1, r, color)
      box(ctx, x + dir * r - 2, y - r / 2 - 2, 5, 5, theme.sun)
    }
    box(ctx, x, y, 1, r, color)
    for (const dy of [-r, 0, r]) box(ctx, x - 2, y + dy - 2, 5, 5, theme.sun)
  }
}

function dial(ctx, x, y, radius, size, color) {
  for (let i = 0; i < 12; i++) {
    const a = turn * i / 12
    const thick = i % 3 === 0 ? size + 1 : size
    box(ctx, x + radius * cos(a) - (thick >> 1), y + radius * sin(a) - (thick >> 1), thick, thick, color)
  }
}

function sky(ctx, stage, theme, camera, time) {
  box(ctx, 0, 0, width, floor, theme.sky[0])
  theme.bands.forEach((color, i) => box(ctx, 0, 42 + i * 4, width, 4, color))
  for (let i = 0; i < 54; i++) {
    const x = (i * 89 + 384 - camera % 384) % 384
    const y = 57 + (i * 67 + i * i * 7) % 109
    if (i % 9 === 0) glint(ctx, x, y, sin(i + time * 2) > 0 ? 2 : 1, '#ffecbd')
    else box(ctx, x, y, 1, 1, '#ffffffad')
  }
  if (stage === 'idea') planet(ctx, 288 - camera, 123, theme)
  if (stage === 'prototype') blueprint(ctx, camera * 2, time, theme)
  if (stage === 'debug') {
    const x = 208 - (camera - 220)
    disc(ctx, x, 139, 52, '#fd728129')
    disc(ctx, x, 139, 44, theme.sun)
    for (let i = 0; i < 9; i++) {
      box(ctx, x - 48, 126 + i * 7, 96, 1 + Math.floor(i / 2), theme.bands[21 + round(i * 7 / 4)])
    }
    for (let i = 0; i < 16; i++) {
      const sx = (i * 59 + 430 - camera) % 430
      const y = (i * 29 + round(time * 16)) % 110 + 70
      box(ctx, sx, y, 2, 2, '#ffc7df9f')
      box(ctx, sx, y - 28, 2, 24, '#ffc7df26')
      box(ctx, sx + 5, y - 14, 2, 4, '#ffc7df60')
    }
  }
  if (stage === 'deadline') {
    disc(ctx, 192, 156, 84, '#ee445522')
    disc(ctx, 192, 156, 75, theme.tint)
    disc(ctx, 192, 156, 72, theme.far)
    disc(ctx, 192, 156, 68, theme.mid)
    disc(ctx, 192, 156, 66, theme.sky[2])
    dial(ctx, 192, 156, 57, 4, theme.tint)
    line(ctx, 190, 156, -23, -34, theme.tint, 4)
    line(ctx, 190, 156, 46 * sin(time * 0.8), -46 * cos(time * 0.8), theme.tint, 3)
    disc(ctx, 192, 156, 6, theme.sun)
  }
  for (let i = 0; i < 7; i++) {
    const x = ((i * 137 - camera * 2 - round(time * 4)) % 540 + 540) % 540 - 114
    const y = 129 + (i * 39 % 55)
    const shade = '#ffd3d447'
    box(ctx, x, y, 112, 2, shade)
    box(ctx, x + 18, y - 3, 74, 3, shade)
    box(ctx, x + 30, y - 6, 22, 3, shade)
    box(ctx, x + 56, y + 5, 41, 1, shade)
  }
}

// World-space indices make skyline details stable going in either direction.
function city(ctx, stage, theme, offset, near) {
  const pitch = near ? 46 : 24
  const wall = near ? theme.mid : theme.far
  const shade = near ? theme.near : theme.mid
  for (let i = Math.floor(offset / pitch) - 1; i * pitch < offset + width; i++) {
    const n = Math.abs(i * 17 + 9)
    const x = i * pitch - offset
    const y = (near ? 184 : 165) + n * 29 % 54
    const w = pitch - 1 + n % 8
    box(ctx, x, y, w, floor - y, wall)
    box(ctx, x + 5, y - 6, w - 11, 6, wall)
    if (i % 3 === 0) {
      box(ctx, x + 6, y - 26, 2, 23, wall)
      box(ctx, x + 5, y - 27, 4, 3, theme.sun)
      box(ctx, x + 13, y - 16, 2, 14, wall)
    }
    if (!near) {
      for (let j = 0; j < 6; j++) box(ctx, x + 3 + j % 2 * 5, y + 5 + 7 * j, 10, 2, theme.tint)
      continue
    }
    box(ctx, x + w - 8, y, 8, floor - y, shade)
    box(ctx, x + 3, y, w - 11, 2, theme.far)
    box(ctx, x + 3, y + 2, 2, 55, shade)
    if (stage === 'debug') {
      for (let j = 0; j < 6; j++) {
        box(ctx, x + 7, y + 6 + j * 9, 27, 7, shade)
        box(ctx, x + 9, y + 8 + j * 9, (n + j) % 9 + 5, 2, theme.far)
        box(ctx, x + 28, y + 8 + j * 9, 3, 2, j % 2 ? theme.tint : theme.mid)
      }
    } else {
      for (let j = 0; j < 24; j++) {
        const color = (n * j % 11) < 2 ? theme.tint : shade
        box(ctx, x + 9 + (j % 4) * 7, y + 6 + Math.floor(j / 4) * 8, 4, 5, color)
      }
    }
  }
}

function landscape(ctx, stage, theme, camera, time) {
  sky(ctx, stage, theme, round(camera * 0.06), time)
  city(ctx, stage, theme, round(camera * 0.18), false)
  city(ctx, stage, theme, round(camera * 0.37), true)
  const offset = round(camera * 0.64)
  // Sagging transmission cables, floodlights and the elevated rail.
  for (let i = Math.floor(offset / 176); i * 176 < offset + width; i++) {
    const x = i * 176 - offset
    for (let j = 0; j < 176; j += 4) {
      const sag = j * (176 - j) / 450
      box(ctx, x + j, 202 + sag, 4, 2, theme.near)
      box(ctx, x + j, 207 + 1.3 * sag, 4, 1, theme.near)
    }
    box(ctx, x - 4, 191, 8, 74, theme.near)
    box(ctx, x - 9, 196, 18, 5, theme.near)
    box(ctx, x - 5, 189, 10, 4, theme.tint)
  }
  box(ctx, 0, 255, width, 49, theme.near)
  box(ctx, 0, 259, width, 3, theme.mid)
  for (let x = -offset % 66; x < width; x += 66) {
    box(ctx, x, 266, 60, 29, ink)
    box(ctx, x + 1, 268, 58, 28, theme.near)
    box(ctx, x + 8, 269, 15, 2, theme.mid)
    box(ctx, x + 26, 269, 6, 2, theme.mid)
    box(ctx, x, 298, 63, 3, ink)
  }
  if (camera < 108) {
    const x = 96 - camera + round(2 * sin(time * 4))
    for (const dx of [-10, 0]) {
      line(ctx, x + dx, 233, 6, 6, ink, 4)
      line(ctx, x + dx, 245, 6, -6, ink, 4)
      line(ctx, x + dx, 233, 6, 6, gold, 3)
      line(ctx, x + dx, 245, 6, -6, gold, 3)
    }
  }
}

// Pixel glyphs for the programmer's DOS prompt, independent of installed fonts.
const prompt = [
  '.###......#......#...',
  '#...#.....#.......#..',
  '#......#...#.......#.',
  '#...........#.......#',
  '#......#.....#.....#.',
  '#...#.........#...#..',
  '.###..........#..#...',
]
const cls = [
  ['.....', '.....', '.###.', '#...#', '#....', '#...#', '.###.'],
  ['.##..', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
  ['.....', '.....', '.####', '#....', '.###.', '....#', '####.'],
]
const enterKey = ['.....#', '..#..#', '.#...#', '######', '.#....', '..#...']

function drawTerminal(ctx, age, reduced) {
  if (age >= 1.3) return
  const typed = reduced ? 3 : Math.min(3, Math.floor(age / 0.12))
  const enter = !reduced && age >= 0.76
  // Clear the backdrop in eight-pixel rows after Enter.
  const wipe = enter ? 8 * Math.floor(Math.max(0, age - 0.92) * 86) : 0
  const top = 47 + wipe
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, top, width, floor - top)
  ctx.clip()
  ctx.globalAlpha = reduced ? 0.9 : Math.min(1, (age + 0.02) * 12)
  box(ctx, 0, top, width, floor - top, '#021827da')
  for (let y = 48; y < floor; y += 4) box(ctx, 0, y, width, 1, '#42fddd19')
  // Short code fragments stay behind the platforms and the player's firing lane.
  for (let i = 0; i < 20; i++) {
    const y = i * 12 + 54
    if (y > 82 && y < 160) continue
    const x = 14 + (i % 3) * 12
    box(ctx, x, y, 6, 4, '#62facc7a')
    for (let j = 0; j < 5; j++) {
      const w = 10 + (i * 21 + j * 13) % 39
      box(ctx, x + 14 + j * 58, y, w, 4, j % 2 ? '#42bced40' : '#50f2c934')
    }
  }
  const accent = enter ? '#85ffc5' : colors.dev.a
  for (const x of [40, 340]) {
    const left = x === 40 ? x : x - 10
    box(ctx, x, 91, 4, 60, accent)
    for (const y of [91, 147]) box(ctx, left, y, 14, 4, accent)
  }
  ctx.save()
  ctx.translate(66, 104)
  ctx.scale(5, 5)
  sprite(ctx, prompt, 0, 0, { '#': accent })
  for (let i = 0; i < typed; i++) sprite(ctx, cls[i], 24 + 6 * i, 0, { '#': '#c5ffdf' })
  if (enter) sprite(ctx, enterKey, 44, 1, { '#': accent })
  else box(ctx, 24 + typed * 6, 7, 5, 1, '#71ffc0')
  ctx.restore()
  if (wipe) {
    box(ctx, 0, top, width, 12, '#52ffe746')
    box(ctx, 0, top, width, 3, '#aaffee')
  }
  ctx.restore()
}

function ground(ctx, camera, theme) {
  box(ctx, camera, floor, width, 56, '#110f2b')
  for (let x = camera - camera % 48; x < camera + width; x += 48) {
    box(ctx, x, floor, 46, 9, '#4a5383')
    box(ctx, x + 1, floor, 45, 2, theme.neon)
    box(ctx, x + 2, floor + 2, 43, 1, '#b7c1d7')
    box(ctx, x + 1, floor + 5, 45, 4, '#303559')
    box(ctx, x + 4, floor + 5, 5, 2, '#171936')
    box(ctx, x + 37, floor + 5, 5, 2, '#171936')
    box(ctx, x + 4, floor + 11, 39, 38, '#1e1e43')
    for (let j = 0; j < 5; j++) box(ctx, x + 10, floor + 16 + j * 6, 27, 3, '#14132c')
  }
}

function ledge(ctx, platform) {
  const { h, w } = platform
  const y = round(platform.y)
  const x = round(platform.x)
  const top = ice
  const edge = '#3489d0'
  box(ctx, x, y, w, h - 3, ink)
  box(ctx, x + 4, y + 8, w - 8, h - 8, ink)
  box(ctx, x + 1, y, w - 2, 2, top)
  box(ctx, x + 1, y + 2, w - 2, 2, edge)
  for (let i = 4; i < w - 7; i += 12) {
    box(ctx, x + i, y + 5, 6, 2, '#484a82')
  }
  for (const end of [x + 1, x + w - 8]) {
    box(ctx, end, y + 1, 7, 6, top)
    box(ctx, end + 1, y + 1, 4, 2, white)
    box(ctx, end + 2, y + 4, 3, 2, edge)
  }

}

const bug = [
  '......##########......',
  '....##hhhaaaaabb##....',
  '..##ahhhaaaannaaaa##..',
  '.#bhhhaaaaaannaaaabb#.',
  '.#ahhhaannaaaaabbbbb#.',
  '#ahhaaaannaabbbbbbbbd#',
  '#ahannaaabb###########',
  '#baannaab##wnnnnnnnnw#',
  '#bbaaaab#nnwwwnnnnwww#',
  '#bbbaabb#nngggwnnwggg#',
  '.#bbbbbdd#nnggnnnngg#.',
  '..#dddddd##nnnnnnnn#..',
  '...######dd#wnwwnw#...',
  '.........#########....',
]
const bubble = [
  '.....################.....',
  '...##wwwwhhhhhhhhhhhh##...',
  '..#wwwhhhhhhhhhhhhhhhaa#..',
  '.#wwhhaaaaaaaaaaaaaaaaba#.',
  '.#whhaa##aaaaaaaaaaa##ba#.',
  '#hhhaaaw###aaaaaaa###wab#.',
  '#hhhaaawwww##aaa##wwwwba#.',
  '#hhaaabwwww##aaa##wwwwba#.',
  '#hhaaabbww###aaa###wwbbba#',
  '#haaaaabb###aaaaa###bbbbb#',
  '#haaaaaaabbbbbbbbbbbbbbbb#',
  '#haaaaabbbbwwbbwwbbwwbbbb#',
  '.#haaaabbbbwwbbwwbbwwbbb#.',
  '.#haaaaabbbbbbbbbbbbbbbb#.',
  '..#haabbbbbbbbbbbbbbbbb#..',
  '...##bbbbbbdddddddddd##...',
  '.....##########dddbb#.....',
  '...............#dbbb#.....',
  '................#dbb#.....',
  '.................#dbb#....',
  '..................####....',
]
const terminal = [
  '..########################..',
  '.#wwwwwwwwwwwwwwwwwhhhhhhh#.',
  '#whaaaaaaaaaaaaaaaaaaaaaaab#',
  '#haabbbbbbbbbbbbbbbbbbbbaab#',
  '#ha######################ab#',
  '#ha#vvnnnnnnnnnnnnnnnnnn#ab#',
  '#ha#vnnnwwnnnnnnnnnnnnnn#ab#',
  '#ha#nnnnggggnnnnnnnnnnnn#ab#',
  '#ha#nnnnnnggggnnnnnnnnnn#ab#',
  '#ha#nnnnnnnnggggnnnnnnnn#ab#',
  '#ha#nnnnnnnnggggnnnnnnnn#ab#',
  '#ha#nnnnnnggggnnnnnnnnnn#ab#',
  '#ha#nnnnggggnnnnggggggnn#ab#',
  '#ha#nnnnwwnnnnnnggggggnn#ab#',
  '#ha#nnnnnnnnnnnnnnnnnnnn#ab#',
  '#ha#nnnnnnnnnnnnnnnnnnnn#ab#',
  '#ha######################ab#',
  '#haaaaaaaaabbbbbbbbbbbbbbbb#',
  '.#bbbnnbnnbnnbbbbbbbggbbbb#.',
  '.#dddnndnndnndddddddggdddd#.',
  '..######dddddddddddd######..',
  '.......#bbbbbbbbbbbb#.......',
  '.....###dddddddddddd###.....',
  '...##hhhhhhhhhhhhhhhhha##...',
  '..#haaaaaaaaaaaaaaaaaaabb#..',
  '.#haabbbggbbbbbbbbbbbaaabb#.',
  '.#bbbdddaaadddddddddbbbbbb#.',
  '.#bb####################bb#.',
  '.###nvnnnvnnnvnnnvnnnvnn###.',
  '..#vvvnnvvvnnvvvnnvvvnnvv#..',
  '..#nnnnnnnnnnnnnnnnnnnnnn#..',
  '...######################...',
]
const danger = { '#': ink, w: white, n: '#271639', v: '#693361', g: gold }
const enemies = {
  bug: { ...danger, h: '#ff9e84', a: '#ff485e', b: '#c72350', d: '#791948' },
  bubble: { ...danger, h: '#ffc7ff', a: '#e96afb', b: '#aa3adb', d: '#702a9e' },
  terminal: { ...danger, h: '#ffcc7c', a: '#fc9147', b: '#dd513f', d: '#942251' },
}
const frozen = {
  '#': '#151620', w: '#eeeeef', n: '#23232a', v: '#60606b', g: '#f7f7fa',
  a: '#b3b4bf', h: '#ffffff', b: '#81828b', d: '#454652',
}
const hit = { ...danger, a: white, h: white, b: '#ffeacc', d: gold }

function alert(ctx, x, y) {
  disc(ctx, x, y, 9, ink)
  disc(ctx, x, y, 7, red)
  box(ctx, x - 1, y - 5, 3, 7, white)
  box(ctx, x - 1, y + 3, 3, 2, white)
}

function drawEnemy(ctx, enemy, time, freeze) {
  const { type, w, h, dir, hp, maxHp } = enemy
  const palette = enemy.hit > 0 ? hit : freeze ? frozen : enemies[type]
  ctx.save()
  ctx.translate(round(enemy.x + w / 2), round(enemy.y))
  ctx.scale(dir, 1)
  if (!freeze) {
    if (enemy.phase === 'alert') alert(ctx, 0, -15)
    if (enemy.phase === 'windup') {
      for (const side of [-1, 1]) line(ctx, 22, h / 2, -6, 6 * side, red, 2)
      box(ctx, 13, h / 2, 8, 2, gold)
    }
    if (enemy.phase === 'rush') {
      for (let i = 0; i < 3; i++) box(ctx, -26 + i % 2 * 6, 5 + i * 5, 15, 2, i === 1 ? white : red)
    }
  }
  if (type === 'bug') {
    for (let i = 0; i < 4; i++) {
      const x = -11 + i * 6
      const step = Math.floor(time * (enemy.phase === 'chase' ? 22 : 12) + i) % 2
      box(ctx, x + step + 1, 14, 4, 6 - step, ink)
      box(ctx, x + step, 16, 3, 3 - step, palette.b)
    }
    const y = round(1 + sin(time * 7))
    for (const side of [-1, 1]) {
      line(ctx, 4 + 3 * side, 8, side * 4, y - 6, ink, 2)
      box(ctx, 3 + 7 * side, y, 3, 3, palette.g)
    }
    sprite(ctx, bug, -11, 3, palette)
  } else if (type === 'bubble') {
    sprite(ctx, bubble, -13, 0, palette)
    box(ctx, -2 + Math.floor(time * 5) % 3 * 4, 11, 2, 2, palette.b)
  } else {
    sprite(ctx, terminal, -14, 0, palette)
    if (enemy.warning && !freeze) {
      const r = 2 + round((1 - enemy.warning) * 5)
      alert(ctx, 0, -13)
      for (let i = 18; i < 168; i += 13) box(ctx, i, 7, 6, 2, '#ff77689c')
      disc(ctx, 12, 8, r + 3, '#ff392c65')
      disc(ctx, 12, 8, r, red)
      disc(ctx, 12, 8, r - 2, white)
    }
  }
  if (hp < maxHp && !enemy.warning) {
    box(ctx, -9, -5, 18, 4, ink)
    box(ctx, -8, -4, round(16 * hp / maxHp), 2, palette.a)
  }
  if (freeze) {
    box(ctx, -w / 2, h - 2, w, 2, frozen.b)
    glint(ctx, -w / 2, 1, 4, white)
    glint(ctx, w / 2, h - 2, 3, frozen.h)
  }
  ctx.restore()
}

function dangerLane(ctx, left, w, attack, time) {
  const rush = attack === 'dash'
  const y = rush ? 228 : floor - 16
  const h = rush ? 56 : 16
  box(ctx, left, y, w, h, '#ff303634')
  for (const edge of [y, y + h - 2]) {
    box(ctx, left, edge, w, 2, '#ff5256ab')
    for (let x = 0; x < w; x += 20) box(ctx, left + x, edge, 10, 2, '#ffbd80')
  }
  for (let x = w - round(time * 68) % 44; x > 8; x -= 44) {
    const cy = y + h / 2 - 1
    line(ctx, left + x, cy, 5, -5, gold, 2)
    line(ctx, left + x, cy, 5, 5, gold, 2)
  }
}

// Deadline's bells rattle on wind-up. Its warning band occupies exactly the
// lane the player must clear, including the gap below a high charge.
function drawClock(ctx, boss, time, freeze, camera) {
  const { phase, attack, enraged } = boss
  const warning = !freeze && (phase === 'warning' || phase === 'volley')
  const sprint = !freeze && (phase === 'dash' || phase === 'return')
  const resting = phase === 'recover'
  const dangerColor = (enraged || warning || sprint) ? red : '#ff8d43'
  const rim = freeze ? frozen.a : boss.hit ? white : resting ? '#8e8cca' : dangerColor
  const bright = freeze ? white : resting ? ice : gold
  const x = round(boss.x) + 28
  const y = round(boss.y) + 30
  if (enraged && !freeze) {
    drawRageAttack(ctx, boss, time)
    crown(ctx, x, y, time, phase === 'rage')
  }
  if (warning && attack !== 'laser') {
    dangerLane(ctx, camera, x - camera - 24, attack, time)
    if (enraged && attack === 'wave') alert(ctx, x - 45, y - 77)
    else alert(ctx, x, y - (enraged ? 61 : 43))
    if (attack === 'wave') {
      const r = 4 + round(11 * (1 - boss.timer / boss.duration))
      disc(ctx, x - 26, floor - r, r, red)
      disc(ctx, x - 26, floor - r, r - 3, gold)
      glint(ctx, x - 26, floor - r, r - 2, white)
    }
  }
  if (sprint) {
    const trail = phase === 'return' ? -1 : 1
    for (let i = -2; i <= 2; i++) {
      const len = 55 + round(18 * sin(i * 21 + 24 * time))
      box(ctx, x, y + i * 9, trail * len, 4, '#ff474b97')
      box(ctx, x, y + i * 9, trail * round(len * 0.7), 2, gold)
    }
  }
  const shake = warning ? round(sin(time * 47)) : 0
  // Feet, winding key and alarm bells.
  box(ctx, x - 3, y - 29, 6, 12, ink)
  box(ctx, x - 7, y - 30, 14, 6, ink)
  box(ctx, x - 5, y - 29, 10, 3, bright)
  for (const side of [-1, 1]) {
    const bellX = x + side * 17
    const bellY = y - 20 + shake * side
    box(ctx, bellX - 5, y + 17, 10, 9, ink)
    box(ctx, bellX - 3, y + 18, 6, 6, rim)
    disc(ctx, bellX, bellY, 9, ink)
    disc(ctx, bellX, bellY, 7, rim)
    box(ctx, bellX - 4, bellY - 4, 6, 2, white)
    line(ctx, bellX - 6, bellY - 6 * side, 12, 12 * side, freeze ? frozen.d : '#9c2158', 3)
    if (warning) {
      line(ctx, bellX + side * 10, bellY, 6 * side, -2, gold, 2)
      line(ctx, bellX + side * 8, bellY - 8, 5 * side, -5, gold, 2)
    }
  }
  disc(ctx, x, y, 25, ink)
  disc(ctx, x, y, 23, rim)
  disc(ctx, x, y - 1, 21, bright)
  disc(ctx, x, y, 19, ink)
  disc(ctx, x, y, 17, freeze ? frozen.n : enraged ? '#580d29' : warning || sprint ? '#76183e' : '#34234d')
  dial(ctx, x, y, 16, 2, bright)
  // Clock hands spin faster as the attack charges.
  const angle = time * (warning ? 14 : enraged ? 7 : 2.4)
  line(ctx, x - 1, y - 2, -6, -8, bright, 2)
  line(ctx, x - 1, y - 2, 12 * sin(angle), -12 * cos(angle), white, 2)
  disc(ctx, x, y - 1, 3, rim)
  for (const side of [-1, 1]) {
    const eye = x + side * 8
    box(ctx, eye - 5, y - 2, 11, 9, ink)
    if (resting) {
      line(ctx, eye - 3, y, 5, 5, ice, 2)
      line(ctx, eye - 3, y + 5, 5, -5, ice, 2)
    } else {
      const lid = warning || sprint || enraged ? 4 : 6
      box(ctx, eye - 4, y, 8, lid, enraged ? gold : white)
      box(ctx, eye + (phase === 'return' ? 0 : -4), y + 1, 4, lid - 1, freeze ? frozen.b : red)
      line(ctx, eye - 5 * side - 1, y, side * 9, -5, ink, 3)
      line(ctx, eye - 5 * side - 1, y - 2, side * 9, -5, rim, 2)
      if (enraged) line(ctx, eye - 5 * side, y - 1, side * 11, -7, gold, 2)
    }
  }
  if (warning || sprint || enraged) {
    box(ctx, x - 6, y + 8, 12, 6, ink)
    for (let i = -5; i <= 4; i += 3) box(ctx, x + i, y + 8, 2, 3, white)
    if (enraged) for (const side of [-1, 1]) box(ctx, x + side * 5 - 1, y + 8, 3, 6, white)
  } else {
    box(ctx, x - 5, y + 9, 10, 2, bright)
    box(ctx, x - 4, y + 11, 8, 1, ink)
  }
  if (freeze) glint(ctx, x - 19, y - 18, 5, white)
}

// Break the bells and casing first, then ignite the clock's core.
const blasts = [
  [0, -17, -24, 17], [0.1, 18, -18, 21], [0.2, -16, 11, 18],
  [0.29, 13, 9, 24], [0.38, 0, -3, 45],
]

function drawDefeat(ctx, boss, progress, reduced) {
  const x = round(boss.x + boss.w / 2)
  const y = round(boss.y + boss.h / 2)
  const t = reduced ? 0.32 : progress
  if (t < 0.42) {
    const shake = reduced ? 0 : round(sin(t * 95) * 3)
    drawClock(ctx, { ...boss, x: boss.x + shake, phase: 'recover', enraged: false, hit: 0 }, t, 0, boss.left)
  }
  for (const [start, dx, dy, size] of blasts) {
    const age = (t - start) / (size > 30 ? 0.46 : 0.26)
    if (age < 0 || age > 1) continue
    const cx = x + dx
    const cy = y + dy - round(age ** 2 * size)
    const r = round(size * Math.sin(Math.PI * Math.sqrt(age)))
    if (!r) continue
    disc(ctx, cx, cy, r + 4, '#ff623733')
    for (let i = 0; i < 7; i++) {
      const angle = turn * i / 7 + start * 13
      const px = cx + round(cos(angle) * r * 0.64)
      const py = cy + round(sin(angle) * r * 0.64)
      disc(ctx, px, py, round(r * 0.5), age > 0.58 ? '#763552' : red)
      disc(ctx, px, py, round(r * 0.35), age > 0.58 ? '#b44a49' : '#ff8e23')
    }
    disc(ctx, cx, cy, round(r * 0.75), age > 0.58 ? '#ff6426' : gold)
    disc(ctx, cx, cy, round(r * 0.56), age > 0.58 ? gold : white)
  }
  if (t < 0.38) return
  const age = (t - 0.38) / 0.62
  // A pressure ring outruns the ballistic sparks and fragments.
  if (age < 0.52) {
    const radius = 20 + 295 * age
    for (let i = 0; i < 96; i++) {
      const angle = turn * i / 96
      const size = round(5 - 8 * age)
      box(ctx, x + radius * cos(angle), y + radius * sin(angle), size, size, gold)
    }
  }
  for (let i = 0; i < 32; i++) {
    const angle = i * turn / 32
    const speed = 100 + i * 83 % 155
    const dx = cos(angle) * speed
    const dy = sin(angle) * speed - 105
    const px = x + dx * age
    const py = y + dy * age + 205 * age ** 2
    if (py > floor) continue
    if (i % 5 === 0) {
      disc(ctx, px, py, 5, ink)
      disc(ctx, px, py, 4, i % 2 ? gold : ice)
      disc(ctx, px, py, 2, ink)
    } else {
      line(ctx, px, py, -dx * 0.06, -(dy + 410 * age) * 0.06, i % 2 ? red : gold, 2)
      glint(ctx, px, py, 2, white)
    }
  }
}

function drawShot(ctx, shot, time, accent, freeze) {
  const { vx, vy, w, h, type } = shot
  const x = round(shot.x)
  const y = round(shot.y)
  const paused = freeze && shot.hostile
  const outer = paused ? frozen.a : red
  const inner = paused ? frozen.b : gold
  if (type === 'wave') {
    if (vx < -200) {
      const tail = vx < -300 ? 44 : 28
      box(ctx, x + 12, y + 7, tail, 8, outer + '78')
      box(ctx, x + 12, y + 10, tail - 6, 2, inner)
    }
    for (let i = 0; i < w; i += 2) {
      const height = round(h * (1 - Math.abs(9 - i) / 14))
      box(ctx, x + i, y + h - height, 2, height, outer)
      box(ctx, x + i + 4, y + h - height + 2, 2, height - 2, inner)
    }
    box(ctx, x + 4, y + 12, 18, 3, white)
    box(ctx, x + 21, y + 7, 10, 2, outer)
    box(ctx, x + 26, y + 12, 14, 2, inner)
  } else if (type === 'error') {
    const dir = Math.sign(vx)
    for (let i = 1; i <= 4; i++) box(ctx, x + 2 - dir * i * 3, y + 2, 6, 4, outer + '78')
    disc(ctx, x + 5, y + 4, 6, outer + '5c')
    box(ctx, x, y + 1, w, h - 2, outer)
    box(ctx, x + 1, y, w - 2, h, outer)
    glint(ctx, x + 5, y + 4, 3, white)
  } else {
    const color = type === 'agent' ? agentColors[shot.agentId] : accent
    for (let i = 4; i > 0; i--) {
      box(ctx, x + 2 - i * vx / 140, y + 1 - i * vy / 140, 4, 4, color + '80')
    }
    box(ctx, x, y, w, h, color)
    box(ctx, x + 1, y + 1, w - 2, h - 2, white)
    if (sin(time * 15) > 0) glint(ctx, x + 4, y + 3, 4, white)
  }
}

function particles(ctx, effect, reduced) {
  const { type, duration, ttl } = effect
  const x = effect.x + effect.w / 2
  const y = effect.y + effect.h / 2
  const t = reduced ? 0.25 : 1 - ttl / duration
  if (type === 'airJump') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        box(ctx, x + side * (4 + 21 * t + i * 3), y + effect.h / 2 + 9 * t - i * 2,
          side * 5, 3, i % 2 ? white : ice)
      }
    }
    return
  }
  const color = type === 'hurt' ? red : type === 'spark' ? white : gold
  const count = 8
  for (let i = 0; i < count; i++) {
    const a = turn * i / count + t * 0.6
    const r = 5 + t * (type === 'spark' ? 10 : 22 + i % 2 * 6)
    glint(ctx, x + r * cos(a), y + r * sin(a), round(3 * (1 - t)), i % 3 ? color : white)
  }
}

// Scene and combat use separate clocks. Reduced motion removes optional
// movement, while attack warnings and the actual collision geometry remain.
export function drawWorld(ctx, run, reduced, defeatProgress = null) {
  const { player: p, stage, boss, freeze, role, cast } = run
  const camera = round(run.cameraX)
  const time = reduced ? 0 : run.time
  const theme = themes[stage]
  const visible = a => a.x + a.w > camera - 10 && a.x < camera + width + 10
  ctx.save()
  ctx.imageSmoothingEnabled = false
  landscape(ctx, stage, theme, camera, time)
  ctx.save()
  ctx.translate(-camera, 0)
  ground(ctx, camera, theme)
  for (const platform of run.platforms) {
    if (platform.type !== 'ground' && visible(platform)) ledge(ctx, platform)
  }
  for (const item of run.items) {
    if (!visible(item)) continue
    const y = round(item.y + (reduced ? 0 : 2 * sin(time * 4 + item.x)))
    disc(ctx, item.x + 7, y + 6, 10, item.type === 'idea' ? '#ffcb481f' : '#ff395733')
    drawItem(ctx, item.type, item.x, y)
    if ((time * 2 + item.x / 10) % 3 < 0.6) glint(ctx, item.x + 14, y, 2, white)
  }
  ctx.restore()
  const acting = cast?.age >= introEnd
  const reviewing = acting && role === 'pm'
  if (cast) backdrop(ctx, run, reduced)
  if (acting && role === 'dev') drawTerminal(ctx, (cast.age - introEnd) * 1.3, reduced)
  const enemyTime = freeze ? 0 : time
  ctx.save()
  ctx.translate(-camera, 0)
  if (freeze) box(ctx, camera, 0, width, floor, '#bcbdca21')
  for (const enemy of run.enemies) {
    // The claw or editor now draws captured sprites at their animated positions.
    if (acting && (role === 'pm' || role === 'designer') && cast.targets.includes(enemy)) continue
    if (enemy.hp && visible(enemy)) drawEnemy(ctx, enemy, enemyTime, freeze)
  }
  if (boss?.hp && !reviewing) drawClock(ctx, boss, enemyTime, freeze, camera)
  if (defeatProgress === null) {
    for (const shot of run.shots) drawShot(ctx, shot, time, colors[role].a, freeze)
    for (const effect of run.effects) particles(ctx, effect, reduced)
  }
  ctx.restore()
  const x = round(p.x + p.w / 2) - camera
  const feet = round(p.y + p.h)
  const pose = p.crouching ? 'crouch' : !p.grounded ? (p.vy < 0 ? 'jump' : 'fall') : p.vx ? 'run' : 'idle'
  if (p.dash && !reduced) {
    ctx.save()
    for (let i = 3; i > 0; i--) {
      ctx.globalAlpha = 0.5 - i * 0.12
      drawHero(ctx, role, x - p.dir * i * 10, feet, 1, time, pose, p.dir)
    }
    ctx.globalAlpha = 0.85
    for (let i = 0; i < 4; i++) {
      box(ctx, x - p.dir * 5, feet - 5 - i * 6, -p.dir * (24 + (i % 2) * 16), 2, colors[role].a)
    }
    ctx.restore()
  }
  if (p.grounded) box(ctx, x - 11, feet, 22, 2, '#111337ac')
  ctx.save()
  if (p.invulnerable && (reduced || p.invulnerable % 0.16 < 0.08)) ctx.globalAlpha = 0.58
  drawHero(ctx, run.role, x, feet, 1, time, pose, p.dir, p.attackTime > 0)
  ctx.restore()
  if (run.agents.length) drawCluster(ctx, run, reduced)
  if (acting && role === 'designer') drawDesign(ctx, run, reduced, drawEnemy)
  if (reviewing) drawReview(ctx, run, reduced, boss ? drawClock : drawEnemy)
  if (cast && !acting) cutIn(ctx, run, reduced)
  if (run.feedback) drawFeedback(ctx, run, reduced)
  if (defeatProgress !== null) {
    box(ctx, 0, 0, width, 360, '#0d09294a')
    ctx.translate(-camera, 0)
    drawDefeat(ctx, boss, defeatProgress, reduced)
  }
  ctx.restore()
}
