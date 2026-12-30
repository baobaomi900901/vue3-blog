import { advanceCast, agentCost, arrangeAgents, beginCast, castEnd, feedback } from './skills.mjs'
import { bossHazard, enrageBoss, interruptBoss, updateBoss } from './deadline.mjs'

const VIEW = 384
const FLOOR = 304
const ARENA = 5760
const WIDTH = ARENA + VIEW
const BOSS_X = WIDTH - 76
// Leave enough runway to react to a wave even with Right held throughout.
const PLAYER_LIMIT = ARENA + 200
const SCROLL_OFFSET = 112
const STAND = 30
const SPEED = 112
const JUMP = 412
const GRAVITY = 960

const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
const tick = (seconds, dt) => seconds - dt < 1e-9 ? 0 : seconds - dt
const center = a => a.x + a.w / 2
const onScreen = (run, a) => a.x < run.cameraX + VIEW && a.x + a.w > run.cameraX
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x &&
  a.y < b.y + b.h && a.y + a.h > b.y

const points = { bug: 100, bubble: 150, terminal: 200, deadline: 1000 }

function buildLevel(run) {
  function item(type, x, floor) {
    run.items.push({ type, x, y: floor - 24, w: 14, h: 14 })
  }
  // The continuous floor is the accessible route. Stepped ledges reward exploration.
  for (const [x, y, w] of [
    [204, 248, 120], [462, 244, 110], [580, 188, 128], [840, 236, 156], [1100, 248, 96],
    [1440, 242, 144], [1584, 182, 104], [1970, 244, 148], [2290, 238, 128],
    [2650, 250, 132], [2790, 198, 124], [3050, 234, 144], [3320, 248, 104],
    [3710, 246, 142], [3950, 238, 134], [4090, 182, 112], [4410, 250, 168],
    [4720, 244, 146], [5020, 236, 128], [5150, 182, 112], [5390, 242, 134],
  ]) {
    run.platforms.push({ type: 'ledge', x, y, w, h: 12 })
    item('idea', x + 24, y)
    if (w >= 120) item('idea', x + w - 38, y)
  }
  for (const x of [
    108, 154, 362, 412, 750, 800, 1040, 1220, 1270, 1320, 1660, 1870, 2180, 2230,
    2580, 2870, 3190, 3240, 3510, 3560, 3870, 4190, 4350, 4610, 4900, 4950, 5220, 5480, 5530,
  ]) item('idea', x, FLOOR)
  for (const x of [2120, 2990, 3460, 3930, 4670, 5600, 5700]) item('heart', x, FLOOR)

  function enemy(type, x, w, h, hp, bottom) {
    run.enemies.push({
      type, x, y: bottom - h, w, h, hp, maxHp: hp, dir: -1, hit: 0,
      origin: x, age: 0, warning: 0, reload: 1.65, phase: 'patrol', timer: 0,
    })
  }
  for (const x of [1490, 1630, 1730, 2010, 2160, 2270, 2390, 2590, 2740, 2910, 3080, 3320,
    3450, 4080, 4260, 4380, 4670, 4850, 5190, 5340, 5540]) {
    enemy('bug', x, 26, 20, 3, FLOOR)
  }
  for (const x of [1800, 1900, 2080, 2300, 2520, 2670, 2830, 3180, 3390, 3980, 4190, 4300, 4820, 4980, 5260, 5460]) {
    enemy('bubble', x, 26, 22, 2, 281)
  }
  for (const x of [3830, 4520, 5110]) enemy('terminal', x, 28, 32, 4, FLOOR)
}

export function createRun(role) {
  const run = {
    role, status: 'playing', stage: 'idea', width: WIDTH, cameraX: 0,
    time: 0, score: 0, kills: 0, ideas: 0, skillCooldown: 0, skillDuration: 8,
    cast: null, requests: [], feedback: null, freeze: 0, agent: 0, agents: [], helper: null,
    checkpoint: null, boss: null,
    player: {
      type: 'player', x: 48, y: FLOOR - STAND, w: 20, h: STAND, vx: 0, vy: 0, dir: 1,
      hp: 3, maxHp: 3, grounded: true, crouching: false, invulnerable: 0,
      attackTime: 0, reload: 0, coyote: 0, jumpBuffer: 0,
      airJump: false, dash: 0, dashCooldown: 0,
    },
    platforms: [{ type: 'ground', x: 0, y: FLOOR, w: WIDTH, h: 56 }],
    items: [], enemies: [], shots: [], effects: [],
  }
  buildLevel(run)
  return run
}

