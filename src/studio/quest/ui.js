import { drawHero, drawItem } from './art.js'
import { onLedge } from './simulation.mjs'
import { agentCost, roles } from './skills.mjs'
import { drawHelperIcon } from './clusterFx.js'
import { drawLaunch } from './rocketFx.js'
import { hitReview } from './reviewFx.js'

const ink = '#0a0c27'
const paper = '#fffbe5'
const gold = '#ffda61'
const cyan = '#6af3ff'
const coral = '#ff798b'
const mint = '#76ffbb'
const menus = {
  paused: { title: '游戏暂停', tint: cyan, options: ['继续', '重新选角'] },
  lost: { title: '挑战失败', tint: coral, options: ['重试', '重新选角'] },
  won: { title: '上线成功', tint: gold, options: ['查看作品集', '再玩一次', '重新选角'] },
}

// The same bounds drive painting and pointer input on the 384 × 360 CRT.
const portraits = roles.map((_, i) => [14 + 90 * i, 100, 86, 146])
const start = [77, 293, 230, 50]
const pause = [334, 5, 44, 37]
const helpers = [[32, 101, 154, 150], [198, 101, 154, 150]]
const option = (i) => [76, 180 + i * 51, 232, 44]

export function hitUI(state, x, y) {
  const inside = ([left, top, w, h]) => x >= left && y >= top && x < left + w && y < top + h
  if (state.mode === 'select') {
    const i = portraits.findIndex(inside)
    if (i >= 0) return 'role:' + roles[i].id
    if (inside(start)) return 'start'
  }
  if (state.mode === 'playing' && inside(pause)) return 'pause'
  if (state.mode === 'helper') {
    const i = helpers.findIndex(inside)
    return i >= 0 ? 'choice:' + i : null
  }
  if (state.mode === 'playing' && state.run.cast?.waiting) return hitReview(x, y)
  const index = menus[state.mode]?.options.findIndex((_, i) => inside(option(i)))
  return index >= 0 ? 'choice:' + index : null
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color
  ctx.fillRect(x, y, w, h)
}

function panel(ctx, x, y, w, h, color, notch = 4) {
  rect(ctx, x + notch, y, w - notch * 2, h, color)
  rect(ctx, x, y + notch, notch, h - notch * 2, color)
  rect(ctx, x + w - notch, y + notch, notch, h - notch * 2, color)
}

function text(ctx, value, x, y, size, color = paper, mono = false, maxWidth) {
  ctx.fillStyle = color
  ctx.font = mono ? `bold ${size}px Consolas, monospace` :
    `bold ${size}px "Microsoft YaHei", "PingFang SC", sans-serif`
  if (maxWidth) ctx.fillText(value, x, y, maxWidth)
  else ctx.fillText(value, x, y)
}

function star(ctx, x, y, r, color) {
  rect(ctx, x - r, y - 1, r * 2, 2, color)
  rect(ctx, x - 1, y - r, 2, r * 2, color)
  if (r > 5) rect(ctx, x - 2, y - 2, 4, 4, paper)
}

// Each row of the slanted arcade lettering is seven pixels across.
const letters = {
  M: [0b1100011, 0b1110111, 0b1111111, 0b1111111, 0b1101011, 0b1100011, 0b1100011, 0b1100011],
  O: [0b0111110, 0b1111111, 0b1100011, 0b1100011, 0b1100011, 0b1100011, 0b1111111, 0b0111110],
  B: [0b1111110, 0b1111111, 0b1100011, 0b1111110, 0b1111111, 0b1100011, 0b1111111, 0b1111110],
  Y: [0b1100011, 0b1100011, 0b1100011, 0b0110110, 0b0111110, 0b0011100, 0b0011100, 0b0011100],
  Q: [0b0111110, 0b1111111, 0b1100011, 0b1100011, 0b1100011, 0b1101011, 0b1111111, 0b0111110, 0b0000111],
  U: [0b1100011, 0b1100011, 0b1100011, 0b1100011, 0b1100011, 0b1100011, 0b1111111, 0b0111110],
  E: [0b1111111, 0b1111111, 0b1100000, 0b1111110, 0b1111110, 0b1100000, 0b1111111, 0b1111111],
  S: [0b0111111, 0b1111111, 0b1100000, 0b1111110, 0b0111111, 0b0000011, 0b1111111, 0b1111110],
  T: [0b1111111, 0b1111111, 0b0011100, 0b0011100, 0b0011100, 0b0011100, 0b0011100, 0b0011100],
}

