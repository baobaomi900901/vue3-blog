import * as T from 'three'
import { createCatAudio } from './catAudio'

const { clamp, smoothstep, lerp } = T.MathUtils

// Track the document boundary, not the canvas. The navigation and detail
// overlay cover part of the canvas and are still inside the room.
function watchPointer(canvas, requestFrame) {
  const page = document.documentElement
  const pointer = { inside: page.matches(':hover'), known: false, x: 0, y: 0 }
  let touchUntil = 0, touchTimer
  function enter(e) {
    if (!e.isPrimary) return
    const box = canvas.getBoundingClientRect()
    pointer.x = (2 * (e.clientX - box.left)) / box.width - 1
    pointer.y = 1 - (2 * (e.clientY - box.top)) / box.height
    pointer.inside = Math.abs(pointer.x) <= 1 && Math.abs(pointer.y) <= 1
    pointer.known = true
    touchUntil = e.pointerType === 'touch' ? performance.now() + 4500 : 0
    clearTimeout(touchTimer)
    if (touchUntil) touchTimer = setTimeout(requestFrame, 4501)
    requestFrame()
  }
  function leave(e) {
    if (e?.pointerType === 'touch') return
    pointer.inside = false
    touchUntil = 0
    requestFrame()
  }
  function out(e) {
    if (!e.relatedTarget) leave(e)
  }
  function visibility() {
    if (document.hidden) leave()
    else if (page.matches(':hover')) {
      pointer.inside = true
      requestFrame()
    }
  }
  const events = [
    [window, 'pointermove', enter],
    [window, 'pointerover', enter],
    [window, 'pointerdown', enter],
    [window, 'pointerout', out],
    [page, 'pointerleave', leave],
    [window, 'blur', leave],
    [window, 'focus', visibility],
    [document, 'visibilitychange', visibility],
  ]
  for (const [target, name, callback] of events) target.addEventListener(name, callback, true)
  return {
    pointer,
    awake: () => pointer.inside && (!touchUntil || performance.now() < touchUntil),
    dispose() {
      clearTimeout(touchTimer)
      for (const [target, name, callback] of events) target.removeEventListener(name, callback, true)
    },
  }
}

// A short outward flick followed by a smaller recoil.
function earFlick(t) {
  return smoothstep(t, 0, 0.11) - 1.23 * smoothstep(t, 0.11, 0.25) + 0.23 * smoothstep(t, 0.25, 0.42)
}

// An initial nuzzle, then a gentler one every few seconds. Moving to
// the other cheek starts a fresh stroke without snapping the head back.
function createNuzzle(reduced) {
  const pose = { pet: 0, lean: 0, rub: 0, start: false }
  let elapsed = 0,
    side = 1,
    strength = 1
  return (dt, contact, across) => {
    if (!contact || across * side < -0.18) {
      if (contact) side = -side
      elapsed = 0
      strength = 1
    }
    pose.start = contact && elapsed === 0
    if (contact) elapsed += dt
    if (elapsed >= 3.1) {
      elapsed -= 3.1
      strength = 0.7
      pose.start = !reduced
    }
    const stroke = smoothstep(elapsed, 0, 0.5) * (1 - smoothstep(elapsed, 0.56, 1.32))
    pose.rub = reduced ? 0 : lerp(pose.rub, stroke * strength, 1 - Math.exp(-dt * 16))
    pose.pet = lerp(pose.pet, contact ? 1 : 0, reduced ? 1 : 1 - Math.exp(-dt * (contact ? 9 : 7)))
    const target = side * pose.pet * (0.48 + 0.52 * pose.rub)
    pose.lean = lerp(pose.lean, target, reduced ? 1 : 1 - Math.exp(-dt * 6.8))
    return pose
  }
}

