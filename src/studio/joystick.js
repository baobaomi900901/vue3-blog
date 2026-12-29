import { Quaternion, Vector3 } from 'three'

export function createJoystick(lever) {
  const axis = new Vector3()
  const target = new Quaternion()
  let tapTime = 0
  let moving = false
  let x = 0, z = 0

  function input(held) {
    // In the deck's local frame +Y is upright and -Z points toward the screen.
    const dx = Number(held.has('right')) - Number(held.has('left'))
    const dz = Number(held.has('down')) - Number(held.has('up'))
    if (dx === x && dz === z) return
    x = dx
    z = dz
    if (x || z) {
      target.setFromAxisAngle(axis.set(z, 0, -x).normalize(), Math.PI / 6)
      // Make a short tap visible even if keyup arrives before the next render.
      tapTime = 0.085
    } else if (tapTime <= 0) {
      target.identity()
      tapTime = 0
    }
    moving = true
  }

  function update(dt, reduced) {
    if (reduced) {
      tapTime = 0
      if (!x && !z) target.identity()
      lever.quaternion.copy(target)
      moving = false
      return
    }
    lever.quaternion.rotateTowards(target, dt * 8)
    if (tapTime > 0) {
      tapTime -= dt
      if (tapTime <= 0 && !x && !z) target.identity()
    }
    moving = tapTime > 0 || lever.quaternion.angleTo(target) > 0.0001
  }

  function reset() {
    x = z = 0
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