function logo(ctx, word, center, top, sx, sy, cool) {
  const face = cool
    ? ['#f5ffff', '#baffff', '#83fff8', '#5cffff', '#2cbbff', '#45d2ff', '#63eaff', '#9affff', '#44dfff']
    : ['#fffde6', '#fff3a5', '#ffe96a', '#ffda4c', '#ff923d', '#ffad3a', '#ffc443', '#ffeb66']
  const left = center - word.length * 4 * sx
  for (let layer = 2; layer >= 0; layer--) {
    for (let i = 0; i < word.length; i++) {
      letters[word[i]].forEach((row, j) => {
        const shift = Math.round((6 - j) * sy / 4)
        const y = top + j * sy
        for (let k = 0; k < 7; k++) {
          if (!(row & (64 >> k))) continue
          const x = left + (8 * i + k) * sx + shift
          const first = k
          while (k < 6 && (row & (32 >> k))) k++
          const w = sx * (k - first + 1)
          if (layer === 2) rect(ctx, x - sx, y - 3, w + sx + 3, sy * 2 + 7, ink)
          if (layer === 1) rect(ctx, x - sx / 2, y + sy, w + sx / 2, sy, cool ? '#4652d9' : '#cc3462')
          if (layer === 0) rect(ctx, x, y, w, sy, face[j])
        }
      })
    }
  }
}

function skyline(ctx, horizon) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, '#0c1039')
  sky.addColorStop(0.46, '#30246e')
  sky.addColorStop(0.8, '#9c469a')
  sky.addColorStop(1, '#ff9381')
  rect(ctx, 0, 0, 384, horizon, sky)
  for (let i = 0; i < 68; i++) {
    rect(ctx, (i * 73) % 384, (i * i * 43) % (horizon - 48), 2, 2, i % 3 ? '#817ad7' : '#ffcfa9')
  }
  for (const [x, y, color] of [[28, 82, cyan], [70, 18, gold], [354, 105, gold], [323, 14, cyan]]) {
    star(ctx, x, y, 5, color)
  }
  for (let i = 0; i < 20; i++) {
    const x = i * 20
    const h = 16 + ((i * 19 + i * i) % 41)
    const y = horizon - h
    rect(ctx, x, y, 18, h, '#312359')
    rect(ctx, x, y, 2, h, '#7047a1')
    if (i % 3 === 0) {
      rect(ctx, x + 9, y - 17, 2, 17, '#392663')
      rect(ctx, x + 9, y - 18, 2, 3, coral)
    }
    for (let j = 4; j < h - 2; j += 7) {
      rect(ctx, x + 4, y + j, 4, 2, j % 2 ? '#9261bf' : '#d081aa')
      rect(ctx, x + 11, y + j, 4, 2, '#7356a8')
    }
  }
  rect(ctx, 0, horizon, 384, 360 - horizon, ink)
  rect(ctx, 0, horizon, 384, 3, '#8b70ea')
  for (const offset of [6, 13, 24, 49, 86, 146]) {
    rect(ctx, 0, horizon + offset, 384, 2, '#232156')
  }
}