// The head rotates around the top of the spine.
export function animateCat(
  camera,
  canvas,
  reduced,
  { cat, trunk, paws, head, jaw, puff, eyes, tail, tufts, bubble, hearts, expression, requestFrame }
) {
  const input = watchPointer(canvas, requestFrame)
  const mouse = input.pointer
  const nuzzle = createNuzzle(reduced)
  const audio = createCatAudio()
  const upright = head.position.clone()
  const resting = new T.Vector3(0.027, 0.299, 0.248)
  const reaching = new T.Vector3(0.018, 0.315, 0.279)
  const pos = new T.Vector3(),
    screen = new T.Vector3()
  let sleep = 0,
    wake = -1,
    yaw = -0.62,
    pitch = -0.13,
    roll = -0.066,
    time = 0,
    tailTime = 0,
    ready = true,
    pause = 0
  function update(dt, onHead = false, focused = false) {
    const awake = input.awake()
    pause = awake ? 0 : pause + dt
    const rest = pause > 0.24
    // Brief departures reverse the descent. Only a sleeping cat does
    // the full stretch. A return to sleep during the stretch can unwind it.
    if (reduced) sleep = +rest
    else if (wake >= 0 || (awake && sleep === 1)) {
      wake = Math.max(0, wake) + (rest && wake < 2.1 ? -dt : dt)
      sleep = 1 - smoothstep(wake, 2.04, 4)
      if (wake >= 4 || wake < 0) wake = -1
    } else sleep = clamp(sleep + dt * (rest ? 1 / 3 : -1 / 2), 0, 1)

    const fold = smoothstep(sleep, 0.12, 0.91)
    const tuck = smoothstep(sleep, 0.13, 0.79)
    const nod = smoothstep(sleep, 0.28, 0.94)
    const alert = 1 - smoothstep(sleep, 0.03, 0.82)
    const lift = smoothstep(wake, 0.04, 0.81)
    const stretch = smoothstep(wake, 0.83, 1.94) * (1 - smoothstep(wake, 2.24, 3.42))
    puff.value = smoothstep(wake, 1.75, 1.99) * (1 - smoothstep(wake, 2.07, 2.68))
    const reach = smoothstep(wake, 0.55, 1.67) * (1 - smoothstep(wake, 2.45, 3.54))
    const yawnStart = 0.68
    const opening = smoothstep(wake, yawnStart, 1.48)
    const yawn = opening * (1 - smoothstep(wake, 1.76, 2.34))
    // Relax the jaw as the head comes up, then close just after the paws settle.
    const mouth = opening * (1 - 0.58 * smoothstep(wake, 1.8, 3.28)) * (1 - smoothstep(wake, 3.56, 3.86))
    expression(mouth, 0.72 * earFlick(wake - 2.16), earFlick(wake - 2.04))
    audio.syncYawn(wake - yawnStart, mouth)
    if (!reduced) time += dt
    // Longer exhale, with the chin resting almost still against the paws.
    const phase = 1.59 * time
    const breath = Math.sin(phase + 0.18 * Math.sin(phase))
    const deep = fold * (1 - lift)
    cat.rotation.y = lerp(lerp(-1.29, -0.91, fold), -1.23, stretch)
    trunk.morphTargetInfluences[0] = fold * (1 - stretch)
    trunk.morphTargetInfluences[1] = stretch
    paws.morphTargetInfluences[0] = tuck * (1 - reach)
    paws.morphTargetInfluences[1] = reach
    trunk.scale.set(1 + 0.012 * breath * deep, 1 + breath * (0.009 + 0.022 * deep), 1)
    head.position.lerpVectors(upright, resting, fold)
    head.position.y += 0.103 * lift * fold
    head.position.lerp(reaching, stretch)
    head.position.y += breath * (0.006 - 0.003 * deep) + 0.021 * yawn
    head.getWorldPosition(pos)
    const distance = camera.position.distanceTo(pos)
    const projectedHeight = (canvas.height * camera.projectionMatrix.elements[5]) / (2 * distance)
    for (const tuft of tufts) tuft.visible = projectedHeight > 46
    screen.copy(pos).project(camera)
    // In close-up, keep looking at the camera but still respond to petting.
    const hasPointer = mouse.known && screen.z < 1
    const tracking = hasPointer && !focused
    const dx = tracking ? Math.tanh((mouse.x - screen.x) * camera.aspect * 1.13) : 0
    const dy = tracking ? Math.tanh((mouse.y - screen.y) * 1.46) : 0
    const azimuth = Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z)
    const height = Math.atan2(
      camera.position.y - pos.y,
      Math.hypot(camera.position.x - pos.x, camera.position.z - pos.z)
    )
    const follow = reduced ? 1 : 1 - Math.exp(-dt * 6.8)
    const eyeSpeed = reduced ? 1 : 1 - Math.exp(-dt * 19)
    // The scene rechecks the pointer against the upright head after this frame.
    const wasReady = ready
    ready = sleep === 0 && wake < 0
    const contact = awake && wasReady && ready && onHead && hasPointer
    // Measure across the unshifted head, so leaning into the hand cannot
    // flip the chosen cheek. Keep a small neutral strip between the eyes.
    const radius =
      (0.26 * cat.matrixWorld.getMaxScaleOnAxis() * camera.projectionMatrix.elements[0]) / distance
    const across = (mouse.x - screen.x) / radius
    const { pet, lean, rub, start } = nuzzle(dt, contact, across)
    eyes.contentment.value = pet
    const look = clamp(azimuth + dx * 0.91 - 0.21 * lean, -1.66, 0.46)
    const tilt = clamp(-height - dy * 0.49 - pet * (0.11 + 0.18 * rub), -0.52, 0.33)
    yaw = lerp(yaw, lerp(look, -0.59 - 0.39 * stretch + 0.135 * yawn, nod), follow)
    pitch = lerp(pitch, lerp(tilt, 0.24 - 0.38 * lift + 0.33 * stretch - 0.255 * yawn, nod), follow)
    roll = lerp(roll, -0.066 - 0.085 * dx * alert + nod * (0.2 - 0.14 * lift) - 0.39 * lean, follow)
    head.rotation.set(pitch, yaw - cat.rotation.y, roll, 'YXZ')
    // Pivot behind the jaw. When looking down, carry the chin forward
    // and clear the near shoulder instead of rotating into the ruff.
    const turn = yaw - cat.rotation.y
    const down = smoothstep(pitch, 0, 0.34) * alert
    const extension = 0.04 * alert + 0.036 * down
    head.position.x += extension * Math.sin(turn)
    head.position.z += extension * Math.cos(turn) - 0.018 * alert
    head.position.y += 0.032 * down + 0.017 * pet * rub
    const lateral = azimuth - cat.rotation.y
    head.position.x += 0.061 * lean * Math.cos(lateral)
    head.position.z -= 0.061 * lean * Math.sin(lateral)
    const showingHearts = hearts(dt, start, head)
    // Repeated hearts during a single stroke share the same purr.
    if (!contact || (start && showingHearts)) audio.setPurr(contact, sleep === 1 && wake < 0)
    jaw.set(0, -0.107, 0.167).applyQuaternion(head.quaternion).add(head.position)
    // Small eye movements lead the slower turn of the neck.
    eyes.gaze.value.x = lerp(
      eyes.gaze.value.x,
      alert * clamp(0.18 * dx + 0.24 * (look - yaw), -0.26, 0.26),
      eyeSpeed
    )
    eyes.gaze.value.y = lerp(
      eyes.gaze.value.y,
      alert * clamp(0.14 * dy + 0.19 * (pitch - tilt), -0.18, 0.18),
      eyeSpeed
    )
    const blink = Math.abs(((time + 1.42) % 4.76) - 2.38)
    const squint = (0.43 * lift - 0.36 * stretch) * (1 - smoothstep(yawn, 0.24, 0.88))
    const open = lerp(1, squint, smoothstep(sleep, 0.24, 0.78))
    const lids = 0.066 + 0.934 * open * lerp(1, smoothstep(blink, 0, 0.112), alert)
    eyes.openness.value = lerp(lids, 0.118 - 0.038 * rub, pet)
    const uncurl = smoothstep(wake, 0.03, 1.27)
    if (!reduced) tailTime += dt * (1 + pet * (0.52 + 0.32 * rub))
    tail.swing(tailTime, reduced ? 0 : alert, sleep * (1 - 0.6 * uncurl), cat, trunk, pet)
    bubble(time, smoothstep(sleep, 0.88, 1) * (1 - smoothstep(wake, 0, 0.39)), pos)
    return showingHearts || (!awake && !rest) || (!wasReady && ready)
  }
  return {
    get ready() {
      return ready
    },
    update,
    dispose() {
      audio.dispose()
      input.dispose()
      tail.dispose()
    },
  }
}

