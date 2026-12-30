import test from 'node:test'
import assert from 'node:assert/strict'
import { createQuest, keys } from '../src/studio/quest/controller.mjs'
import { hitUI } from '../src/studio/quest/ui.js'
import { launchHeight } from '../src/studio/quest/rocketFx.js'

const tick = 1 / 60
function cabinet() {
  const events = []
  const game = createQuest({
    change: state => events.push(state.mode),
    portfolio: () => events.push('work'),
    exit: () => events.push('panorama'),
    controls() {},
  })
  game.focus(true)
  const tap = action => {
    game.input(1, [action])
    game.input(1, [])
  }
  return Object.assign(game, { events, tap })
}

test('J confirms and fires, K uses the skill, L jumps, Escape pauses or backs out', () => {
  const game = cabinet()
  assert.equal(keys.KeyI, undefined)
  game.tap(keys.KeyJ)
  const { run } = game.state
  game.tap(keys.KeyJ)
  game.tap(keys.KeyL)
  game.advance(tick)
  assert.ok(run.shots.length && run.player.vy < 0)
  game.tap(keys.KeyK)
  game.advance(tick)
  assert.ok(run.cast)
  game.tap(keys.Escape)
  assert.equal(game.state.mode, 'paused')
  game.tap(keys.Escape)
  assert.equal(game.state.mode, 'playing')
  assert.equal(game.state.run, run)
  game.tap(keys.Escape)
  game.tap('down')
  game.tap(keys.KeyJ)
  assert.equal(game.state.mode, 'select')
  game.tap(keys.Escape)
  assert.equal(game.events.at(-1), 'panorama')
})

test('WASD mirrors the arrows in menus and supports mixed keyboard inputs', () => {
  const game = cabinet()
  game.tap(keys.KeyA)
  assert.equal(game.state.role, 'ai')
  game.tap(keys.KeyD)
  assert.equal(game.state.role, 'designer')
  game.tap('attack')
  game.input('KeyD', [keys.KeyD])
  game.input('ArrowRight', [keys.ArrowRight])
  game.input('KeyD', [])
  game.tap(keys.KeyW)
  game.advance(tick)
  const p = game.state.run.player
  assert.equal(p.vx, 112)
  assert.ok(p.vy < 0 && p.airJump)
  game.tap(keys.KeyW)
  game.advance(tick)
  assert.ok(p.vy < 0 && !p.airJump)
  game.tap('pause')
  game.tap(keys.KeyS)
  assert.equal(game.state.choice, 1)
  game.tap(keys.KeyW)
  assert.equal(game.state.choice, 0)
})

test('two fresh taps dash left or right, including joystick taps, and stop after the burst', () => {
  for (const [source, action, direction] of [
    ['ArrowLeft', keys.ArrowLeft, -1], [10, 'right', 1],
    ['KeyA', keys.KeyA, -1], ['KeyD', keys.KeyD, 1],
  ]) {
    const game = cabinet()
    game.command('start')
    const p = game.state.run.player
    p.x = 300
    game.input(source, [action])
    game.advance(tick)
    game.input(source, [action])
    game.advance(tick)
    assert.equal(p.dash, 0)
    game.input(source, [])
    game.advance(0.1)
    const x = p.x
    game.input(source, [action])
    game.input(source, [])
    game.advance(tick)
    assert.ok(p.dash && p.vx * direction > 112)
    for (let i = 0; i < 15; i++) game.advance(tick)
    assert.equal(p.vx, 0)
    assert.equal((p.x - x) * direction, 70)
  }
})

test('slow taps, a reversal and a pause break the dash sequence', () => {
  const game = cabinet()
  game.command('start')
  const p = game.state.run.player
  game.tap('right')
  for (let i = 0; i < 20; i++) game.advance(tick)
  game.tap('right')
  game.advance(tick)
  assert.equal(p.dash, 0)
  game.tap('left')
  game.advance(tick)
  assert.equal(p.dash, 0)
  game.tap('pause')
  game.tap('pause')
  game.tap('left')
  game.advance(tick)
  assert.equal(p.dash, 0)
})

