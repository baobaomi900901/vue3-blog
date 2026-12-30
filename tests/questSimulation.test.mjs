import assert from 'node:assert/strict'
import test from 'node:test'
import { createRun, onLedge, retryRun, step } from '../src/studio/quest/simulation.mjs'

const dt = 1 / 60
const forward = { right: true, attack: true }

function advance(run, frames, keys = {}) {
  for (let i = 0; i < frames; i++) step(run, keys, dt)
}

// Drive the same input surface as the cabinet without editing the game state.
function until(run, done, controls = {}) {
  for (let frame = 0; frame < 6000 && run.status === 'playing' && !done(); frame++) {
    step(run, typeof controls === 'function' ? controls() : controls, dt)
  }
  assert.ok(done(), `Timed out in ${run.stage} at x=${run.player.x}, status=${run.status}`)
}

function dodge(run) {
  const { boss, player, shots } = run
  if (boss?.attack === 'dash' && ['warning', 'dash', 'return'].includes(boss.phase)) return 'down'
  if (boss?.phase === 'lock' && Math.abs(boss.targetX - player.x - player.w / 2) < 60) {
    return boss.targetX - run.cameraX > 140 ? 'left' : 'right'
  }
  if (boss?.phase === 'recover' && player.dir < 0) return 'right'
  if (boss?.attack === 'laser' && boss.phase === 'warning' && boss.timer < 0.65 &&
      (player.grounded || (player.airJump && boss.timer < 0.36))) return 'jump'
  if (player.grounded && shots.some(s =>
    s.type === 'wave' && s.x > player.x && s.x - player.x < -s.vx * 0.45)) return 'jump'
}

for (const role of ['designer', 'dev', 'pm', 'ai']) {
  test(`${role} can ship with held fire, skills and both Deadline phases`, () => {
    const run = createRun(role)
    const stages = new Set(), warnings = new Set()
    let frames = 0
    until(run, () => run.status !== 'playing', () => {
      frames++
      const { boss, player } = run
      stages.add(run.stage)
      if (boss?.phase === 'warning') warnings.add(boss.attack)
      const action = dodge(run)
      return {
        right: !boss || action === 'right', left: action === 'left',
        attack: true, down: action === 'down', jump: action === 'jump',
        skill: !run.skillCooldown && player.x > 1300 && !boss,
        decision: run.cast?.waiting ? 'reject' : null,
      }
    })
    assert.deepEqual([...stages], ['idea', 'prototype', 'debug', 'deadline'])
    assert.deepEqual([...warnings], ['dash', 'wave', 'laser'])
    assert.equal(run.status, 'won')
    assert.equal(run.boss.hp, 0)
    assert.equal(run.player.hp, run.player.maxHp)
    // Count full frames, including cut-ins. The scenery clock slows during skills.
    assert.ok(frames * dt >= 60 && frames * dt <= 90)
    assert.equal(run.score, run.checkpoint.score + 1000)
    const result = structuredClone(run)
    advance(run, 60, forward)
    assert.deepEqual(run, result)
  })
}

test('one button at a time suffices, including stops to shoot and duck without firing', () => {
  const run = createRun('designer')
  until(run, () => run.status !== 'playing', () => {
    const x = run.player.x
    const nearby = !run.player.reload && run.enemies.some(e => e.x > x && e.x < x + 215)
    const button = dodge(run) || (run.boss || nearby ? 'attack' : 'right')
    return { [button]: true }
  })
  assert.equal(run.status, 'won')
  assert.ok(run.time <= 90)
  assert.equal(run.kills, 41)
  assert.equal(run.score, run.ideas * 50 + 21 * 100 + 16 * 150 + 3 * 200 + 1000)
})

