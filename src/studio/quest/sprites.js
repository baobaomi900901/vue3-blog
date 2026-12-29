// Each character in a row is one pixel. Group adjacent pixels once so an
// animated sprite needs just a handful of colour changes on the CRT canvas.
const strips = new WeakMap()

export function sprite(ctx, rows, x, y, palette) {
  let groups = strips.get(rows)
  if (!groups) {
    const byColor = {}
    rows.forEach((row, dy) => {
      for (let i = 0; i < row.length;) {
        const color = row[i]
        let j = i + 1
        while (row[j] === color) j++
        if (color !== '.') (byColor[color] ||= []).push([i, dy, j - i])
        i = j
      }
    })
    groups = Object.entries(byColor)
    strips.set(rows, groups)
  }
  for (const [color, pixels] of groups) {
    ctx.fillStyle = palette[color]
    for (const [dx, dy, width] of pixels) ctx.fillRect(x + dx, y + dy, width, 1)
  }
}

export const ink = '#100e29'
export const white = '#fffada'

export function box(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}

const heart = [
  '..####..####..',
  '.#wwpp##pppp#.',
  '#wwpppprrpppr#',
  '#wppprrrrrrpr#',
  '#ppprrrrrrrrr#',
  '#prrrrrrrrrrd#',
  '#rrrrrrrrrrdd#',
  '.#rrrrrrrrdd#.',
  '..#rrrrrrdd#..',
  '...#rrrrdd#...',
  '....#rrdd#....',
  '.....#dd#.....',
  '......##......',
]
const lamp = [
  '....######....',
  '..##wwwwgg##..',
  '.#wwwwgggggo#.',
  '.#wwgggggggo#.',
  '.#wggwggwggo#.',
  '.#oggwggwggo#.',
  '..#oggwwggo#..',
  '...#ogwwgo#...',
  '....#owwo#....',
  '....######....',
  '....#wwcc#....',
  '....#ccbb#....',
  '.....#bb#.....',
  '......##......',
]
const icons = {
  heart: { '#': ink, w: white, p: '#ff9da8', r: '#ff3757', d: '#b30f56' },
  empty: { '#': '#7778a2', w: '#474870', p: '#393c60', r: '#262442', d: '#1c1a39' },
  idea: { '#': ink, w: white, g: '#ffdb45', o: '#ff9335', c: '#80eeff', b: '#6794cc' },
}

export function drawItem(ctx, type, x, y) {
  sprite(ctx, type === 'idea' ? lamp : heart, x, y, icons[type])
}

// # outline, a accent, h highlight, b midtone, d shadow, s/t skin,
// n/v fabric, e eyes, w ivory, g gold, p pink.
const base = {
  '#': ink, w: white, s: '#ffd7a4', t: '#ea846c', p: '#ff688a',
  n: '#30325c', v: '#676caa', e: ink, g: '#ffcd53',
}
export const colors = {
  designer: { ...base, a: '#ff829b', h: '#ffd5db', b: '#ef3f71', d: '#842458' },
  dev: { ...base, a: '#56ddff', h: '#baffff', b: '#2285db', d: '#2a439e' },
  pm: { ...base, a: '#ffcf62', h: '#fff3ae', b: '#f08d39', d: '#944051' },
  ai: { ...base, a: '#64ffbf', h: '#d6ffeb', b: '#25c3b4', d: '#267584', e: '#64ffbf' },
}

