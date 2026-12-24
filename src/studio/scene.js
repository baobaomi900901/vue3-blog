import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createLightingPass, studioReflections } from './lighting'
import { indirectLighting } from './indirect'
import { createKit } from './kit'
import { createRoom, lightRoom } from './room'
import { createProps } from './props'
import { createDesk } from './desk'
import { createCat } from './cat'

const views = {
  // Look-at point, camera offset and width to keep in frame on a portrait display.
  work: [[-0.41, 2.8, -0.8], [-0.4, 0.77, 6.8], 3.7],
  cat: [[2.14, 1.775, 1.32], [-1.11, 0.55, 5.38], 2.3],
  play: [[4.64, 1.94, 0.84], [-3.96, 0.95, 4.42], 2.85],
  blog: [[-4.88, 2.57, -0.93], [1.79, 0.68, 10.65], 3.4],
}

export function createStudio(canvas, { initialWarm = true, select, point, hover, failed }) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const scene = new T.Scene()
  scene.background = new T.Color(0x030409).convertSRGBToLinear()
  const root = new T.Group()
  scene.add(root)
  const kit = createKit(root)
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputEncoding = T.sRGBEncoding
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const camera = new T.PerspectiveCamera(29, 1, 0.23, 180)
  const environment = studioReflections(renderer)
  scene.environment = environment.texture
  const effects = createLightingPass(renderer, camera)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableDamping = !reduced
  controls.dampingFactor = 0.1
  controls.rotateSpeed = 0.49
  controls.zoomSpeed = 0.64
  controls.minAzimuthAngle = -0.87
  controls.maxAzimuthAngle = 0.85
  controls.minPolarAngle = 0.87
  controls.maxPolarAngle = 1.536
  const mirror = createRoom(kit)
  if (effects) mirror.getRenderTarget().texture.type = effects.type
  const { key, sources } = lightRoom(kit)
  createProps(kit)
  createDesk(kit)
  const cat = createCat(kit, camera, canvas, reduced)
  const indirect = renderer.capabilities.isWebGL2 ? indirectLighting(kit, sources) : null

  const surfaces = []
  root.traverse((obj) => {
    if (obj.isMesh && !obj.isReflector && obj.material.map !== kit.spot) surfaces.push(obj)
  })
  const ray = new T.Raycaster()
  const mouse = new T.Vector2()
  const lamp = new T.Vector3(-2.33, 2.92, -0.34)
  const clip = new T.Vector3()
  let width,
    height,
    narrow,
    raf,
    drag = null,
    pointer = null,
    hovered = null,
    active = null,
    travel = null
  let value = initialWarm ? 1 : 0,
    goal = value,
    time = 0,
    last = 0,
    drawn = 0,
    disposed = false
  let distance,
    shift = 0,
    lift = 0,
    moving = false
  controls.addEventListener('change', () => {
    moving = true
  })
  const labelAt = (action) => {
    if (hovered === action) return
    hovered = action
    canvas.style.cursor = action ? 'pointer' : 'grab'
    hover(action === 'catHead' || (action === 'cat' && active === 'cat') ? null : action)
  }
  function pose(name) {
    const target = new T.Vector3(-0.145, 2.35, 0)
    const offset = new T.Vector3(-0.285, 0.139, 1).normalize().multiplyScalar(distance)
    let slide = 0,
      rise = 0
    if (name) {
      const [center, direction, framing] = views[name]
      target.fromArray(center)
      offset.fromArray(direction)
      const fit = framing / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)) * camera.aspect)
      offset.setLength(Math.max(offset.length() * (narrow ? 1.62 : 0.966), fit))
      if (narrow) rise = 0.167
      else slide = Math.min(0.234, 195 / width)
    }
    return { eye: offset.add(target), target, slide, rise }
  }
  function applyOffset() {
    if (shift || lift) camera.setViewOffset(width, height, width * shift, height * lift, width, height)
    else if (camera.view?.enabled) camera.clearViewOffset()
  }
  function jumpTo(view) {
    camera.position.copy(view.eye)
    camera.lookAt(view.target)
    controls.target.copy(view.target)
    shift = view.slide
    lift = view.rise
    applyOffset()
  }
  function resize() {
    cancel()
    width = canvas.clientWidth || 1
    height = canvas.clientHeight || 1
    narrow = width < 760 && width / height <= 1.03
    renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        1.8,
        Math.sqrt((effects?.type === T.HalfFloatType ? 2450000 : 3200000) / (width * height))
      )
    )
    renderer.setSize(width, height, false)
    effects?.resize()
    camera.aspect = width / height
    camera.clearViewOffset()
    camera.updateProjectionMatrix()
    const tangent = Math.tan(T.MathUtils.degToRad(camera.fov / 2))
    // Bound the room by both dimensions. Space at the bottom is reserved for the menu.
    distance = Math.max(8.85, (narrow ? 13.32 : 13.67) / camera.aspect) / (2 * tangent)
    controls.minDistance = distance * (narrow ? 0.32 : 0.52)
    controls.maxDistance = distance * 1.44
    travel = null
    jumpTo(pose(active))
    controls.enabled = !active
    camera.updateMatrixWorld()
  }
  function focus(name) {
    cancel()
    active = name
    drag = null
    controls.enabled = false
    const end = pose(name)
    const start = { eye: camera.position.clone(), target: controls.target.clone(), slide: shift, rise: lift }
    // Clear residual drag inertia so it cannot rotate the camera after a reset.
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = !reduced
    jumpTo(start)
    travel = { start, end, progress: 0 }
  }
  function moveCamera(dt) {
    if (!travel) {
      if (controls.enabled) controls.update()
      return
    }
    const { start, end } = travel
    travel.progress = reduced ? 1 : Math.min(1, travel.progress + dt / 1.04)
    const u = travel.progress
    const k = u * u * u * (u * (u * 6 - 15) + 10)
    camera.position.lerpVectors(start.eye, end.eye, k)
    controls.target.lerpVectors(start.target, end.target, k)
    camera.lookAt(controls.target)
    shift = T.MathUtils.lerp(start.slide, end.slide, k)
    lift = T.MathUtils.lerp(start.rise, end.rise, k)
    applyOffset()
    if (u >= 1) {
      travel = null
      controls.enabled = !active
    }
  }
  function pick(e) {
    const rect = canvas.getBoundingClientRect()
    mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2)
    ray.setFromCamera(mouse, camera)
    // Only the first visible surface (or an intentional hit area) can be selected.
    const hits = ray.intersectObjects(surfaces, false)
    for (const { object } of hits) {
      let o = object
      while (o && !o.userData.action) o = o.parent
      if (o) return o.userData.action
      if (!object.material.transparent) return null
    }
    return null
  }
  function down(e) {
    pointer = null
    labelAt(null)
    if (!e.isPrimary || e.button !== 0 || travel) {
      drag = null
      return
    }
    drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  function move(e) {
    if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag = null
    if (e.buttons || e.pointerType === 'touch') return
    pointer = { clientX: e.clientX, clientY: e.clientY }
    if (!travel) refreshHover()
  }
  function refreshHover() {
    if (!pointer) return
    labelAt(pick(pointer))
    if (hovered) point('cursor', pointer.clientX, pointer.clientY)
  }
  function up(e) {
    const from = drag
    drag = null
    if (!from || e.pointerId !== from.id || travel || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6)
      return
    const action = pick(e)
    if (action) select(action === 'catHead' ? 'cat' : action)
    else if (active) select('reset')
  }
  function cancel() {
    drag = null
    pointer = null
    labelAt(null)
  }
  function stop() {
    cancelAnimationFrame(raf)
    last = 0
  }
  function loop(now) {
    if (disposed || document.hidden) return
    raf = requestAnimationFrame(loop)
    const changing = travel || goal !== value || moving || drag || hovered
    if (now - drawn < (changing ? 1000 / 65 : 1000 / 31)) return
    moving = false
    drawn = now
    const dt = last ? Math.min((now - last) * 0.001, 0.09) : 1 / 60
    last = now
    time += dt
    const inTransit = !!travel
    moveCamera(dt)
    value += T.MathUtils.clamp(goal - value, -dt * 1.35, dt * 1.35)
    const k = value * value * (3 - 2 * value)
    camera.updateMatrixWorld()
    const wasReady = cat.ready
    cat.update(dt, hovered === 'catHead')
    // A stationary cursor can end up over a different object after waking
    // or zooming in. Recheck once when the pose or camera settles.
    if (!travel && (inTransit || (!wasReady && cat.ready))) {
      root.updateMatrixWorld()
      refreshHover()
    }
    kit.frame(reduced ? 0 : time, k, hovered === 'catHead' ? 'cat' : hovered || active)
    if (effects) effects.render(scene, k)
    else renderer.render(scene, camera)
    clip.copy(lamp).project(camera)
    point('lamp', ((clip.x + 1) * width) / 2, ((1 - clip.y) * height) / 2)
  }
  function visibility() {
    stop()
    if (!document.hidden) raf = requestAnimationFrame(loop)
  }
  const listeners = {
    pointerdown: down,
    pointermove: move,
    pointercancel: cancel,
    pointerleave: cancel,
    wheel: cancel,
    webglcontextlost: failed,
  }
  Object.entries(listeners).forEach(([event, fn]) => canvas.addEventListener(event, fn))
  // OrbitControls installs its pointerup listener on pointerdown. Let it release
  // the pointer before selecting an object disables orbit controls.
  const host = canvas.parentElement
  host.addEventListener('pointerup', up)
  window.addEventListener('blur', cancel)
  document.addEventListener('visibilitychange', visibility)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  visibility()
  return {
    focus,
    setWarm(isWarm) {
      goal = isWarm ? 1 : 0
      if (reduced) value = goal
      labelAt(null)
    },
    dispose() {
      if (disposed) return
      disposed = true
      stop()
      observer.disconnect()
      host.removeEventListener('pointerup', up)
      window.removeEventListener('blur', cancel)
      document.removeEventListener('visibilitychange', visibility)
      Object.entries(listeners).forEach(([event, fn]) => canvas.removeEventListener(event, fn))
      cat.dispose()
      controls.dispose()
      mirror.getRenderTarget().dispose()
      key.shadow.map?.dispose()
      indirect?.dispose()
      kit.dispose()
      effects?.dispose()
      environment.dispose()
      renderer.dispose()
    },
  }
}