test('bugs and bubbles spot the player, chase, telegraph a rush and recover', () => {
  for (const type of ['bug', 'bubble']) {
    const run = createRun('dev')
    const enemy = run.enemies.find(e => e.type === type)
    run.enemies = [enemy]
    enemy.origin = enemy.x = 300
    advance(run, 20)
    assert.equal(enemy.phase, 'patrol')
    run.player.x = 140
    step(run, {}, dt)
    assert.equal(enemy.phase, 'alert')
    const x = enemy.x
    advance(run, 12)
    assert.equal(enemy.x, x)
    until(run, () => enemy.phase === 'chase')
    advance(run, 20)
    assert.ok(enemy.x < x - 15)
    until(run, () => enemy.phase === 'windup')
    assert.equal(run.player.hp, 3)
    const dodge = structuredClone(run)
    until(run, () => enemy.phase === 'recover')
    assert.equal(run.player.hp, 2)
    step(dodge, { jump: true }, dt)
    until(dodge, () => dodge.enemies[0].phase === 'recover')
    assert.equal(dodge.player.hp, 3)
  }
})

test('terminals only move into firing range after spotting the player', () => {
  const run = createRun('dev')
  const terminal = run.enemies.find(e => e.type === 'terminal')
  run.enemies = [terminal]
  terminal.x = 308
  advance(run, 180)
  assert.equal(terminal.phase, 'patrol')
  assert.equal(run.shots.length, 0)
  run.player.x = 116
  until(run, () => terminal.phase === 'alert')
  until(run, () => terminal.warning)
  assert.ok(terminal.x < 308)
  const aimX = terminal.x
  until(run, () => run.shots.length)
  assert.equal(terminal.x, aimX)
  assert.ok(run.shots[0].vx < 0)
})

test('players can bypass every enemy, then react to waves even at close range', () => {
  const run = createRun('designer')
  const p = run.player
  until(run, () => run.boss, () => ({
    right: true,
    jump: (p.grounded || (p.airJump && p.vy >= 0)) &&
      run.enemies.some(e => e.x > p.x && e.x - p.x < 66),
  }))
  assert.equal(run.kills, 0)
  assert.equal(run.score, run.ideas * 50)
  let lastWave, waveFrames = 0
  until(run, () => run.status !== 'playing', () => {
    // Keep running toward the boss and allow 300 ms to respond after seeing a wave.
    const wave = run.shots.find(s => s.type === 'wave' && s.x > p.x)
    waveFrames = wave && wave === lastWave ? waveFrames + 1 : 0
    lastWave = wave
    const action = dodge(run)
    const dodgingSlam = ['lock', 'slam', 'impact'].includes(run.boss.phase)
    return {
      attack: true, right: !dodgingSlam, left: action === 'left', down: action === 'down',
      jump: wave ? waveFrames === 18 : action === 'jump',
    }
  })
  assert.equal(run.status, 'won')
  assert.equal(run.kills, 1)
  assert.equal(p.hp, p.maxHp)
  assert.equal(p.hp, p.maxHp)
})

test('the air jump can fire once, with a fresh jump buffered just before landing', () => {
  const run = createRun('ai')
  const p = run.player
  step(run, { jump: true }, dt)
  until(run, () => p.vy >= 0)
  const apex = p.y
  step(run, { jump: true }, dt)
  assert.ok(p.vy < 0 && p.y < apex)
  advance(run, 8)
  const speed = p.vy
  step(run, { jump: true }, dt)
  assert.ok(p.vy > speed)
  until(run, () => p.vy > 0 && p.y > 250)
  step(run, { jump: true }, dt)
  assert.ok(p.vy > 0)
  until(run, () => p.vy < 0)
  assert.ok(p.airJump)
})

test('jump inputs just after walking off a ledge still work', () => {
  const run = createRun('ai')
  const p = run.player
  until(run, () => p.x >= 170, { right: true })
  step(run, { jump: true }, dt)
  until(run, () => p.grounded, { right: true })
  assert.equal(p.y + p.h, run.platforms.find(a => a.type === 'ledge').y)
  until(run, () => !p.grounded, { right: true })
  advance(run, 3)
  assert.ok(p.vy > 0)
  step(run, { jump: true }, dt)
  assert.ok(p.vy < 0)
})

