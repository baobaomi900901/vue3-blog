const waveSpeeds = [200, 260, 310]
const waveIntervals = [1.45, 1.3]

function enter(b, phase, duration) {
  b.phase = phase
  b.duration = b.timer = duration
}

export function interruptBoss(run) {
  const b = run.boss
  run.shots = run.shots.filter(shot => !shot.hostile)
  b.x = b.origin
  b.y = b.floor - b.h
  b.targetX = null
  b.waves = 0
  enter(b, 'idle', 1.6)
}

export function enrageBoss(run) {
  const b = run.boss
  if (b.enraged || !b.hp || b.hp > b.maxHp / 2) return
  interruptBoss(run)
  b.enraged = true
  b.attack = 'dash'
  enter(b, 'rage', 0.65)
}

// The telegraphs and the damaging frames share the same world coordinates.
export function slamZone(b) {
  return { x: b.targetX - 42, y: b.floor - 26, w: 84, h: 26 }
}

export function laserZone(b) {
  // A normal jump clears 85 px. Even its apex is inside this beam.
  return { x: b.left, y: b.floor - 98, w: b.origin + b.w / 2 - b.left, h: 98 }
}

export function bossHazard(b) {
  switch (b.phase) {
    case 'dash':
    case 'return':
    case 'slam': return b
    case 'impact': return slamZone(b)
    case 'laser': return laserZone(b)
    default: return null
  }
}

function launchWave(run) {
  const b = run.boss
  const speed = b.enraged ? waveSpeeds[b.waves] : 294
  run.shots.push({
    type: 'wave', x: b.x + b.w / 2, y: b.floor - 16, w: 22, h: 16,
    vx: -speed, vy: 0, hostile: true,
  })
  b.waves++
  if (b.enraged && b.waves < waveSpeeds.length) enter(b, 'volley', waveIntervals[b.waves - 1])
  else enter(b, 'recover', b.enraged ? 1.12 : 1.4)
}

export function updateBoss(run, dt) {
  const b = run.boss
  b.timer = Math.max(0, b.timer - dt)
  if (b.timer < 1e-9) b.timer = 0
  const t = 1 - b.timer / b.duration
  const homeY = b.floor - b.h
  const right = run.width - b.w
  const landingX = b.targetX === null ? b.left : b.targetX - b.w / 2
  switch (b.phase) {
    case 'rage':
    case 'idle':
      if (!b.timer) enter(b, 'warning', b.enraged ? 0.85 : 1)
      break
    case 'warning':
      if (b.attack === 'dash') b.y = homeY - 20 * t
      if (b.timer) break
      if (b.attack === 'dash') enter(b, 'dash', b.enraged ? 0.65 : 0.8)
      else if (b.attack === 'wave') launchWave(run)
      else enter(b, 'laser', 0.24)
      break
    case 'dash':
      b.x = b.origin + (b.left - b.origin) * t
      if (!b.timer) {
        if (b.enraged) enter(b, 'return', 0.65)
        else enter(b, 'recover', 1.4)
      }
      break
    case 'return':
      b.x = b.left + (right - b.left) * t
      if (!b.timer) {
        b.targetX = run.player.x + run.player.w / 2
        enter(b, 'lock', 0.85)
      }
      break
    case 'lock': {
      // Jump over the marked spot, then hover. Never follow a dodging player.
      const u = Math.min(1, t * 2)
      b.x = right + (landingX - right) * u
      b.y = homeY - 20 - 118 * u * (2 - u)
      if (!b.timer) enter(b, 'slam', 0.24)
      break
    }
    case 'slam':
      b.y = homeY - 138 * (1 - t * t)
      if (!b.timer) enter(b, 'impact', 0.2)
      break
    case 'impact':
      if (!b.timer) enter(b, 'recover', 0.65)
      break
    case 'volley':
      if (!b.timer) launchWave(run)
      break
    case 'laser':
      if (!b.timer) enter(b, 'recover', 0.85)
      break
    case 'recover':
      if (b.attack === 'dash') {
        const u = b.enraged ? t : Math.min(1, t * 2)
        b.x = landingX + (b.origin - landingX) * u
        b.y = homeY - (b.enraged ? 0 : 20 * (1 - u)) - 100 * Math.sin(Math.PI * u)
      }
      if (!b.timer) {
        b.targetX = null
        b.waves = 0
        if (b.attack === 'dash') b.attack = 'wave'
        else if (b.enraged && b.attack === 'wave') b.attack = 'laser'
        else b.attack = 'dash'
        enter(b, 'idle', b.enraged ? 0.35 : 1.35)
      }
      break
  }
}