const heads = {
  designer: [
    '.......###..........',
    '.....##hah####......',
    '...##haaaabbaa##....',
    '..#hhaabbbbbbaa##...',
    '.#haaabbbbdbbbbb##..',
    '.#abbbddddddddddd#..',
    '..#dd#ggaaaahhaa#...',
    '..#baagwgbbaabbaa#..',
    '.#baabbgbttbbttbb#..',
    '.#baabbtsssstssst#..',
    '.#baabtsseesssees#..',
    '.#bbatssweesssees#..',
    '.#dbbttsseesssees#..',
    '#bdbaa#tppssssssp#..',
    '#abbab##tsssssws#...',
    '.#bdd#..##tttt##....',
    '..###.....####......',
  ],
  dev: [
    '......########......',
    '....##ahhaaaaa##....',
    '...#ahaabbbbbbaa#...',
    '..#aaaabnnnnnnbba#..',
    '..#abbnnnvvnnnnnn##.',
    '.#aabnvnnnnn#nnnnn#.',
    '.#abbnnn###n#t##nn#.',
    '.#bb##n#ttt#tssst#..',
    '.#d#ah#############.',
    '#bd#aa##whhha#whaa#.',
    '#bd#bb##haeea#aeea#.',
    '#bd#bd##aaeea#aeea#.',
    '.#d###nt#####s####..',
    '.#bbdn#tsssssssst#..',
    '..#abbd#tsssssws#...',
    '...#######tttt##....',
    '..........####......',
  ],
  pm: [
    '......###...###.....',
    '.....#haa###aaa##...',
    '..###hahhhhaaaaha#..',
    '..#hhhaaaaaaabbbaa#.',
    '...#aaabbbbaaaaaaa#.',
    '..#aaabbbaaaaaaab#..',
    '..#aabddbaabbgbb#...',
    '..#abbddbbbttttt#...',
    '..#bbdbbttsssssss#..',
    '..#bd#btsnnnssnns#..',
    '...#tbtsseesssees#..',
    '...#sstsseesssees#..',
    '...#tttsseesssees#..',
    '....###tssssswwws#..',
    '.......#tsssssss#...',
    '........##tttt##....',
    '..........####......',
  ],
  ai: [
    '....###.............',
    '...#wah#............',
    '...#aa#######.......',
    '....##hhwwhhha##....',
    '...#hahhhaaaaaha#...',
    '..#haabbbddddbbba#..',
    '..#aabd###########..',
    '.####d#vvnnnnnnnnn#.',
    '#wah##nvnnnnnnnnnn#.',
    '#hab##nnnneennneen#.',
    '#abd##nnnneennneen#.',
    '.#dd##nnnneennneen#.',
    '..##bd#nnnnnnnnnn#..',
    '..#bad#nnnnnaannn#..',
    '...#bab##########...',
    '....#baaahhhhhab#...',
    '.....###########....',
  ],
}
const coats = {
  designer: [
    '......#gaaaag#......',
    '.....#hagwwwga#.....',
    '.....#aagpppga#.....',
    '.....#bbgwwwgb#.....',
    '.....#bahaaahb#.....',
    '....#baabbbbaab#....',
    '....#bbaaaaaabb#....',
    '.....##########.....',
  ],
  dev: [
    '.....#bhhaaahh#.....',
    '....#baahhhaaha#....',
    '....#bahbaahbab#....',
    '....#bawbaaawab#....',
    '....#baabbbbab#.....',
    '....#bbaanvnab#.....',
    '....#dbbbbbbbd#.....',
    '.....#########......',
  ],
  pm: [
    '.....#bawwwwwa#.....',
    '....#baahwppwa#.....',
    '....#baabwpwab#.....',
    '....#baabwppwb#.....',
    '....#baabwpwab#.....',
    '....#bgaabwwab#.....',
    '....#bbbbaabb#......',
    '.....#########......',
  ],
  ai: [
    '.....#bdaaaadb#.....',
    '....#ahhhbbbaha#....',
    '....#ahaan#nab#.....',
    '....#baaneeenb#.....',
    '....#bbanabenb#.....',
    '....#dbbaaaaab#.....',
    '....#nnnhhhbnn#.....',
    '.....#########......',
  ],
}
const boot = [
  '.####..',
  '.#vn#..',
  '.#nn#..',
  '.#nb##.',
  '#ahwaa#',
  '#bbbbb#',
  '.#####.',
]
const glove = ['.###.', '#haa#', '#aab#', '#bbd#', '#wwh#', '#whb#', '.###.']
const blast = ['...####..', '.##www##.', '#haaahab#', '#aabbhab#', '#bdddba#.', '.######..']
const brush = [
  '#.....',
  '#aa#..',
  '#pbb#.',
  '.#bw#.',
  '..#wg#',
  '...#gw',
  '....#g',
]
const caseRows = ['..####..', '..#..#..', '.######.', '#bbaabb#', '#ddwwdd#', '#dnnnnd#', '#dnnnnd#', '.######.']
const pack = ['.###.', '#wah#', '#aaa#', '#bbb#', '#n#n#', '#n#n#', '#bbb#', '.###.', '..a..']
const strides = [[-2, -2, 2, 0], [0, -3, 0, 0], [1, 0, -1, 0], [2, 0, -2, -2], [0, 0, 0, -3], [-1, 0, 1, 0]]
const blinkOffset = { designer: 0, dev: 1.6, pm: 0.8, ai: 2.2 }

