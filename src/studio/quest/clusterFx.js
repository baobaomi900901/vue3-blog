import { box, colors, ink, sprite, white } from './sprites.js'
import { castEnd, introEnd } from './skills.mjs'

const paints = [colors.dev, colors.ai, colors.pm]
export const agentColors = paints.map(p => p.a)
const { round, min, max, sin, PI } = Math
const unit = t => max(0, min(1, t))

// The three silhouettes stay distinct even when their visors light up.
const antennae = [
  ['.##..........##.', '.#a##......##a#.', '.#ha########ah#.', '..#bbaaaaaabb#..'],
  ['.......##.......', '......#wh#......', '......#ab#......', '......####......'],
  ['....########....', '..##whhhhhha##..', '..#bbbbbbbbbb#..', '...##########...'],
]
const shell = [
  '....########....',
  '..##wwhhhhha##..',
  '.#whaaabbbbaah#.',
  '.#ha########ab#.',
  '##a#vnnnnnnn#b##',
  '#hb#nnnnnnnn#ba#',
  '#ab#nnnnnnnn#bb#',
  '##d#nnnnnnnn#d##',
  '.#bb########bb#.',
  '..#hhhaaaaaab#..',
  '...##bbddbb##...',
  '.....######.....',
]

// Deploy Agents in 4 × 7 lettering, with space for the animated ellipsis.
const prompt = ['#..', '.#.', '..#', '.#.', '#..']
const command = [
  '###. .... .... ##. .... .... ... .##. .... .... .... .#.. ....',
  '#..# .... .... .#. .... .... ... #..# .... .... .... .#.. ....',
  '#..# .##. ###. .#. .##. #..# ... #..# .### .##. ###. #### .###',
  '#..# #..# #..# .#. #..# #..# ... #### #..# #..# #..# .#.. #...',
  '#..# #### ###. .#. #..# .### ... #..# .### #### #..# .#.. .##.',
  '#..# #... #... .#. #..# ...# ... #..# ...# #... #..# .#.. ...#',
  '###. .### #... .## .##. ###. ... #..# ###. .### #..# ..## ###.',
].map(row => row.replaceAll(' ', '.'))
const check = ['.....#', '....#.', '#..#..', '.##...']
const done = [
  '###...##..#..#.####',
  '#..#.#..#.##.#.#...',
  '#..#.#..#.#.##.###.',
  '#..#.#..#.#..#.#...',
  '###...##..#..#.####',
]

function deploy(ctx, center, top, age, reduced) {
  const x = max(5, min(207, center - 86))
  const y = top - 53
  const mint = colors.ai.a
  ctx.save()
  ctx.globalAlpha *= min(1, (age - introEnd) * 12, (castEnd - age) * 8)
  box(ctx, x + 3, y + 3, 166, 28, ink)
  box(ctx, x + 3, y, 166, 28, mint)
  box(ctx, x, y + 3, 172, 22, mint)
  box(ctx, x + 2, y + 2, 168, 24, '#10263f')
  for (let i = 0; i < 3; i++) box(ctx, center - 5 + i * 2, y + 28 + i * 2, 10 - i * 4, 2, mint)
  ctx.translate(x + 19, y + 7)
  ctx.scale(2, 2)
  sprite(ctx, prompt, -6, 1, { '#': mint })
  sprite(ctx, command, 0, 0, { '#': white })
  for (let i = 0; i < 3; i++) {
    if (reduced || age > introEnd + 0.11 + i * 0.13) box(ctx, 63 + i * 2, 6, 1, 1, mint)
  }
  ctx.restore()
}

function portal(ctx, x, y, open, p, time, reduced) {
  const radius = round(17 * open)
  if (!radius) return
  for (let row = -4; row <= 4; row++) {
    const half = round(radius * Math.sqrt(1 - row * row / 21))
    box(ctx, x - half - 2, y + row, 2 * half + 4, 1, p.a + '45')
    box(ctx, x - half, y + row, 2 * half, 1, p.a)
    if (Math.abs(row) < 3 && half > 3) box(ctx, x - half + 3, y + row, 2 * half - 6, 1, ink)
  }
  box(ctx, x - radius, y, radius * 2, 1, p.b)
  if (reduced) return
  for (let i = 0; i < 6; i++) {
    const h = (i * 11 + time * 35) % 29
    const left = x + (i % 2 ? 1 : -1) * radius * (0.7 + i * 0.06)
    box(ctx, left, y - h, 1, 4, p.a + '75')
    box(ctx, left, y - h, 2, 2, p.h)
  }
}