test('holding jump cannot spend the second jump until L is released and pressed again', () => {
  const game = cabinet()
  game.command('start')
  const p = game.state.run.player
  game.input('KeyL', [keys.KeyL])
  for (let i = 0; i < 30; i++) game.advance(tick)
  assert.ok(p.airJump && p.vy > 0)
  game.input('KeyL', [])
  game.input('KeyL', [keys.KeyL])
  game.advance(tick)
  assert.ok(!p.airJump && p.vy < 0)
})

test('holding down and tapping L or the blue cap drops through a ledge exactly once', () => {
  for (const [downSource, down, jumpSource, jump] of [
    ['ArrowDown', keys.ArrowDown, 'KeyL', keys.KeyL],
    ['KeyS', keys.KeyS, 'KeyL', keys.KeyL],
    [10, 'down', 11, 'jump'],
  ]) {
    const game = cabinet()
    game.tap('attack')
    const { player, platforms } = game.state.run
    const ledge = platforms.find(p => p.type === 'ledge')
    player.x = ledge.x + 6
    player.y = ledge.y - player.h
    game.input(downSource, [down])
    game.advance(tick)
    assert.ok(player.crouching)
    game.input(jumpSource, [jump])
    game.advance(tick)
    assert.ok(player.vy > 0 && !player.grounded)
    for (let i = 0; i < 60; i++) game.advance(tick)
    assert.ok(player.grounded && player.crouching)
    assert.equal(player.y + player.h, platforms.find(p => p.type === 'ground').y)
  }
})

test('select via keys or taps, combine independent pointers, retain short taps', () => {
  const game = cabinet()
  game.tap(keys.ArrowLeft)
  assert.equal(game.state.role, 'ai')
  game.command('role:pm')
  game.tap(keys.KeyJ)
  const { run } = game.state
  assert.equal(run.role, 'pm')
  game.input(10, ['right'])
  game.input(11, ['attack'])
  game.advance(tick)
  assert.ok(run.player.vx > 0 && run.shots.length)
  game.input('ArrowRight', ['right'])
  game.input(10, [])
  game.tap('jump')
  game.advance(tick)
  assert.ok(run.player.vx > 0 && run.player.vy < 0)
  game.input('ArrowRight', [])
  game.advance(tick)
  assert.equal(run.player.vx, 0)
})

test('pause and blur freeze the simulation, release input and reset the clock', () => {
  const game = cabinet()
  game.command('start')
  const { run } = game.state
  game.input(9, ['right', 'attack'])
  game.advance(0.05)
  game.tap('pause')
  const before = structuredClone(run)
  game.advance(12)
  assert.deepEqual(run, before)
  game.command('choice:0')
  game.advance(tick)
  assert.equal(run.player.vx, 0)
  assert.equal(run.time, 4 * tick)
  game.blur()
  assert.equal(game.state.mode, 'paused')
  game.tap('down')
  game.tap('attack')
  assert.equal(game.state.mode, 'select')
  game.command('start')
  game.focus(false)
  game.advance(tick)
  assert.equal(game.state.run, null)
  assert.equal(game.state.mode, 'attract')
})

test('reviews require a fresh choice and survive blur and pause', () => {
  for (const [action, result] of [[keys.KeyJ, 'accept'], [keys.KeyK, 'reject']]) {
    const game = cabinet()
    game.command('role:pm')
    game.command('start')
    const { run } = game.state
    game.input('KeyJ', ['attack'])
    game.input('KeyK', [keys.KeyK])
    for (let i = 0; i < 90; i++) game.advance(tick)
    assert.equal(run.cast.waiting, true)
    game.input('KeyK', [])
    assert.equal(hitUI(game.state, 350, 20), 'pause')
    const waiting = structuredClone(run)
    game.blur()
    game.advance(0.1)
    assert.equal(hitUI(game.state, 127, 164), null)
    game.tap(keys.Escape)
    game.tap('up')
    game.tap(keys.KeyL)
    game.input('Enter', [keys.Enter])
    game.input('Enter', [])
    game.advance(0.1)
    assert.deepEqual(run, waiting)
    game.tap(action)
    game.advance(tick)
    assert.equal(run.cast.decision, result)
    game.tap('pause')
    const resolving = structuredClone(run)
    game.advance(1)
    assert.deepEqual(run, resolving)
    game.command('choice:0')
    for (let i = 0; i < 40; i++) game.advance(tick)
    assert.equal(run.cast, null)
    assert.ok(run.player.grounded && run.shots.length === 0)
  }
})