function startBoss(run) {
  const { time, score, kills, ideas } = run
  // A retry discards active agents, so include any pre-arena cost in its saved score.
  run.checkpoint = { time, score: run.agent ? score - agentCost : score, kills, ideas }
  run.stage = 'deadline'
  run.cameraX = ARENA
  run.enemies = []
  run.items = []
  run.shots = []
  run.boss = {
    type: 'deadline', x: BOSS_X, origin: BOSS_X, y: FLOOR - 56, w: 56, h: 56, dir: -1,
    hp: 78, maxHp: 78, hit: 0, phase: 'idle', attack: 'dash', timer: 1.6, duration: 1.6,
    floor: FLOOR, left: ARENA, enraged: false, targetX: null, waves: 0,
  }
}

export function retryRun(run) {
  const next = createRun(run.role)
  if (run.status === 'lost' && run.checkpoint) {
    Object.assign(next, run.checkpoint)
    next.player.x = ARENA + SCROLL_OFFSET
    startBoss(next)
  }
  return next
}

function effect(run, type, source, duration = 0.28) {
  const { x, y, w, h } = source
  run.effects.push({ type, x, y, w, h, duration, ttl: duration })
}

function hurt(run) {
  const p = run.player
  if (p.invulnerable > 0 || run.status !== 'playing') return
  p.invulnerable = 1.2
  effect(run, 'hurt', p)
  if (--p.hp === 0) run.status = 'lost'
}

function hit(run, target, damage) {
  target.hp = Math.max(0, target.hp - damage)
  target.hit = 0.1
  if (target.hp) return
  run.score += points[target.type]
  run.kills++
  effect(run, 'burst', target, 0.45)
  if (target === run.boss) run.status = 'won'
}

function visibleTargets(run) {
  if (run.boss) return [run.boss]
  const targets = run.enemies.filter(e => e.hp && onScreen(run, e))
  // Keep the claws in screen order so their cables don't cross during the lift.
  if (run.role === 'pm') return targets.sort((a, b) => center(a) - center(b))
  const p = run.player
  const distance = e => Math.hypot(center(e) - center(p), e.y + e.h / 2 - p.y - p.h / 2)
  return targets.sort((a, b) => distance(a) - distance(b))
}

function finishCast(run) {
  const { targets, variant, decision } = run.cast
  const killsBefore = run.kills
  function killFeedback(label) {
    feedback(run, `${label} +${run.kills - killsBefore}`)
    if (run.status === 'won') run.feedback.finisher = true
  }
  const boss = run.boss
  run.cast = null
  run.player.invulnerable = Math.max(run.player.invulnerable, 0.35)
  if (run.role === 'dev' || variant === 'rainbow') {
    run.shots = run.shots.filter(shot => !shot.hostile)
  }
  switch (run.role) {
    case 'designer':
      if (variant === 'luxury') run.freeze = 3
      if (boss) hit(run, boss, variant === 'focus' ? 12 : 8)
      else if (!run.freeze) {
        for (const e of targets) hit(run, e, e.hp)
      }
      killFeedback('UI')
      break
    case 'dev':
      feedback(run, 'BUG -' + (boss ? Math.min(boss.hp, 8) : targets.length))
      for (const e of targets) hit(run, e, boss ? 8 : e.hp)
      break
    case 'pm': {
      if (boss) {
        interruptBoss(run)
        hit(run, boss, 8)
      } else {
        for (const e of targets) hit(run, e, e.hp)
      }
      if (decision === 'accept') {
        killFeedback('PRD')
      } else {
        feedback(run, 'REJECTED')
      }
      break
    }
  }
  run.enemies = run.enemies.filter(e => e.hp > 0)
}

export function onLedge(p) {
  return p.grounded && p.y + p.h < FLOOR
}

