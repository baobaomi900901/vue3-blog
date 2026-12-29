import test from 'node:test'
import assert from 'node:assert/strict'
import { createQuest, keys } from '../src/studio/quest/controller.mjs'
import { hitUI } from '../src/studio/quest/ui.js'

const tick = 1 / 60
function cabinet() {
  const events = []
  const game = createQuest({
    change: state => events.push(state.mode),
    portfolio: () => events.push('work'),
    controls() {},
  })
  game.focus(true)
  const tap = action => {
    game.input(1, [action])
    game.input(1, [])
  }
  return Object.assign(game, { events, tap })
}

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
    game.tap(keys.KeyL)
    for (let i = 0; i < 90; i++) game.advance(tick)
    assert.equal(run.cast.waiting, true)
    assert.equal(hitUI(game.state, 350, 20), 'pause')
    const waiting = structuredClone(run)
    game.blur()
    game.advance(0.1)
    assert.equal(hitUI(game.state, 127, 164), null)
    game.tap('pause')
    game.tap('up')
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
  game.tap('jump')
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
  assert.equal(game.state.mode, 'won')
  game.advance(1)
  assert.deepEqual(writes, [String(run.score)])
  assert.deepEqual(game.events, ['select', 'playing', 'won'])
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