test('down and jump drops through one ledge at a time and still jumps from the ground', () => {
  const run = createRun('dev')
  const p = run.player
  // Climb the first pair of steps, straddling the gap between their edges.
  until(run, () => p.x >= 420, { right: true })
  for (const height of [244, 188]) {
    step(run, { right: true, jump: true }, dt)
    until(run, () => p.grounded, { right: true })
    assert.equal(p.y + p.h, height)
  }

  const down = { down: true }
  const drop = { down: true, jump: true }
  advance(run, 15, down)
  assert.ok(onLedge(p) && p.crouching)
  assert.equal(p.y + p.h, 188)
  step(run, drop, dt)
  assert.equal(onLedge(p), false)
  assert.ok(!p.grounded && !p.crouching)
  assert.ok(p.vy > 0 && p.y + p.h > 188)
  // A deliberate drop consumes the jump, including its coyote window.
  step(run, { jump: true }, dt)
  assert.ok(p.vy > 0)
  advance(run, 40, down)
  assert.ok(p.grounded && p.crouching)
  assert.equal(p.y + p.h, 244)

  step(run, drop, dt)
  advance(run, 40, down)
  assert.ok(p.grounded && p.crouching)
  assert.equal(p.y + p.h, run.platforms.find(a => a.type === 'ground').y)
  assert.equal(onLedge(p), false)
  step(run, drop, dt)
  assert.ok(!p.grounded && p.vy < 0)
})

function cast(run, decision = 'accept') {
  step(run, { skill: true }, dt)
  assert.ok(run.cast)
  until(run, () => !run.cast, () => run.cast.waiting ? { decision } : {})
}

// The second and third closest Bugs straddle the logo's 128px blast radius.
function bugGroup(role) {
  const run = createRun(role)
  run.enemies = [264, 136, 265].map(x => ({ ...run.enemies[0], x, origin: x }))
  return run
}

test('each batch of six design requests includes every variant, even on an empty screen', () => {
  const run = createRun('designer')
  const variants = ['breath', 'focus', 'logo', 'luxury', 'rainbow', 'v1']
  for (let batch = 0; batch < 2; batch++) {
    const seen = []
    for (let i = 0; i < variants.length; i++) {
      until(run, () => !run.skillCooldown)
      step(run, { skill: true }, dt)
      seen.push(run.cast.variant)
      until(run, () => !run.cast)
      assert.equal(run.feedback.text, 'UI +0')
    }
    assert.deepEqual(seen.sort(), variants)
    assert.equal(run.score, 0)
  }
})

test('empty casts never award points and only the Agent cluster has a cost', () => {
  for (const role of ['dev', 'pm', 'ai']) {
    const run = createRun(role)
    const enemies = structuredClone(run.enemies)
    cast(run, 'reject')
    until(run, () => !run.agent)
    assert.deepEqual(run.enemies, enemies)
    assert.equal(run.score, role === 'ai' ? -1024 : 0)
    assert.equal(run.kills, 0)
    if (role === 'pm') assert.equal(run.feedback.text, 'REJECTED')
  }
})

test('design requests hit the nearest target, its neighbors or the entire screen', () => {
  for (const [variant, survivors] of [
    ['focus', [264, 265]], ['logo', [265]], ['breath', []], ['rainbow', []], ['v1', []],
    ['luxury', [264, 136, 265]],
  ]) {
    const run = bugGroup('designer')
    run.kills = 10
    run.requests = [variant]
    cast(run)
    assert.deepEqual(run.enemies.map(e => e.x), survivors, variant)
    assert.equal(run.score, (3 - survivors.length) * 100)
    assert.equal(run.feedback.text, 'UI +' + (3 - survivors.length))
  }
})