function movePlayer(run, input, dt) {
  const p = run.player
  const feet = p.y + p.h
  const dropping = input.down && input.jump && onLedge(p)
  p.coyote = p.grounded ? 0.11 : tick(p.coyote, dt)
  p.jumpBuffer = input.jump ? 0.13 : tick(p.jumpBuffer, dt)
  if (p.jumpBuffer && p.coyote) {
    p.vy = dropping ? 0 : -JUMP
    p.airJump = !dropping
    p.grounded = false
    p.coyote = p.jumpBuffer = 0
  } else if (input.jump && p.airJump) {
    // Keep some upward momentum so two quick taps still clear the laser.
    p.vy = -Math.hypot(JUMP, Math.min(0, p.vy))
    p.airJump = false
    p.jumpBuffer = 0
    effect(run, 'airJump', p, 0.26)
  }
  const direction = Number(!!input.right) - Number(!!input.left)
  p.dash = tick(p.dash, dt)
  p.dashCooldown = tick(p.dashCooldown, dt)
  if (input.dash && direction && !input.down && !p.dashCooldown) {
    p.dir = direction
    p.dash = 0.16
    p.dashCooldown = 0.46
  }
  p.crouching = p.grounded && !!input.down && !p.dash
  p.h = p.crouching ? 15 : STAND
  p.vx = p.dash ? p.dir * 420 : p.crouching ? 0 : direction * SPEED
  if (p.vx) p.dir = Math.sign(p.vx)
  const nextX = p.x + p.vx * dt
  p.x = clamp(nextX, run.boss ? ARENA : 0, PLAYER_LIMIT)
  if (nextX !== p.x) p.dash = 0
  p.vy += GRAVITY * dt
  p.y = feet - p.h + p.vy * dt
  const ceiling = run.boss ? 82 : 48
  if (p.y < ceiling) {
    p.y = ceiling
    p.vy = 0
  }
  p.grounded = false
  // Crossing the top from above is the only solid surface of a ledge.
  for (const platform of run.platforms) {
    // Gravity moves the feet below this surface by the next tick.
    if (dropping && feet === platform.y) continue
    if (feet > platform.y || p.y + p.h < platform.y ||
      p.x + p.w <= platform.x || p.x >= platform.x + platform.w) continue
    p.y = platform.y - p.h
    p.grounded = true
    p.airJump = false
    p.vy = 0
  }
  if (run.boss) return
  run.cameraX = Math.max(0, p.x - SCROLL_OFFSET)
  run.stage = p.x < 1344 ? 'idea' : p.x < 3584 ? 'prototype' : 'debug'
  if (run.cameraX >= ARENA) startBoss(run)
}

function collect(run) {
  run.items = run.items.filter(item => {
    if (!overlaps(run.player, item)) return true
    if (item.type === 'heart') {
      if (run.player.hp === run.player.maxHp) return true
      run.player.hp++
    } else {
      run.ideas++
      run.score += 50
    }
    effect(run, 'pickup', item)
    return false
  })
}

function fire(run, agent = null) {
  const p = run.player
  const x = agent ? agent.x : center(p)
  const y = agent ? agent.y : p.y + p.h / 2
  let nearest = Infinity, dx = p.dir, dy = 0
  // A little vertical aim assistance keeps airborne enemies in reach on touch screens.
  for (const target of agent ? [agent.target] : run.boss ? [run.boss] : run.enemies) {
    if (!target.hp || !onScreen(run, target)) continue
    const sx = center(target) - x, sy = target.y + target.h / 2 - y
    if (!agent && sx * p.dir < 0) continue
    const distance = Math.hypot(sx, sy)
    if (distance >= nearest) continue
    nearest = distance
    dx = distance ? sx : p.dir
    dy = sy
  }
  if (agent && nearest === Infinity) return
  const speed = 360 / (Math.hypot(dx, dy) || 1)
  run.shots.push({
    type: agent ? 'agent' : 'pulse', x: x - 4, y: y - 3, w: 8, h: 6,
    vx: dx * speed, vy: dy * speed, hostile: false,
    agentId: agent?.id, target: agent?.target,
  })
}

function recallAgents(run) {
  run.helper = null
  run.agent = 0
  run.agents = []
  run.score -= agentCost
  feedback(run, `TOKEN -${agentCost}`)
}

function updateAgents(run, dt) {
  run.agent = tick(run.agent, dt)
  if (!run.agent) return recallAgents(run)
  arrangeAgents(run, visibleTargets(run), dt)
  for (const agent of run.agents) {
    if (!agent.target?.hp || agent.reload || run.agent <= 0.35) continue
    if (run.helper === 'crawler') {
      if (agent.phase !== 'cling') continue
      hit(run, agent.target, 1)
    } else fire(run, agent)
    agent.reload = run.boss ? 1.5 : 0.8
    agent.fire = 0.13
  }
}