function button(ctx, box, title, active) {
  const [x, y, w, h] = box
  panel(ctx, x, y, w, h, active ? '#d06438' : '#404678', 6)
  panel(ctx, x, y, w, h - 4, active ? gold : '#242950', 6)
  rect(ctx, x + 6, y, w - 12, 3, active ? paper : '#565b94')
  if (active) {
    for (let i = 0; i < 4; i++) {
      rect(ctx, x + 22 + i * 3, y + h / 2 - 10 + i * 2, 3, 16 - i * 4, ink)
    }
  }
  text(ctx, title, x + w / 2, y + h / 2 - 2, 22, active ? ink : paper)
}

function titleScreen(ctx, state, time) {
  const poster = state.mode === 'attract'
  skyline(ctx, poster ? 284 : 204)
  if (poster) {
    logo(ctx, 'MOBY', 192, 20, 10, 9, false)
    logo(ctx, 'QUEST', 192, 106, 8, 8, true)
    text(ctx, '产 品 大 冒 险', 192, 323, 27, gold)
  } else {
    logo(ctx, 'MOBY', 102, 22, 4, 5, false)
    logo(ctx, 'QUEST', 274, 22, 4, 5, true)
    text(ctx, '选择身份', 192, 87, 20)
    for (const side of [-1, 1]) {
      rect(ctx, 192 + side * 60, 86, side * 56, 2, '#8f79d8')
      star(ctx, 192 + side * 58, 87, 4, gold)
    }
  }
  roles.forEach((role, i) => {
    const [x, y, w, h] = portraits[i]
    const center = x + w / 2
    const active = !poster && state.role === role.id
    const floor = poster ? 284 : 208
    if (active) {
      const bob = Math.round(Math.sin(time * 5) * 2)
      for (let j = 0; j < 4; j++) {
        rect(ctx, center - 10 + j * 3, y + 2 + j * 3 + bob, 20 - j * 6, 3, gold)
      }
      star(ctx, x + 9, floor - 74, 5, paper)
      star(ctx, x + w - 9, floor - 34, 4, gold)
    }
    panel(ctx, x + 3, floor - 5, w - 6, 11, active ? gold : '#6759ac')
    rect(ctx, x + 8, floor - 5, w - 16, 4, active ? paper : role.tint)
    drawHero(ctx, role.id, center, floor - 2, 3, time, 'idle', i < 2 ? 1 : -1)
    if (!poster) {
      panel(ctx, x, y + h - 28, w, 28, active ? gold : ink)
      text(ctx, role.name, center, y + h - 14, 17, active ? ink : paper)
    }
  })
  if (poster) return
  const role = roles.find(r => r.id === state.role)
  text(ctx, role.effect, 210, 270, 19, role.tint)
  const keyX = Math.round(210 - ctx.measureText(role.effect).width / 2) - 36
  panel(ctx, keyX, 258, 26, 24, mint)
  text(ctx, 'K', keyX + 13, 270, 20, ink, true)
  button(ctx, start, '开始游戏', true)
}

function helperMenu(ctx, choice) {
  rect(ctx, 0, 0, 384, 360, '#080b29c9')
  panel(ctx, 18, 39, 348, 285, '#484883', 9)
  panel(ctx, 21, 42, 342, 279, '#151537', 7)
  text(ctx, '选择 ai助手', 192, 72, 26, paper)
  for (const side of [-1, 1]) star(ctx, 192 + side * 104, 71, 6, mint)
  helpers.forEach(([x, y, w, h], i) => {
    const center = x + w / 2
    const active = choice === i
    panel(ctx, x, y, w, h, active ? gold : '#454b80', 6)
    panel(ctx, x + 3, y + 3, w - 6, h - 6, active ? '#373269' : '#1e2248')
    drawHelperIcon(ctx, center, y + 47, i === 1)
    if (active) panel(ctx, x + 8, y + 83, w - 16, 31, gold)
    text(ctx, i ? '爬虫' : 'agent代理', center, y + 98, 21, active ? ink : paper)
    text(ctx, i ? '飞扑抱击' : '远程射击', center, y + 130, 16, i ? gold : mint)
  })
  text(ctx, `助战 6 秒 · 结束扣 ${agentCost} 分`, 192, 274, 17, coral)
  text(ctx, '← → 选择    J 确定    Esc 取消', 192, 301, 16)
}