test('a held direction resumes after a fresh review tap, with no automatic decision', () => {
  const game = cabinet()
  game.command('role:pm')
  game.command('start')
  const { run } = game.state
  game.input('KeyJ', ['attack'])
  game.input('ArrowRight', ['right'])
  game.tap('skill')
  for (let i = 0; i < 60; i++) game.advance(tick)
  game.input('KeyJ', ['attack'])
  assert.equal(game.running, false)
  game.tap('skill')
  game.tap('attack')
  assert.equal(game.running, true)
  game.advance(tick)
  assert.equal(run.cast.decision, 'reject')
  for (let i = 0; i < 40; i++) game.advance(tick)
  assert.ok(run.player.vx > 0 && run.player.grounded && run.shots.length)
})

test('CRT choices map only while waiting and cannot compete with a held fire key', () => {
  for (const [x, expected] of [[127, 'accept'], [257, 'reject']]) {
    const game = cabinet()
    game.command('role:pm')
    game.command('start')
    game.input('KeyJ', ['attack'])
    game.tap('skill')
    game.advance(tick)
    assert.equal(hitUI(game.state, x, 164), null)
    for (let i = 0; i < 60; i++) game.advance(tick)
    assert.equal(hitUI(game.state, 192, 164), null)
    const choice = hitUI(game.state, x, 164)
    assert.equal(choice, expected)
    game.command(choice)
    game.advance(tick)
    assert.equal(game.state.run.cast.decision, expected)
    assert.equal(hitUI(game.state, x, 164), null)
  }
})

function mockStorage(t, value) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
}

test('AI picker stops the world, cancels for free and accepts arrows, J or a direct tap', () => {
  for (const direct of [true, false]) {
    const game = cabinet()
    game.command('role:ai')
    game.command('start')
    const { run } = game.state
    game.tap('skill')
    assert.equal(game.state.mode, 'helper')
    game.advance(0.1)
    assert.equal(run.time, 0)
    game.tap('pause')
    assert.equal(game.state.mode, 'playing')
    game.advance(tick)
    assert.equal(run.skillCooldown, 0)
    assert.equal(run.score, 0)
    assert.equal(run.cast, null)
    game.tap('skill')
    assert.equal(hitUI(game.state, 110, 166), 'choice:0')
    if (direct) game.command(hitUI(game.state, 275, 166))
    else {
      game.tap('right')
      game.tap('attack')
    }
    game.advance(tick)
    assert.equal(game.state.mode, 'playing')
    assert.equal(run.helper, 'crawler')
    assert.equal(run.agents.length, 3)
    for (let i = 0; i < 100; i++) game.advance(tick)
    game.tap('skill')
    assert.equal(game.state.mode, 'playing')
    assert.equal(run.shots.length, 0)
  }
})

test('negative AI results keep the high score and reset on a fresh run', t => {
  const writes = []
  mockStorage(t, { getItem: () => '900', setItem: (_, score) => writes.push(score) })
  const game = cabinet()
  game.command('role:ai')
  game.command('start')
  game.tap('skill')
  game.tap('attack')
  game.advance(tick)
  assert.equal(game.state.run.helper, 'agent')
  game.input(2, ['right'])
  for (let i = 0; i < 900 && game.running; i++) game.advance(0.1)
  assert.equal(game.state.mode, 'lost')
  assert.ok(game.state.run.score < 0)
  assert.equal(game.state.best, 900)
  assert.deepEqual(writes, [])
  game.tap('attack')
  assert.equal(game.state.run.score, 0)
})