// Convert directions in stool space to local joint rotations. All
// poses keep the original segment lengths and the same skin weights.
function tailPoses(bones) {
  function path(points) {
    return new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))).getSpacedPoints(bones.length - 1)
  }
  const curled = path([
    [0.193, 0.16, -0.161],
    [0.255, 0.104, -0.302],
    [0.344, 0.094, -0.239],
    [0.428, 0.093, -0.103],
    [0.431, 0.084, 0.027],
    [0.341, 0.083, 0.164],
    [0.226, 0.08, 0.262],
    [0.158, 0.08, 0.309],
  ])
  function pose(direction) {
    let parent = new T.Quaternion()
    return bones.slice(1).map((bone, i) => {
      const axis = bone.position.clone().normalize()
      const world = new T.Quaternion().setFromUnitVectors(axis, direction(axis, i).normalize())
      const local = parent.invert().multiply(world)
      parent = world
      return local
    })
  }
  return {
    raised: pose((axis, i) => new T.Vector3(axis.x, 0.082 + 0.071 * Math.cos(i * 0.44), axis.z)),
    wrapped: pose((_, i) => curled[i + 1].clone().sub(curled[i])),
    // Clear the rump with the first three segments, then point straight up.
    upright: pose((_, i) => {
      const bend = 1 - smoothstep(i, 0, 3)
      return new T.Vector3(0.94 * bend, 1 - 0.67 * bend, -0.33 * bend)
    }),
  }
}

