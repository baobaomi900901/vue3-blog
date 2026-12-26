import { Quaternion, Vector3 } from 'three'

const arrows = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])

export function createJoystick(lever) {
  const held = new Set()
  const axis = new Vector3()
  const target = new Quaternion()
  let tapTime = 0
  let moving = false

  function input(event) {
    if (!arrows.has(event.key)) return false
    const down = event.type === 'keydown'
    if (down && (event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented)) return false
    event.preventDefault()
    if (down) {
      if (event.repeat || held.has(event.key)) return false
      held.add(event.key)
    } else if (!held.delete(event.key)) return false

    // In the deck's local frame +Y is upright and -Z points toward the screen.
    const x = Number(held.has('ArrowRight')) - Number(held.has('ArrowLeft'))
    const z = Number(held.has('ArrowDown')) - Number(held.has('ArrowUp'))
    if (x || z) {
      target.setFromAxisAngle(axis.set(z, 0, -x).normalize(), Math.PI / 6)
      // Make a short tap visible even if keyup arrives before the next render.
      tapTime = down ? 0.085 : 0
    } else if (held.size || tapTime <= 0) {
      target.identity()
      tapTime = 0
    }
    moving = true
    return true
  }

  function update(dt, reduced) {
    if (reduced) {
      tapTime = 0
      if (!held.size) target.identity()
      lever.quaternion.copy(target)
      moving = false
      return
    }
    lever.quaternion.rotateTowards(target, dt * 8)
    if (tapTime > 0) {
      tapTime -= dt
      if (tapTime <= 0 && !held.size) target.identity()
    }
    moving = tapTime > 0 || lever.quaternion.angleTo(target) > 0.0001
  }

  function reset() {
    held.clear()
    tapTime = 0
    moving = false
    target.identity()
    lever.quaternion.identity()
  }

  return {
    input,
    reset,
    update,
    get moving() {
      return moving
    },
  }
}
