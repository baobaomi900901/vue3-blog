import { createRun, retryRun, step } from './simulation.mjs'
import { roles } from './skills.mjs'

const roleIds = roles.map(role => role.id)
const menus = {
  paused: ['resume', 'select'],
  lost: ['retry', 'select'],
  won: ['portfolio', 'start', 'select'],
}
const recordKey = 'studio.moby-quest.best'
const tick = 1 / 60

export const keys = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'down', ArrowUp: 'up',
  KeyJ: 'attack', KeyK: 'jump', KeyL: 'skill', KeyI: 'pause', Enter: 'attack',
}

function readBest() {
  try {
    const value = Number(localStorage.getItem(recordKey))
    return Number.isSafeInteger(value) && value > 0 ? value : 0
  } catch {
    return 0
  }
}

export function createQuest({ portfolio, change, controls }) {
  const state = { mode: 'attract', role: roleIds[0], choice: 0, run: null, best: readBest() }
  // Each keyboard key and each captured pointer owns its own held directions/buttons.
  const sources = new Map()
  let held = new Set()
  const pressed = new Set()
  let elapsed = 0

  function release() {
    sources.clear()
    held.clear()
    pressed.clear()
    controls(held)
  }

  function enter(mode, run = state.run) {
    release()
    state.mode = mode
    state.run = run
    state.choice = 0
    elapsed = 0
    change(state)
  }

  function command(action) {
    const { mode, role, choice, run } = state
    if (mode === 'attract') return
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
      if (action === 'pause') enter('paused')
      else if (run.cast?.waiting) {
        if (pressed.size) return
        if (action === 'attack' || action === 'accept') pressed.add('accept')
        if (action === 'jump' || action === 'reject') pressed.add('reject')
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
    if (mode === 'paused' && action === 'pause') item = 'resume'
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
    return state.mode === 'playing' && (!state.run.cast?.waiting || pressed.size > 0)
  }

  function advance(dt) {
    if (!running()) return
    elapsed += Math.min(dt, 0.1)
    const run = state.run
    while (elapsed >= tick) {
      elapsed -= tick
      const waiting = !!run.cast?.waiting
      // Keep taps shorter than a render frame, but never auto-repeat jumps or skills.
      step(run, {
        left: held.has('left') || pressed.has('left'),
        right: held.has('right') || pressed.has('right'),
        down: held.has('down') || pressed.has('down'),
        attack: held.has('attack') || pressed.has('attack'),
        jump: pressed.has('jump'),
        skill: pressed.has('skill'),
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
      enter(run.status)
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