// Tail rings are bound to adjoining joints by distance along the curve.
// Each joint follows its predecessor with a short delay, keeping length fixed.
export function rigTail(parent, geometry, material, curve) {
  const count = 12
  const bones = []
  const tail = new T.SkinnedMesh(geometry, material)
  tail.receiveShadow = true
  parent.add(tail)
  for (let i = 0; i <= count; i++) {
    const joint = new T.Bone()
    joint.position.copy(curve.getPointAt(i / count))
    if (i) joint.position.sub(curve.getPointAt((i - 1) / count))
    const previous = bones[i - 1] || tail
    previous.add(joint)
    bones.push(joint)
  }
  const skeleton = new T.Skeleton(bones)
  function bind(mesh) {
    const geo = mesh.geometry
    const uv = geo.attributes.uv
    const indices = new Uint16Array(uv.count * 4),
      weights = new Float32Array(uv.count * 4)
    for (let i = 0; i < uv.count; i++) {
      const u = clamp(uv.getX(i), 0, 1) * count
      const a = Math.min(Math.floor(u), count - 1)
      indices[4 * i] = a
      indices[4 * i + 1] = a + 1
      weights[4 * i] = 1 - (u - a)
      weights[4 * i + 1] = u - a
    }
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4))
    geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
    geo.boundingSphere = new T.Sphere(new T.Vector3(), 1.36)
    parent.updateWorldMatrix(true, true)
    mesh.bind(skeleton)
  }
  bind(tail)
  // The socket follows the pelvis in cat space. Resolve it in stool
  // coordinates before applying the seat clearance and the curled pose.
  const sitting = new T.Vector3(0, 0.241, -0.228)
  const resting = new T.Vector3(-0.02, 0.16, -0.26)
  const stretching = new T.Vector3(0, 0.479, -0.267)
  const poses = tailPoses(bones)
  const jointPos = new T.Vector3(),
    step = new T.Vector3(),
    end = new T.Vector3()
  const orientation = new T.Quaternion(),
    correction = new T.Quaternion(),
    inverse = new T.Quaternion()
  const outward = new T.Vector3()
  function swing(t, alert, sleep, cat, trunk, pet) {
    const pulse = 0.24 * pet + Math.pow(0.5 + 0.5 * Math.cos(2.02 * t), 3)
    // Bring the tip above the seat before curling inward. Reversing the
    // same motion lets the cat wake even halfway through settling down.
    const lift = smoothstep(sleep, 0, 0.49)
    const wrap = smoothstep(sleep, 0.4, 1)
    const [fold, stretch] = trunk.morphTargetInfluences
    tail.position
      .copy(sitting)
      .multiplyScalar(1 - fold - stretch)
      .addScaledVector(resting, fold)
      .addScaledVector(stretching, stretch)
      .multiply(trunk.scale)
      .applyQuaternion(cat.quaternion)
      .add(cat.position)
    jointPos.copy(tail.position)
    orientation.identity()
    for (let i = 0; i < count; i++) {
      const u = i / count
      const wave = Math.sin(3.45 * t - u * 3.75 + 0.35 * Math.sin(t * 1.36))
      const curl = Math.sin(4.1 * t - 4.2 * u)
      const sweep = alert * (0.066 * wave + 0.027 * Math.sin(1.85 * t - u * 2.3))
      bones[i].rotation.set(
        -0.052 * alert * pulse + u * 0.082 * curl * alert,
        sweep * (0.48 + u),
        0.124 * pulse * alert * (1 - u) + u * 0.066 * wave * alert,
        'YXZ'
      )
      const joint = bones[i]
      joint.quaternion.slerp(poses.raised[i], lift).slerp(poses.wrapped[i], wrap)
      if (stretch) {
        joint.quaternion.slerp(poses.upright[i], smoothstep(stretch, 0, 0.94))
        joint.rotateZ(0.027 * smoothstep(u, 0.58, 1) * stretch * wave)
      }
      // Deflect inward swings along the edge of the stool.
      orientation.multiply(joint.quaternion)
      step.copy(bones[i + 1].position).applyQuaternion(orientation)
      end.copy(jointPos).add(step)
      const reach = 0.655 - 0.025 * u
      const radius = Math.hypot(end.x, end.z)
      if (i >= 4 && lift < 1 && radius < reach && end.y < 0.13) {
        const push = (reach - radius) * (1 - smoothstep(end.y, 0.064, 0.13))
        outward.set(end.x, 0, end.z).multiplyScalar(push / radius)
        outward.add(step).normalize()
        const length = step.length()
        correction.setFromUnitVectors(step.normalize(), outward)
        orientation.premultiply(correction)
        // Convert the correction from stool space back to the bone frame.
        inverse.copy(orientation).invert()
        joint.quaternion.multiply(correction.premultiply(inverse).multiply(orientation))
        step.copy(outward).multiplyScalar(length)
      }
      jointPos.add(step)
    }
  }
  const tangents = Array.from({ length: 49 }, (_, i) => curve.getTangentAt(i / 48))
  return { tail, bind, tangents, swing, dispose: () => skeleton.dispose() }
}