function firstTerminal(role) {
  const run = createRun(role)
  until(run, () => run.player.x >= 3360, forward)
  until(run, () => run.player.x >= 3660, { right: true })
  until(run, () => run.enemies.some(e => e.warning))
  until(run, () => run.shots.some(s => s.type === 'error'))
  return run
}

test('cls locks the battlefield until impact, clears only visible foes and hostile shots, then cools down', () => {
  const run = firstTerminal('dev')
  step(run, { attack: true }, dt)
  const battlefield = () => [run.player, run.enemies, run.shots, run.score, run.cameraX]
  const before = structuredClone(battlefield())
  const { time, score, enemies } = run
  advance(run, 86, { ...forward, skill: true, jump: true })
  assert.ok(run.cast && run.time > time && run.time - time < 0.3)
  assert.deepEqual(battlefield(), before)
  step(run, {}, dt)
  assert.equal(run.cast, null)
  assert.deepEqual(run.shots.map(s => s.type), ['pulse'])
  assert.equal(run.enemies.length, enemies.length - 1)
  assert.equal(run.score, score + 200)
  assert.equal(run.feedback.text, 'BUG -1')
  assert.equal(run.player.invulnerable, 0.35)
  assert.equal(run.skillCooldown, 8)
  advance(run, 21)
  assert.equal(run.player.invulnerable, 0)
  advance(run, 8 * 60 - 21, { skill: true })
  assert.equal(run.cast, null)
  assert.equal(run.skillCooldown, 0)
  step(run, { skill: true }, dt)
  assert.ok(run.cast)
})

test('luxury freezes enemies and their shots for three seconds, allowing one-hit shatters', () => {
  const run = firstTerminal('designer')
  run.requests = ['luxury']
  const shot = run.shots.find(s => s.type === 'error')
  const frozen = structuredClone({ shot, enemies: run.enemies })
  const score = run.score
  cast(run)
  assert.equal(run.freeze, 3)
  advance(run, 30)
  assert.deepEqual({ shot, enemies: run.enemies }, frozen)
  step(run, { attack: true }, dt)
  advance(run, 148)
  assert.equal(run.score, score + 200)
  assert.deepEqual(shot, frozen.shot)
  step(run, { down: true }, dt)
  assert.equal(run.freeze, 0)
  until(run, () => shot.x + shot.w < run.player.x, { down: true })
  assert.equal(run.player.hp, run.player.maxHp)
})

test('PM waits indefinitely and applies one decision to all visible live enemies', () => {
  for (const decision of ['accept', 'reject']) {
    const run = bugGroup('pm')
    const [bug] = run.enemies
    const bugAt = x => ({ ...bug, x, origin: x })
    const left = 32, right = left + 384
    run.cameraX = left
    // One pixel inside either edge counts. Merely touching the screen does not.
    const visible = [...run.enemies, bugAt(left - bug.w + 1), bugAt(right - 1)]
    const outside = [bugAt(left - bug.w), bugAt(right)]
    run.enemies = [...visible, ...structuredClone(outside), { ...bugAt(320), hp: 0 }]
    step(run, { skill: true, decision: 'accept' }, dt)
    assert.deepEqual(new Set(run.cast.targets), new Set(visible))
    advance(run, 56, forward)
    assert.equal(run.cast.waiting, false)
    step(run, forward, dt)
    assert.equal(run.cast.waiting, true)
    const waiting = structuredClone(run)
    advance(run, 60 * 30, forward)
    assert.deepEqual(run, waiting)
    step(run, { decision }, dt)
    assert.equal(run.cast.waiting, false)
    assert.equal(run.kills, 0)
    until(run, () => !run.cast)
    assert.deepEqual(new Set(run.enemies), new Set(outside))
    assert.equal(run.feedback.text, decision === 'accept' ? 'PRD +5' : 'REJECTED')
    assert.equal(run.kills, visible.length)
    assert.equal(run.score, visible.length * 100)
  }
})

