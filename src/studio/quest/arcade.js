import { Vector3 } from 'three'
import { createJoystick } from '../joystick'
import { createQuest, keys } from './controller.mjs'
import { drawWorld } from './art'
import { drawUI, hitUI } from './ui'

export function createArcade({ crt, lever, buttons }, { reduced, select, requestFrame, showDeck, showQuest }) {
  const joystick = createJoystick(lever)
  const map = crt.material.map
  const ctx = map.image.getContext('2d')
  let dirty = true
  let clock = 0
  const quest = createQuest({
    portfolio: () => select('work'),
    exit: () => select('reset'),
    change({ mode, role, choice, run, cinematic }) {
      dirty = true
      clock = 0
      const review = mode === 'playing' && run?.cast?.waiting ? run.cast.brief : null
      showQuest({ mode, role, choice, score: run?.score, review, cinematic })
    },
    controls(held) {
      joystick.input(held)
      for (const key of buttons) {
        const down = held.has(key.action)
        if (down && !key.down) key.flash = 0.11
        key.down = down
      }
    },
  })

  // Position accessible touch targets over the physical controls, only at rest.
  function align(camera, width, height) {
    function project(parent, y) {
      const p = parent.localToWorld(new Vector3(0, y, 0)).project(camera)
      return { x: (1 + p.x) * width / 2, y: (1 - p.y) * height / 2 }
    }
    const stick = project(lever.parent, 0.23)
    const caps = Object.fromEntries(buttons.map(({ action, button }) => [action, project(button, 0.09)]))
    showDeck({ stick, caps, pitch: caps.attack.x - caps.pause.x })
  }

  function paint() {
    const { state } = quest
    ctx.save()
    if (state.mode === 'explosion') drawWorld(ctx, state.run, reduced, state.progress)
    else if (state.run && !state.cinematic && state.mode !== 'won') drawWorld(ctx, state.run, reduced)
    drawUI(ctx, state, clock, reduced)
    ctx.restore()
    map.needsUpdate = true
    dirty = false
  }
  paint()

  function update(dt) {
    const { mode } = quest.state
    if (mode === 'attract') return
    if (joystick.moving) joystick.update(dt, reduced)
    for (const key of buttons) {
      const target = key.down || key.flash > 0 ? 1 : 0
      key.flash = Math.max(0, key.flash - dt)
      const speed = reduced ? 1 : Math.min(1, dt * 34)
      key.depth += Math.sign(target - key.depth) * Math.min(speed, Math.abs(target - key.depth))
      key.cap.position.y = -0.026 * key.depth
      key.material.emissiveIntensity = 0.46 + 1.85 * key.depth
    }
    if (!reduced) clock += dt
    quest.advance(dt)
    if (dirty || quest.running || (!reduced && (mode === 'select' || mode === 'won'))) paint()
  }

  function input(source, actions) {
    quest.input(source, actions)
    requestFrame()
  }
  return {
    align, update, input,
    get moving() {
      if (quest.state.mode === 'attract') return false
      return quest.running || joystick.moving ||
        buttons.some(key => key.flash > 0 || key.depth !== Number(key.down))
    },
    focus(active) {
      showDeck(null)
      quest.focus(active)
      joystick.reset()
      for (const key of buttons) {
        key.depth = key.flash = key.cap.position.y = 0
        key.material.emissiveIntensity = 0.46
      }
      paint()
    },
    blur() {
      quest.blur()
      joystick.reset()
    },
    key(event) {
      const action = keys[event.code]
      if (!action) return
      const down = event.type === 'keydown'
      if (down && (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
        (event.code === 'Enter' && event.target.closest?.('button, a')))) return
      event.preventDefault()
      if (!event.repeat) input(event.code, down ? [action] : [])
    },
    tap(ray) {
      const [hit] = ray.intersectObject(crt, false)
      if (!hit) return
      const action = hitUI(quest.state, hit.uv.x * map.image.width, (1 - hit.uv.y) * map.image.height)
      if (action) {
        quest.command(action)
        requestFrame()
      }
    },
  }
}
