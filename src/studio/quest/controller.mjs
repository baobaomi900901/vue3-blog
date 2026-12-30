import { createRun, retryRun, step } from './simulation.mjs'
import { roles } from './skills.mjs'

const roleIds = roles.map(role => role.id)
const menus = {
  helper: ['agent', 'crawler'],
  paused: ['resume', 'select'],
  lost: ['retry', 'select'],
  won: ['portfolio', 'start', 'select'],
}
const recordKey = 'studio.moby-quest.best'
const tick = 1 / 60
const finale = {
  explosion: { seconds: 1.7, next: 'blackout', label: 'Deadline 已击败' },
  blackout: { seconds: 0.45, next: 'launch', label: '挑战成功' },
  launch: { seconds: 4.6, next: 'won', label: '挑战成功，火箭发射中' },
}

export const keyNames = { attack: 'J', skill: 'K', jump: 'L', pause: 'Esc' }

export const keys = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'up',
  KeyA: 'left', KeyD: 'right', KeyS: 'down', KeyW: 'up',
  KeyJ: 'attack', KeyK: 'skill', KeyL: 'jump', Escape: 'pause', Enter: 'attack',
}

function readBest() {
  try {
    const value = Number(localStorage.getItem(recordKey))
    return Number.isSafeInteger(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

export function createQuest({ portfolio, exit, change, controls }) {
  const state = { mode: 'attract', role: roleIds[0], choice: 0, run: null, best: readBest() }
  // Each keyboard key and each captured pointer owns its own held directions/buttons.
  const sources = new Map()
  let held = new Set()
  const pressed = new Set()
  let elapsed = 0
  let lastTap = null

  function release() {
    sources.clear()
    held.clear()
    pressed.clear()
    lastTap = null
    controls(held)
  }

  function enter(mode, run = state.run) {
    release()
    state.mode = mode
    state.cinematic = finale[mode]?.label
    state.progress = 0
    state.run = run
    state.choice = 0
    elapsed = 0
    change(state)
  }

  function command(action) {
    const { mode, role, choice, run } = state
    if (mode === 'attract' || state.cinematic) return
    if (action === 'pause') {
      if (mode === 'playing') enter('paused')
      else if (mode === 'paused' || mode === 'helper') enter('playing')
      else if (mode === 'select') exit()
      else enter('select', null)
      return
    }
    const delta = action === 'left' || action === 'up' ? -1 : action === 'right' || action === 'down' ? 1 : 0
    if (mode === 'select') {
      const next = action.startsWith('role:') ? action.slice(5) :
        roleIds[(roleIds.indexOf(role) + delta + roleIds.length) % roleIds.length]
      if (action === 'attack' || action === 'start') enter('playing', createRun(role))
      else if (roleIds.includes(next) && next !== role) {
        state.role = next
        change(state)
      }
      return
    }
    if (mode === 'playing') {
      if (role === 'ai' && action === 'skill') {
        if (!run.cast && !run.skillCooldown && !pressed.has('skill')) enter('helper')
        return
      }
      if (action === 'skill' || run.cast) lastTap = null
      else if (action === 'left' || action === 'right') {
        if (lastTap?.action === action && run.time - lastTap.time <= 0.26) {
          pressed.add('dash')
          lastTap = null
        } else lastTap = { action, time: run.time }
      }
      if (run.cast?.waiting) {
        if (pressed.size) return
        if (action === 'attack' || action === 'accept') pressed.add('accept')
        if (action === 'skill' || action === 'reject') pressed.add('reject')
      } else pressed.add(action === 'up' ? 'jump' : action)
      return
    }
    const menu = menus[mode]
    if (delta) {
      state.choice = (choice + delta + menu.length) % menu.length
      change(state)
      return
    }
    let item
    if (action === 'attack') item = menu[choice]
    if (action.startsWith('choice:')) item = menu[Number(action.slice(7))]
    if (mode === 'helper' && item) {
      enter('playing')
      pressed.add('skill')
      pressed.add(item)
    }
    if (item === 'portfolio') portfolio()
    if (item === 'select') enter('select', null)
    if (item === 'start') enter('playing', createRun(role))
    if (item === 'retry') enter('playing', retryRun(run))
    if (item === 'resume') enter('playing')
  }

  function input(source, actions) {
    if (state.mode === 'playing' && state.run.cast?.waiting && source === 'Enter' && actions.length) return
    const previousSource = sources.get(source)
    if (actions.length) sources.set(source, actions)
    else if (!sources.delete(source)) return
    const previous = held
    held = new Set([...sources.values()].flat())
    controls(held)
    for (const action of actions) {
      // A new tap on the cabinet can decide while J is held on the keyboard.
      const wasDown = state.run?.cast?.waiting ? previousSource?.includes(action) : previous.has(action)
      if (!wasDown) command(action)
    }
  }

  function running() {
    return !!state.cinematic || (state.mode === 'playing' && (!state.run.cast?.waiting || pressed.size > 0))
  }

  function advance(dt) {
    if (!running()) return
    elapsed += Math.min(dt, 0.1)
    const scene = finale[state.mode]
    if (scene) {
      state.progress = Math.min(1, elapsed / scene.seconds)
      if (state.progress >= 1 - 1e-9) enter(scene.next)
      return
    }
    const run = state.run
    while (elapsed >= tick) {
      elapsed -= tick
      const waiting = !!run.cast?.waiting
      // Keep taps shorter than a render frame, but never auto-repeat jumps or skills.
      step(run, {
        left: held.has('left') || pressed.has('left'),
        right: held.has('right') || pressed.has('right'),
        down: held.has('down') || pressed.has('down'),
        dash: pressed.has('dash'),
        attack: held.has('attack') || pressed.has('attack'),
        jump: pressed.has('jump'),
        skill: pressed.has('skill'),
        helper: pressed.has('crawler') ? 'crawler' : 'agent',
        decision: pressed.has('accept') ? 'accept' : pressed.has('reject') ? 'reject' : null,
      }, tick)
      pressed.clear()
      if (waiting !== !!run.cast?.waiting) change(state)
      if (run.status === 'playing') continue
      state.best = Math.max(state.best, readBest())
      if (run.score > state.best) {
        state.best = run.score
        try {
          localStorage.setItem(recordKey, String(state.best))
        } catch {
          // Private browsing may prevent persistence. Keep this session's record.
        }
      }
      enter(run.status === 'won' ? 'explosion' : run.status)
      break
    }
  }

  return {
    state, advance, input, command,
    get running() { return running() },
    focus(active) { enter(active ? 'select' : 'attract', null) },
    blur() {
      if (state.mode === 'playing') enter('paused')
      else release()
    },
  }
}