test('only an accepted review shows PRD for a finishing blow on Deadline', () => {
  for (const decision of ['accept', 'reject']) {
    const run = createRun('pm')
    until(run, () => run.boss, forward)
    const previousKills = run.kills
    assert.ok(previousKills > 0)
    run.boss.hp = 8
    cast(run, decision)
    assert.equal(run.status, 'won')
    assert.equal(run.kills, previousKills + 1)
    assert.equal(run.feedback.text, decision === 'accept' ? 'PRD +1' : 'REJECTED')
    assert.equal(!!run.feedback.finisher, decision === 'accept')
  }
})

test('design feedback only counts a lethal hit on Deadline', () => {
  const run = createRun('designer')
  until(run, () => run.boss, forward)
  for (const hp of [78, 8]) {
    run.skillCooldown = 0
    run.boss.hp = hp
    run.requests = ['rainbow']
    cast(run)
    assert.equal(run.feedback.text, hp === 8 ? 'UI +1' : 'UI +0')
    assert.equal(!!run.feedback.finisher, hp === 8)
  }
})

test('three crawlers walk, lift off, attach to moving targets and attack without shots', () => {
  const run = bugGroup('ai')
  step(run, { skill: true, helper: 'crawler' }, dt)
  advance(run, 35)
  const starts = run.agents.map(a => a.x)
  advance(run, 15)
  assert.equal(run.agents.length, 3)
  run.agents.forEach((bot, i) => {
    assert.equal(bot.phase, 'crawl')
    assert.notEqual(bot.x, starts[i])
    assert.equal(bot.y, 297)
  })
  until(run, () => !run.cast)
  assert.ok(run.agents.every(a => a.phase === 'fly' && a.y < 297))
  step(run, {}, dt)
  assert.deepEqual(new Set(run.agents.map(a => a.target)), new Set(run.enemies))
  assert.ok(run.enemies.every(e => e.hp === e.maxHp))
  until(run, () => run.agents.every(a => a.phase === 'cling'))
  assert.ok(run.enemies.every(e => e.hp === e.maxHp - 1))
  const offsets = run.agents.map(a => a.x - a.target.x)
  advance(run, 6)
  run.agents.forEach((a, i) => assert.ok(Math.abs(a.x - a.target.x - offsets[i]) < 0.001))
  until(run, () => !run.agent, () => {
    assert.equal(run.shots.length, 0)
    return {}
  })
  assert.equal(run.kills, 3)
  assert.equal(run.score, 300 - 1024)
  assert.deepEqual(run.agents, [])
})

test('shared crawler bites count a finishing hit and the deployment cost only once', () => {
  const run = createRun('ai')
  until(run, () => run.boss, forward)
  run.shots = []
  run.boss.hp = 1
  const { kills, score } = run
  step(run, { skill: true, helper: 'crawler' }, dt)
  until(run, () => run.status === 'won')
  assert.equal(run.kills, kills + 1)
  assert.equal(run.score, score + 1000 - 1024)
  assert.equal(run.agent, 0)
})

test('three Agents track separate moving targets, report completion and return after six seconds', () => {
  const run = bugGroup('ai')
  cast(run)
  assert.equal(run.agent, 6)
  assert.equal(run.agents.length, 3)
  assert.deepEqual(new Set(run.agents.map(a => a.target)), new Set(run.enemies))
  step(run, {}, dt)
  assert.deepEqual(run.shots.map(s => s.agentId), [0, 1, 2])
  until(run, () => run.agents.some(a => a.done))
  assert.ok(run.kills > 0)
  until(run, () => run.agent <= 0.35 + 1e-9)
  assert.equal(run.score, 300)
  // New targets during recall must not trigger another volley.
  run.enemies = bugGroup('ai').enemies
  advance(run, 20)
  assert.equal(run.shots.length, 0)
  assert.equal(run.agents.length, 3)
  assert.equal(run.score, 300)
  step(run, {}, dt)
  assert.equal(run.agent, 0)
  assert.deepEqual(run.agents, [])
  assert.equal(run.feedback.text, 'TOKEN -1024')
  assert.equal(run.score, -724)
  assert.ok(Math.abs(run.skillCooldown - 2) < 1e-9)
  until(run, () => !run.skillCooldown)
  assert.equal(run.score, -724)
})