test('blocked storage retains the session record and does not interrupt retry', t => {
  const denied = () => { throw new Error('Blocked') }
  mockStorage(t, { getItem: denied, setItem: denied })
  const game = cabinet()
  game.command('start')
  game.input(2, ['right'])
  for (let i = 0; i < 900 && game.state.mode === 'playing'; i++) game.advance(0.1)
  assert.equal(game.state.mode, 'lost')
  const { score } = game.state.run
  assert.ok(score > 0)
  game.tap('attack')
  assert.equal(game.state.mode, 'playing')
  assert.equal(game.state.best, score)
})

test('the rocket stays on the pad during ignition then climbs faster in each equal interval', () => {
  assert.equal(launchHeight(0.19), 0)
  assert.ok(launchHeight(0.35) < 5)
  let last = 0
  for (let i = 1; i <= 8; i++) {
    const t = 0.19 + i * 0.095
    const distance = launchHeight(t) - launchHeight(t - 0.095)
    assert.ok(distance > last)
    last = distance
  }
  assert.ok(launchHeight(0.95) >= 360)
})

test('hold fire through a full victory, save once and require a new confirmation for work', t => {
  const writes = []
  mockStorage(t, {
    getItem: () => writes.at(-1),
    setItem: (_, score) => writes.push(score),
  })
  const game = cabinet()
  game.command('start')
  const { run } = game.state
  game.input('KeyJ', ['attack'])
  game.input(2, ['right'])
  for (let i = 0; i < 90 * 60 && game.state.mode === 'playing'; i++) {
    const b = run.boss
    if (b) {
      const dodge = b.attack === 'dash' && ['warning', 'dash'].includes(b.phase)
      game.input(2, dodge ? ['down'] : [])
      if (run.shots.some(s => s.type === 'wave' && s.x > run.player.x && s.x < run.player.x + 150)) game.tap('jump')
    }
    game.advance(tick)
  }
  const time = run.time
  for (const [mode, frames] of [['explosion', 102], ['blackout', 27], ['launch', 276]]) {
    assert.equal(game.state.mode, mode)
    assert.equal(game.running, true)
    for (let i = 1; i < frames; i++) game.advance(tick)
    assert.ok(game.state.progress > 0 && game.state.progress < 1)
    assert.equal(hitUI(game.state, 192, 201), null)
    for (const action of ['attack', 'choice:0', 'down', 'pause']) game.tap(action)
    assert.equal(game.state.mode, mode)
    assert.equal(game.state.choice, 0)
    game.advance(tick)
  }
  assert.equal(game.state.mode, 'won')
  assert.equal(run.time, time)
  assert.deepEqual([201, 252, 303].map(y => hitUI(game.state, 192, y)), ['choice:0', 'choice:1', 'choice:2'])
  game.advance(1)
  assert.deepEqual(writes, [String(run.score)])
  assert.deepEqual(game.events, ['select', 'playing', 'explosion', 'blackout', 'launch', 'won'])
  game.input('KeyJ', [])
  game.tap('attack')
  assert.equal(game.events.at(-1), 'work')
  const next = cabinet()
  assert.equal(next.state.best, run.score)
  next.command('start')
  next.input(2, ['right'])
  for (let i = 0; i < 900; i++) next.advance(0.1)
  assert.equal(next.state.mode, 'lost')
  assert.equal(writes.length, 1)
  next.tap('attack')
  assert.equal(next.state.run.score, 0)
  assert.equal(next.state.best, run.score)
})

test('cancel on a result screen returns to role selection', () => {
  const game = cabinet()
  game.command('start')
  game.input(2, ['right'])
  for (let i = 0; i < 900 && game.state.mode === 'playing'; i++) game.advance(0.1)
  assert.equal(game.state.mode, 'lost')
  game.tap(keys.Escape)
  assert.equal(game.state.mode, 'select')
  assert.equal(game.state.run, null)
})