// Compress the pose into the 15-pixel crouch hitbox while keeping the face legible.
const duckHeads = Object.fromEntries(Object.entries(heads).map(([role, rows]) => [
  role, [0, 2, 4, 6, 8, 9, 10, 11, 13, 14, 15, 16].map(i => rows[i]),
]))

export function drawHero(ctx, role, centerX, feetY, scale, time, pose = 'idle', dir = 1, firing = false) {
  ctx.save()
  ctx.translate(Math.round(centerX), Math.round(feetY))
  ctx.scale(dir * scale, scale)
  const c = colors[role]
  const running = pose === 'run'
  const jumping = pose === 'jump' || pose === 'fall'
  const firingNow = firing || pose === 'attack'
  const frame = Math.floor(time * 14) % strides.length
  const crouch = pose === 'crouch'
  const bounce = running ? +(frame % 3 === 2) : +(pose === 'idle' && time % 1.4 > 0.8)
  const x = running ? 1 : 0
  const y = -30 + bounce
  const feet = pose === 'fall' ? [-1, -2, 1, 0] : [-2, -1, 1, -3]
  const [lx, ly, rx, ry] = running ? strides[frame] : jumping ? feet : [0, 0, 0, 0]
  if (crouch) {
    box(ctx, -8, -5, 16, 5, ink)
    box(ctx, -7, -4, 14, 3, c.b)
    box(ctx, -6, -2, 10, 1, c.h)
    sprite(ctx, duckHeads[role], -10, -15, c)
    box(ctx, -7, -4, 5, 3, ink)
    box(ctx, -6, -4, 3, 2, white)
  } else {
    sprite(ctx, boot, rx, -7 + ry, c)
    sprite(ctx, boot, -7 + lx, -7 + ly, c)
    if (role === 'ai') sprite(ctx, pack, -9, y + 15, c)
    if (!firingNow) sprite(ctx, glove, 3 - rx, y + (jumping ? 13 : 16 + ry), c)
    sprite(ctx, coats[role], -10, y + 15, c)
    sprite(ctx, heads[role], x - 10, y, c)
    if (pose === 'idle' && (time + blinkOffset[role]) % 3.2 > 3.08) {
      const shade = role === 'dev' ? c.a : role === 'ai' ? c.n : c.s
      const eyeY = role === 'ai' ? y + 9 : y + 10
      for (const eyeX of role === 'dev' || role === 'ai' ? [0, 5] : [-1, 4]) {
        box(ctx, eyeX, eyeY, 2, 3, shade)
        box(ctx, eyeX, eyeY + (role === 'dev' ? 1 : 2), 2, 1, c.e)
      }
    }
    const arm = running ? Math.max(-10, -7 - lx * 2) : -8
    if (role === 'designer') sprite(ctx, brush, -10, y + 11 + ly, c)
    if (role === 'pm') sprite(ctx, caseRows, Math.max(-10, arm - 2), y + 20 + ly, c)
    sprite(ctx, glove, arm, y + (jumping ? 14 : 16 + ly), c)
  }
  if (firingNow) {
    const barrel = crouch ? -9 : y + 14
    sprite(ctx, blast, 4, barrel, c)
    box(ctx, 13, barrel + 2, 3, 2, white)
    box(ctx, 14, barrel, 1, 6, c.h)
  }
  ctx.restore()
}