function robot(ctx, bot, camera, phase, time, reduced, hud) {
  const { id, target, fire } = bot
  const x = round(bot.x) - camera
  const y = round(bot.y + (reduced ? 0 : 2 * sin(time * 5 + id * 2)))
  const p = paints[id]
  if (phase <= 0) return
  const open = unit(min(phase, 1 - phase) * 5)
  if (open) portal(ctx, x, y + 12, open, p, time, reduced)
  // Deployment and recall trace the same arc in opposite directions.
  const lift = unit((phase - 0.2) * 2)
  if (!lift) return
  ctx.save()
  if (reduced) ctx.globalAlpha *= lift
  else if (lift < 1) {
    ctx.beginPath()
    ctx.rect(x - 12, y - 14, 24, 27)
    ctx.clip()
    ctx.translate(0, round(24 * (1 - lift) ** 2 - 4 * sin(PI * lift)))
  }
  const jet = reduced ? 3 : 3 + round(sin(time * 20 + id))
  box(ctx, x - 2, y + 6, 4, jet, p.a)
  box(ctx, x - 1, y + 6, 2, jet + 1, p.h)
  sprite(ctx, antennae[id], x - 8, y - 10, p)
  sprite(ctx, shell, x - 8, y - 6, p)
  const look = target ? Math.sign(target.x + target.w / 2 - bot.x) : 0
  const firing = !reduced && fire > 0
  for (const dx of [-3, 1]) box(ctx, x + dx + look, y - 1, 2, 3, firing ? white : p.a)
  if (firing) {
    box(ctx, x + look * 10 - 3, y, 7, 1, p.a)
    box(ctx, x + look * 10, y - 3, 1, 7, white)
  }
  ctx.restore()
  if (bot.done > 0) {
    const left = max(1, min(349, x - 17))
    const top = max(hud, y - 23 - (reduced ? 0 : round(9 * (0.55 - bot.done))))
    ctx.save()
    ctx.globalAlpha *= unit(bot.done * 8)
    box(ctx, left, top, 34, 11, ink)
    box(ctx, left, top + 10, 34, 1, p.a)
    sprite(ctx, check, left + 3, top + 3, { '#': p.a })
    sprite(ctx, done, left + 12, top + 3, { '#': white })
    ctx.restore()
  }
}

const beetle = [
  '..#......#..',
  '...#....#...',
  '..########..',
  '.#whha#aaa#.',
  '#whhaa#aabb#',
  '#haaaa#aaab#',
  '#bb######bb#',
  '.##wa##aw##.',
  '..#aa##aa#..',
  '...######...',
]

function crawler(ctx, bot, camera, time) {
  const p = paints[bot.id]
  const stride = Math.floor(time * 15 + bot.id) % 2
  const biting = bot.phase === 'cling' && bot.fire > 0
  ctx.save()
  ctx.translate(round(bot.x) - camera, round(bot.y) + (biting ? 2 : 0))
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    if (bot.phase === 'fly') {
      const y = stride ? -9 : -4
      box(ctx, 4, y, 8, 4, p.a)
      box(ctx, 7, y - 1, 5, 3, white)
      box(ctx, 4, y + 3, 4, 3, p.h)
    } else if (bot.phase === 'cling') {
      // Pincers fold around the target on contact.
      box(ctx, 5, 0, 4, 8, ink)
      box(ctx, 6, 1, 2, 6, p.a)
      box(ctx, biting ? 2 : 4, 6, biting ? 6 : 4, 2, white)
    } else {
      for (let i = 0; i < 3; i++) {
        const x = 4 + i * 2
        const y = 2 + (stride + i) % 2
        box(ctx, x - 2, y - 1, 3, 2, ink)
        box(ctx, x, y, 2, 4, p.a)
      }
    }
    ctx.restore()
  }
  sprite(ctx, beetle, -6, -6, p)
  if (biting) {
    box(ctx, -5, 8, 10, 2, p.a)
    box(ctx, -1, 5, 2, 8, white)
  }
  ctx.restore()
}

export function drawHelperIcon(ctx, x, y, isCrawler) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(3, 3)
  const bot = { x: 0, y: 0, id: isCrawler ? 2 : 1, phase: 'fly' }
  if (isCrawler) crawler(ctx, bot, 0, 0)
  else robot(ctx, bot, 0, 1, 0, true, 0)
  ctx.restore()
}

function lock(ctx, bot, camera, time, first) {
  const { target: t, id } = bot
  const dx = t.x + t.w / 2 - bot.x
  const dy = t.y + t.h / 2 - bot.y
  const length = Math.hypot(dx, dy)
  const color = agentColors[id]
  const dash = color + '92'
  const stop = length - Math.hypot(t.w, t.h) / 2 - 3
  for (let i = 12 + round(time * 24) % 9; i < stop; i += 9) {
    for (let j = i; j < min(stop, i + 4); j++) {
      box(ctx, bot.x - camera + j * dx / length, bot.y + j * dy / length, 1, 1, dash)
    }
  }
  // Multiple agents can share a target. Paint its corner marks just once.
  if (!first) return
  for (const x of [t.x - camera - 3, t.x + t.w - camera + 2]) {
    for (const y of [t.y - 3, min(302, t.y + t.h + 2)]) {
      box(ctx, x, y, x < t.x - camera ? 6 : -5, 1, color)
      box(ctx, x, y, 1, y < t.y ? 6 : -5, color)
    }
  }
}

export function drawCluster(ctx, run, reduced) {
  const { agents, agent, cast } = run
  if (!agents.length || cast?.age < introEnd) return
  const camera = round(run.cameraX)
  const time = reduced ? 0 : cast?.age ?? castEnd + 6 - agent
  const hud = run.boss ? 85 : 50
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, hud, 384, 304 - hud)
  ctx.clip()
  if (run.helper === 'crawler') {
    ctx.globalAlpha *= unit(agent / 0.35)
    for (const bot of agents) crawler(ctx, bot, camera, time)
    ctx.restore()
    return
  }
  if (cast && cast.age < castEnd) {
    deploy(ctx, round(agents[1].x) - camera, round(min(...agents.map(b => b.y))), cast.age, reduced)
  }
  if (!cast && agent > 0.32) {
    for (const bot of agents) {
      if (bot.target) lock(ctx, bot, camera, time, agents.find(b => b.target === bot.target) === bot)
    }
  }
  for (const bot of agents) {
    const phase = cast ? (cast.age - introEnd - 0.06 - bot.id * 0.11) / 0.7 : agent / 0.38
    robot(ctx, bot, camera, phase, time, reduced, hud)
  }
  ctx.restore()
}