// Show only one callout, below the floor. Wait for the actual wave before
// asking the player to jump, since a jump during the wind-up lands too early.
function hint(run) {
  if (run.cast?.waiting) return ['J 采纳 / K 驳回', gold]
  if (run.cast) {
    const role = roles.find(r => r.id === run.role)
    return [role.skill, role.tint]
  }
  if (run.freeze) return ['石化中，按 J 攻击', paper]
  const b = run.boss
  if (b) {
    if (b.phase === 'rage') return ['暴怒！小心折返', coral]
    if (b.phase === 'lock' || b.phase === 'slam') return ['锁定！移出红框', coral]
    if (b.phase === 'impact') return ['落地重砸！', coral]
    if (b.attack === 'laser' && (b.phase === 'warning' || b.phase === 'laser')) {
      if (run.player.airJump) return ['再按 L 二段跳！', cyan]
      return [run.player.grounded ? '激光！L 二段跳' : '激光！保持腾空', cyan]
    }
    if (b.attack === 'dash' && ['warning', 'dash', 'return'].includes(b.phase)) {
      if (b.enraged) return ['往返冲撞！按住 ↓', coral]
      return ['冲刺！按住 ↓ 蹲下', coral]
    }
    const wave = run.shots.find(s => s.type === 'wave' && s.x >= run.player.x)
    // Allow up to two thirds of a second before impact, even at the far edge.
    if (wave && wave.x - run.player.x <= -wave.vx * 2 / 3) return ['地波！按 L 跳跃', gold]
    if (b.phase === 'volley' || (b.enraged && b.attack === 'wave' && b.phase === 'warning')) {
      return ['三连波，逐发加速', gold]
    }
    if (b.phase === 'warning' || wave) return ['地波预警，见波再跳', gold]
    return ['按住 J 连发', paper]
  }
  if (onLedge(run.player)) return ['↓ + L 跳下平台', cyan]
  if (run.stage === 'debug') {
    const firing = run.enemies.some(e => e.type === 'terminal' && e.warning &&
      e.x + e.w > run.cameraX && e.x < run.cameraX + 384)
    if (firing || run.shots.some(s => s.type === 'error' && (run.player.x - s.x) * s.vx > 0)) {
      return ['按住 ↓ 蹲下躲避', coral]
    }
  }
  if (run.stage === 'idea') {
    if (run.player.x < 120) return ['向右移动  →', cyan]
    if (run.player.x < 420) return ['空中再按 L 二段跳', cyan]
    if (run.player.x < 920) return ['双击 ← 或 → 前冲', cyan]
    return ['按住 J 连发', coral]
  }
  return ['向右前进  →', cyan]
}

const stages = { idea: '收集灵感', prototype: '搭建原型', debug: '联调测试', deadline: '发布上线' }