test('a deployment cut short by victory or defeat is charged once before settlement', () => {
  const win = createRun('ai')
  until(win, () => win.boss, forward)
  win.boss.hp = 1
  win.score = 0
  cast(win)
  advance(win, 90)
  assert.equal(win.status, 'won')
  assert.equal(win.score, -24)
  assert.equal(win.agent, 0)

  const loss = bugGroup('ai')
  loss.player.x = 136
  loss.player.hp = 1
  cast(loss)
  advance(loss, 90)
  assert.equal(loss.status, 'lost')
  assert.equal(loss.ideas, 1)
  assert.equal(loss.score, 50 - 1024)
  assert.equal(loss.agent, 0)
  assert.equal(retryRun(loss).score, 0)
})

test('retrying Deadline keeps the cost of a deployment started before the checkpoint', () => {
  const run = createRun('ai')
  until(run, () => run.player.x > 5800, forward)
  const before = run.score
  cast(run)
  until(run, () => run.boss, { right: true })
  assert.ok(run.agent > 0)
  assert.equal(run.score, before)
  until(run, () => run.status === 'lost')
  assert.equal(run.score, before - 1024)
  assert.equal(retryRun(run).score, run.score)
})

test('Deadline takes capped skill damage and retains the corresponding secondary effects', () => {
  for (const skill of ['dev', 'pm', 'logo', 'breath', 'luxury', 'rainbow', 'focus', 'v1', 'ai']) {
    const run = createRun(['dev', 'pm', 'ai'].includes(skill) ? skill : 'designer')
    if (run.role === 'designer') run.requests = [skill]
    until(run, () => run.boss, forward)
    until(run, () => run.shots.some(s => s.type === 'wave'), { down: true })
    const { boss } = run
    const hp = boss.hp
    cast(run)
    if (skill === 'ai') {
      assert.deepEqual(run.agents.map(a => a.target), [boss, boss, boss])
      until(run, () => boss.hp === hp - 3)
      continue
    }
    assert.equal(boss.hp, hp - (skill === 'focus' ? 12 : 8), skill)
    if (skill === 'pm') {
      assert.equal(boss.phase, 'idle')
      assert.equal(run.feedback.text, 'PRD +0')
      assert.ok(!run.feedback.finisher)
    }
    if (skill === 'luxury') assert.equal(run.freeze, 3)
    if (['dev', 'pm', 'rainbow'].includes(skill)) assert.equal(run.shots.length, 0)
  }
})

function enterRage() {
  const run = createRun('dev')
  until(run, () => run.boss, forward)
  const b = run.boss
  until(run, () => b.enraged, () => {
    const action = dodge(run)
    return { attack: true, down: action === 'down', jump: action === 'jump' }
  })
  assert.equal(b.hp, b.maxHp / 2)
  assert.equal(b.phase, 'rage')
  assert.ok(!run.shots.some(s => s.hostile))
  return run
}

test('Deadline locks once at the right wall and slams the marked spot, not the fleeing player', () => {
  const run = enterRage()
  const b = run.boss
  until(run, () => b.phase === 'return', { down: true })
  assert.equal(b.x, run.cameraX)
  assert.equal(b.targetX, null)
  until(run, () => b.phase === 'lock', { down: true })
  assert.equal(b.x + b.w, run.width)
  const mark = run.player.x + run.player.w / 2
  assert.equal(b.targetX, mark)
  const stationary = structuredClone(run)
  step(run, { right: true, dash: true }, dt)
  until(run, () => b.phase === 'impact')
  assert.equal(b.targetX, mark)
  assert.equal(b.x + b.w / 2, mark)
  assert.equal(b.y + b.h, b.floor)
  until(run, () => b.phase === 'recover')
  assert.equal(run.player.hp, 3)
  until(stationary, () => stationary.boss.phase === 'recover', { down: true })
  assert.equal(stationary.player.hp, 2)
})

