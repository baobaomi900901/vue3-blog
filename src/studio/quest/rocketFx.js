import { box, ink, sprite, white } from './sprites.js'

const rocket = [
  '..........##..........',
  '.........#rr#.........',
  '........#hrrrd........',
  '.......#hhrrrdd.......',
  '.......#hrrrddd.......',
  '......#hrrrrrddd......',
  '......#wwwwwwss#......',
  '.....#wwwwwwwssb#.....',
  '.....#wwwwwwwssb#.....',
  '.....#www####wsb#.....',
  '.....#ww#bbbb#sb#.....',
  '.....#w#bwwccv#b#.....',
  '.....#w#bwcccv#b#.....',
  '.....#w#bcccav#b#.....',
  '.....#w#vaaaav#b#.....',
  '.....#ww#vvvv#sb#.....',
  '.....#www####wsb#.....',
  '.....#wwwwwwwssb#.....',
  '....##wwwwwwwssb##....',
  '...#r#wwwrrwwssb#d#...',
  '...#r#wwrwwrwssb#d#...',
  '..#hr#wwwwwwwssb#rd#..',
  '.#hrr#hhrrrrrddd#rdd#.',
  '.#hrr#rrrrrrrddd#rdd#.',
  '.#hrd##bbbbbbvv##rdd#.',
  '.#rd#..#vvvvvv#..#rd#.',
  '.#d#..#bssssssb#..#d#.',
  '.##...##########...##.',
]
const paint = {
  '#': ink, w: white, s: '#b9d4ff', b: '#6877c7', v: '#323471',
  r: '#ff4963', h: '#ffad84', d: '#ad254f', c: '#6ffbff', a: '#3284e3',
}
const unit = value => Math.max(0, Math.min(1, value))

function pad(ctx, release) {
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(192, 270)
    ctx.scale(side, 1)
    box(ctx, 76, -97, 22, 130, ink)
    box(ctx, 79, -94, 16, 125, paint.v)
    for (let i = 0; i < 6; i++) {
      box(ctx, 76, -90 + i * 21, 22, 4, paint.b)
      box(ctx, 83, -82 + i * 21, 8, 3, paint.c)
    }
    box(ctx, 84, -104, 6, 7, paint.r)
    for (const y of [-78, -46]) {
      const width = Math.round(54 * (1 - release))
      box(ctx, 76 - width, y, width, 10, ink)
      box(ctx, 76 - width, y, width, 3, paint.s)
    }
    box(ctx, 30, 0, 94, 33, ink)
    box(ctx, 30, 0, 94, 5, paint.b)
    for (let i = 0; i < 6; i++) box(ctx, 34 + i * 15, 10, 8, 8, '#ffb643')
    ctx.restore()
  }
}

function exhaust(ctx, length, time) {
  for (let i = 0; i < length; i += 4) {
    const width = Math.round((1 - i / length) * 17 + 2 * Math.sin(i + time * 140))
    if (width < 1) continue
    box(ctx, -width, i, width * 2, 4, '#ff6533')
    if (width > 4) box(ctx, 4 - width, i, width * 2 - 8, 4, '#ffda61')
    if (width > 9) box(ctx, 9 - width, i, width * 2 - 18, 4, white)
  }
}

// Thrust builds gradually as the rocket leaves the pad. Keep velocity and
// acceleration continuous at lift-off, then clear the frame before the fade.
export function launchHeight(progress) {
  const t = unit((progress - 0.19) / 0.76)
  return 405 * t ** 3
}

export function drawLaunch(ctx, progress, reduced) {
  const time = reduced ? 0 : progress
  const ignition = unit((progress - 0.05) / 0.14)
  const height = reduced ? (progress > 0.5 ? 85 : 0) : Math.round(launchHeight(progress))
  pad(ctx, unit(progress / 0.19))
  if (!reduced) {
    for (let i = 0; i < 32; i++) {
      const age = unit((progress - 0.12 - (i % 9) / 33) * 2)
      const size = Math.round((14 + i % 5 * 5) * Math.sin(age * Math.PI))
      const x = 192 + (i % 2 ? 1 : -1) * age * (64 + (i * 31) % 172)
      const y = 302 + i % 4 * 5 - age * (i * 13 % 80)
      if (!size) continue
      // Layer stepped puffs, lit from the plume at the center of the pad.
      const r = Math.ceil(size / 4)
      const edge = i % 2 ? -1 : 1
      box(ctx, x - 3 * r, y - 2 * r, 6 * r, 5 * r, paint.b)
      box(ctx, x - 4 * r, y - r, 8 * r, 3 * r, paint.b)
      box(ctx, x - 3 * r, y - 2 * r, 6 * r, 3 * r, paint.s)
      box(ctx, x - 2 * r, y - 3 * r, 4 * r, r, paint.s)
      box(ctx, x + edge * 2 * r, y - r, edge * 2 * r, 2 * r, paint.s)
      box(ctx, x + edge * r, y - 2 * r, edge * r, r, white)
    }
  }
  ctx.save()
  ctx.translate(192, 270 - height)
  exhaust(ctx, ignition * (38 + progress * 57 + Math.sin(time * 165) * 6), time)
  ctx.scale(4, 4)
  sprite(ctx, rocket, -11, -28, paint)
  ctx.restore()
  // Fade to the same night sky that sits behind the results.
  if (progress < 0.06) box(ctx, 0, 0, 384, 360, `rgba(0,0,0,${1 - progress / 0.06})`)
  box(ctx, 0, 0, 384, 360, `rgba(10,12,39,${unit((progress - 0.91) / 0.09)})`)
}