function hud(ctx, run) {
  const { player, boss, skillCooldown } = run
  rect(ctx, 0, 0, 384, 47, '#0a0c27ed')
  ctx.save()
  ctx.scale(1.5, 1.5)
  for (let i = 0; i < player.maxHp; i++) {
    drawItem(ctx, i < player.hp ? 'heart' : 'empty', 6 + i * 16, 8)
  }
  drawItem(ctx, 'idea', 110, 8)
  ctx.restore()
  const score = String(run.score)
  text(ctx, run.score < 0 ? score : score.padStart(5, '0'), 122, 24, 22, paper, true, 74)
  text(ctx, run.ideas, 202, 24, 21, gold, true)
  const role = roles.find(r => r.id === run.role)
  panel(ctx, 228, 9, 25, 25, skillCooldown ? '#7985af' : mint)
  text(ctx, 'K', 241, 22, 21, ink, true)
  text(ctx, skillCooldown ? Math.ceil(skillCooldown) + 's' : role.skill, 287, 21, 19, skillCooldown ? paper : mint)
  rect(ctx, 258, 34, 58, 4, '#39416d')
  rect(ctx, 258, 34, Math.round(58 * (1 - skillCooldown / run.skillDuration)), 4, mint)
  panel(ctx, ...pause, gold)
  for (const x of [347, 359]) rect(ctx, x, 14, 6, 19, ink)
  if (boss) {
    panel(ctx, 10, 52, 364, 29, ink)
    text(ctx, boss.enraged ? '暴怒 II' : 'DEADLINE', 68, 67, 19, boss.enraged ? gold : coral, !boss.enraged)
    const width = Math.ceil(239 * boss.hp / boss.maxHp)
    rect(ctx, 122, 61, 239, 12, '#4b2851')
    rect(ctx, 122, 61, width, 12, boss.enraged ? '#ff421d' : '#ff506d')
    rect(ctx, 122, 61, width, 3, '#ffa392')
    rect(ctx, 240, 59, 3, 16, gold)
  }
  panel(ctx, 10, 316, 364, 36, ink)
  text(ctx, stages[run.stage], 74, 334, 18)
  rect(ctx, 134, 324, 2, 20, '#5a5594')
  const [message, color] = hint(run)
  text(ctx, message, 252, 334, 20, color)
}

function confetti(ctx, time) {
  const colors = [cyan, gold, mint, coral]
  for (let i = 0; i < 60; i++) {
    const x = (i * 175) % 384
    const y = Math.floor((i * i * 17 + time * (20 + i % 7 * 4)) % 360)
    rect(ctx, x, y, 4 + i % 4, 4, colors[i % 4])
  }
}

function menu(ctx, state, time, reduced) {
  const { title, tint, options } = menus[state.mode]
  const won = state.mode === 'won'
  const top = won ? 66 : 54
  const bottom = option(options.length - 1)[1] + 62
  rect(ctx, 0, 0, 384, 360, won ? ink : '#080b29a8')
  if (won) {
    confetti(ctx, reduced ? 1 : time)
    if (state.run.feedback?.finisher) {
      panel(ctx, 148, 24, 88, 30, ink)
      text(ctx, state.run.feedback.text, 192, 39, 20, gold, true)
    }
  }
  panel(ctx, 40, top, 304, bottom - top, tint, 10)
  panel(ctx, 43, top + 3, 298, bottom - top - 6, '#161739', 8)
  for (const side of [-1, 1]) star(ctx, 192 + side * 108, 100, 8, tint)
  text(ctx, title, 192, 102, 34, ink)
  text(ctx, title, 192, 99, 34, tint)
  text(ctx, '本局 ' + state.run.score, 123, 147, 18, paper, false, 128)
  text(ctx, '最高 ' + state.best, 261, 147, 18, gold, false, 128)
  options.forEach((label, i) => button(ctx, option(i), label, state.choice === i))
}

export function drawUI(ctx, state, time, reduced) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (state.mode === 'attract' || state.mode === 'select') {
    titleScreen(ctx, state, reduced || state.mode === 'attract' ? 0 : time)
  } else if (state.mode === 'playing') {
    hud(ctx, state.run)
  } else if (state.mode === 'helper') {
    helperMenu(ctx, state.choice)
  } else if (state.mode === 'explosion') {
    const fade = Math.max(0, (state.progress - 0.76) / 0.24)
    rect(ctx, 0, 0, 384, 360, `rgba(0,0,0,${fade})`)
  } else if (state.mode === 'blackout') {
    rect(ctx, 0, 0, 384, 360, '#000')
  } else if (state.mode === 'launch') {
    skyline(ctx, 303)
    drawLaunch(ctx, state.progress, reduced)
  } else {
    menu(ctx, state, time, reduced)
  }
  ctx.restore()
}
