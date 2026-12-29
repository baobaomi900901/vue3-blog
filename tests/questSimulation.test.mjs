import assert from 'node:assert/strict'
import test from 'node:test'
import { createRun, retryRun, step } from '../src/studio/quest/simulation.mjs'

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
  if (boss?.attack === 'dash' && ['warning', 'dash'].includes(boss.phase)) return 'down'
  if (player.grounded && shots.some(s =>
    s.type === 'wave' && s.x > player.x && s.x < player.x + 150)) return 'jump'
}

for (const role of ['designer', 'dev', 'pm', 'ai']) {
  test(`${role} can ship with held fire, skills and the two advertised dodges`, () => {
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
        right: !boss, attack: true, down: action === 'down', jump: action === 'jump',
        skill: !run.skillCooldown && player.x > 1300 && !boss,
        decision: run.cast?.waiting ? 'reject' : null,
      }
    })
    assert.deepEqual([...stages], ['idea', 'prototype', 'debug', 'deadline'])
    assert.deepEqual([...warnings], ['dash', 'wave'])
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
    const nearby = run.enemies.some(e => e.x > x && e.x < x + 140)
    const button = dodge(run) || (run.boss || nearby ? 'attack' : 'right')
    return { [button]: true }
  })
  assert.equal(run.status, 'won')
  assert.ok(run.time <= 90)
  assert.equal(run.kills, 21)
  assert.equal(run.score, run.ideas * 50 + 10 * 100 + 7 * 150 + 3 * 200 + 1000)
})

test('players can bypass every enemy, then react to waves even at close range', () => {
  const run = createRun('designer')
  const p = run.player
  until(run, () => run.boss, () => ({
    right: true,
    jump: p.grounded && run.enemies.some(e => e.x > p.x && e.x - p.x < 66),
  }))
  assert.equal(run.kills, 0)
  assert.equal(run.score, run.ideas * 50)
  let waveFrames = 0
  until(run, () => run.status !== 'playing', () => {
    // Keep running toward the boss and allow 300 ms to respond after seeing a wave.
    const wave = run.shots.some(s => s.type === 'wave' && s.x > p.x)
    waveFrames = wave ? waveFrames + 1 : 0
    return { ...forward, down: dodge(run) === 'down', jump: waveFrames === 19 }
  })
  assert.equal(run.status, 'won')
  assert.equal(run.kills, 1)
  assert.equal(p.hp, p.maxHp)
})

test('jump inputs just before landing or just after walking off a ledge both work', () => {
  const run = createRun('ai')
  const p = run.player
  step(run, { jump: true }, dt)
  until(run, () => p.vy > 0 && p.y > 250)
  step(run, { jump: true }, dt)
  assert.ok(p.vy > 0)
  until(run, () => p.vy < 0)
  until(run, () => p.grounded)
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
    }
    assert.deepEqual(seen.sort(), variants)
    assert.equal(run.score, 0)
  }
})

test('the other roles also play out their skills without scoring on an empty screen', () => {
  for (const role of ['dev', 'pm', 'ai']) {
    const run = createRun(role)
    const enemies = structuredClone(run.enemies)
    cast(run, 'reject')
    until(run, () => !run.agent)
    assert.deepEqual(run.enemies, enemies)
    assert.equal(run.score, 0)
    assert.equal(run.kills, 0)
  }
})

test('design requests hit the nearest target, its neighbors or the entire screen', () => {
  for (const [variant, survivors] of [
    ['focus', [264, 265]], ['logo', [265]], ['breath', []], ['rainbow', []], ['v1', []],
  ]) {
    const run = bugGroup('designer')
    run.requests = [variant]
    cast(run)
    assert.deepEqual(run.enemies.map(e => e.x), survivors, variant)
    assert.equal(run.score, (3 - survivors.length) * 100)
    assert.equal(run.feedback.text, 'UI +1')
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

test('PM waits indefinitely for a new decision and applies it to only the closest one or two Bugs', () => {
  for (const [decision, survivors, feedback] of [
    ['accept', [264, 265], 'PRD +1'], ['reject', [265], 'REJECTED'],
  ]) {
    const run = bugGroup('pm')
    step(run, { skill: true, decision: 'accept' }, dt)
    advance(run, 56, forward)
    assert.equal(run.cast.waiting, false)
    step(run, forward, dt)
    assert.equal(run.cast.waiting, true)
    const waiting = structuredClone(run)
    advance(run, 60 * 30, forward)
    assert.deepEqual(run, waiting)
    step(run, { decision }, dt)
    assert.equal(run.kills, 0)
    until(run, () => !run.cast)
    assert.deepEqual(run.enemies.map(e => e.x), survivors)
    assert.equal(run.feedback.text, feedback)
    assert.equal(run.score, (3 - survivors.length) * 100)
  }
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
  step(run, {}, dt)
  assert.equal(run.agent, 0)
  assert.deepEqual(run.agents, [])
  assert.equal(run.feedback.text, 'TOKEN -1024')
  assert.ok(Math.abs(run.skillCooldown - 2) < 1e-9)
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
    if (skill === 'pm') assert.equal(boss.phase, 'idle')
    if (skill === 'luxury') assert.equal(run.freeze, 3)
    if (['dev', 'pm', 'rainbow'].includes(skill)) assert.equal(run.shots.length, 0)
  }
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