test('rage fires three accelerating waves, then a laser that requires a second jump', () => {
  const run = enterRage()
  const b = run.boss
  const speeds = []
  until(run, () => b.attack === 'laser' && b.phase === 'warning', () => {
    for (const shot of run.shots) {
      if (shot.type === 'wave' && !speeds.includes(-shot.vx)) speeds.push(-shot.vx)
    }
    const action = dodge(run)
    return action ? { [action]: true } : {}
  })
  assert.deepEqual(speeds, [200, 260, 310])
  assert.equal(run.player.hp, 3)
  for (const jumps of [[], [24], [15, 23], [12, 30]]) {
    const attempt = structuredClone(run)
    let frame = 0
    until(attempt, () => attempt.boss.phase === 'recover', () => ({
      down: !jumps.length, jump: jumps.includes(frame++),
    }))
    assert.equal(attempt.player.hp, jumps.length === 2 ? 3 : 2)
  }
})

test('a skill can trigger rage and a review can interrupt a pending slam', () => {
  const run = createRun('pm')
  until(run, () => run.boss, forward)
  const b = run.boss
  b.hp = b.maxHp / 2 + 7
  cast(run)
  assert.equal(b.phase, 'rage')
  run.skillCooldown = 0
  until(run, () => b.phase === 'lock', { down: true })
  cast(run, 'reject')
  assert.equal(b.targetX, null)
  assert.ok(b.enraged)
  advance(run, 80)
  assert.equal(b.phase, 'idle')
  assert.equal(run.player.hp, 3)
})

test('Agents keep their locks as Deadline turns around at the edge of the arena', () => {
  const run = createRun('ai')
  until(run, () => run.boss, forward)
  advance(run, 15, { down: true })
  cast(run)
  until(run, () => !run.agent, { down: true })
  assert.equal(run.boss.maxHp - run.boss.hp, 12)
})

test('damage has a grace period and a loss on the route retries from the beginning', () => {
  const run = createRun('pm')
  until(run, () => run.player.hp === 2, { right: true })
  assert.ok(run.player.invulnerable > 1)
  advance(run, 20, { right: true })
  assert.equal(run.player.hp, 2)
  until(run, () => run.status === 'lost', { right: true })
  assert.equal(run.player.hp, 0)
  assert.ok(run.score > 0 && !run.boss)
  assert.deepEqual(retryRun(run), createRun('pm'))
})

test('unanswered boss attacks cause a loss, retries restore the entrance score and health', () => {
  let run = createRun('dev')
  until(run, () => run.boss, forward)
  const entrance = structuredClone(run.checkpoint)
  for (let attempt = 0; attempt < 2; attempt++) {
    cast(run)
    advance(run, 80, { attack: true })
    assert.ok(run.boss.hp < run.boss.maxHp)
    until(run, () => run.status === 'lost')
    const loss = structuredClone(run)
    advance(run, 30, forward)
    assert.deepEqual(run, loss)
    run = retryRun(run)
    assert.equal(run.stage, 'deadline')
    assert.equal(run.score, entrance.score)
    assert.equal(run.ideas, entrance.ideas)
    assert.equal(run.kills, entrance.kills)
    assert.equal(run.boss.hp, run.boss.maxHp)
    assert.equal(run.player.hp, run.player.maxHp)
    assert.equal(run.shots.length, 0)
    assert.equal(run.skillCooldown, 0)
  }
})