function updateEnemy(run, enemy, dt) {
  const p = run.player
  const dx = center(p) - center(enemy)
  const distance = Math.abs(dx)
  const terminal = enemy.type === 'terminal'
  const flying = enemy.type === 'bubble'
  const facing = Math.sign(dx) || enemy.dir
  enemy.age += dt
  enemy.timer = tick(enemy.timer, dt)

  if (enemy.phase === 'patrol') {
    if (distance > (terminal ? 208 : 156)) {
      if (terminal) return
      const angle = enemy.age * (flying ? 2 : 1.5)
      enemy.x = enemy.origin - Math.sin(angle) * 36
      enemy.dir = Math.cos(angle) > 0 ? -1 : 1
      if (flying) enemy.y = 259 + 4 * Math.sin(enemy.age * 4)
      return
    }
    enemy.phase = 'alert'
    enemy.timer = 0.32
  }
  if (enemy.phase === 'alert') {
    enemy.dir = facing
    if (enemy.timer) return
    enemy.phase = 'chase'
  }

  if (terminal) {
    enemy.dir = facing
    enemy.reload = tick(enemy.reload, dt)
    enemy.warning = enemy.reload <= 0.9 ? enemy.reload : 0
    if (enemy.reload > 0.9 && distance > 134) enemy.x += facing * 32 * dt
    if (enemy.reload === 0) {
      run.shots.push({
        type: 'error', x: center(enemy) - 5, y: FLOOR - 28, w: 10, h: 8,
        vx: 156 * enemy.dir, vy: 0, hostile: true,
      })
      enemy.reload = 2.6
    }
    return
  }
  if (enemy.phase === 'recover') {
    if (enemy.timer) return
    enemy.phase = 'chase'
  }
  if (enemy.phase === 'chase') {
    enemy.dir = facing
    if (flying) {
      const y = clamp(p.y + p.h - 30, 165, FLOOR - enemy.h)
      enemy.y += clamp(y - enemy.y, -58 * dt, 58 * dt)
    }
    if (distance > 62) {
      enemy.x += facing * (flying ? 64 : 54) * dt
      return
    }
    // Commit to the telegraphed direction so jumping over a rush is safe.
    enemy.phase = 'windup'
    enemy.timer = 0.22
    enemy.dive = flying ? clamp((p.y + p.h - 25 - enemy.y) / 0.24, -180, 180) : 0
  }
  if (enemy.phase === 'windup') {
    if (enemy.timer) return
    enemy.phase = 'rush'
    enemy.timer = 0.24
  }
  if (enemy.phase === 'rush') {
    enemy.x += enemy.dir * 248 * dt
    enemy.y = clamp(enemy.y + enemy.dive * dt, 150, FLOOR - enemy.h)
    if (!enemy.timer) {
      enemy.phase = 'recover'
      enemy.timer = 0.62
    }
  }
}

function updateShots(run, dt) {
  run.shots = run.shots.filter(shot => {
    if (shot.hostile && run.freeze) return onScreen(run, shot)
    if (shot.target) {
      if (!shot.target.hp || !onScreen(run, shot.target)) return false
      const dx = center(shot.target) - center(shot)
      const dy = shot.target.y + shot.target.h / 2 - shot.y - shot.h / 2
      const speed = 360 / (Math.hypot(dx, dy) || 1)
      shot.vx = dx * speed
      shot.vy = dy * speed
    }
    shot.x += shot.vx * dt
    shot.y += shot.vy * dt
    if (!onScreen(run, shot) || shot.y > FLOOR || shot.y + shot.h < 0) return false
    if (shot.hostile) {
      if (!overlaps(run.player, shot)) return true
      hurt(run)
    } else {
      const target = shot.target || run.boss || run.enemies.find(e => e.hp && overlaps(e, shot))
      if (!target?.hp || !onScreen(run, target) || !overlaps(target, shot)) return true
      if (run.status !== 'playing') return false
      hit(run, target, run.freeze && !run.boss ? target.hp : 1)
    }
    effect(run, 'spark', shot, 0.14)
    return false
  })
}

// One fixed simulation tick. The controller stops calling this while paused.
export function step(run, input, dt) {
  if (run.status !== 'playing' || dt <= 0) return
  if (input.skill && !run.cast && !run.skillCooldown) beginCast(run, visibleTargets(run), input.helper)
  if (run.cast) {
    advanceCast(run, input.decision, dt)
    if (run.cast.age >= castEnd) {
      finishCast(run)
      if (run.boss) enrageBoss(run)
    }
    return
  }
  run.time += dt
  const p = run.player
  for (const key of ['invulnerable', 'reload', 'attackTime']) p[key] = tick(p[key], dt)
  for (const key of ['skillCooldown', 'freeze']) run[key] = tick(run[key], dt)
  if (run.feedback && (run.feedback.ttl -= dt) <= 0) run.feedback = null
  run.effects = run.effects.filter(e => (e.ttl -= dt) > 0)
  movePlayer(run, input, dt)
  collect(run)
  if (input.attack && !p.reload) {
    fire(run)
    p.reload = 0.23
    p.attackTime = 0.12
  }
  for (const enemy of run.enemies) {
    enemy.hit = tick(enemy.hit, dt)
    if (!run.freeze && enemy.hp && onScreen(run, enemy)) updateEnemy(run, enemy, dt)
  }
  if (run.boss) {
    run.boss.hit = tick(run.boss.hit, dt)
    if (!run.freeze) updateBoss(run, dt)
  }
  if (run.agent) updateAgents(run, dt)
  updateShots(run, dt)
  if (run.boss) enrageBoss(run)
  run.enemies = run.enemies.filter(e => e.hp > 0)
  if (run.freeze) return
  const hazard = run.boss && bossHazard(run.boss)
  if (hazard && overlaps(p, hazard)) hurt(run)
  if (run.enemies.some(e => overlaps(p, e))) hurt(run)
  if (run.agent && run.status !== 'playing') recallAgents(run)
}
