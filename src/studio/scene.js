import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { createLightingPass, studioReflections } from './lighting'
import { indirectLighting } from './indirect'
import { createKit } from './kit'
import { createRoom, lightRoom } from './room'
import { createProps } from './props'
import { createDesk } from './desk'
import { createCat } from './cat'
import { createArcade } from './quest/arcade'
import { createFloorMenu } from './floorMenu'

// Wide room view, with a longer lens for the displays and portrait close-ups.
const roomFov = 75
const detailFov = 29
const halfFrustum = fov => Math.tan(T.MathUtils.degToRad(fov / 2))

const views = {
  // Look-at point, camera offset and width to keep in frame on a portrait display.
  cat: [[2.14, 1.775, 1.32], [-1.11, 0.55, 5.38], 2.3],
  blog: [[-4.88, 2.57, -0.93], [1.79, 0.68, 10.65], 3.4],
}

export function createStudio(canvas, { initialWarm = true, isDisabled, select, point, hover, screen, terminal, projection, floorMenu, showPanel, showDeck, showQuest, failed }) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let darkMonitor = false
  const scene = new T.Scene()
  scene.background = new T.Color(0x000000)
  const root = new T.Group()
  scene.add(root)
  const kit = createKit(root)
  // WebGL2 already multisamples the scene target. The final pass only draws a screen quad.
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !window.WebGL2RenderingContext,
    powerPreference: 'high-performance',
  })
  renderer.outputEncoding = T.sRGBEncoding
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  const camera = new T.PerspectiveCamera(roomFov, 1, 0.23, 180)
  const environment = studioReflections(renderer)
  scene.environment = environment.texture
  const effects = createLightingPass(renderer, camera)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.enableDamping = !reduced
  controls.dampingFactor = 0.1
  controls.rotateSpeed = 1.2
  controls.zoomSpeed = 0.8
  controls.minAzimuthAngle = -0.87
  controls.maxAzimuthAngle = 0.85
  controls.minPolarAngle = Math.PI * 0.2
  controls.maxPolarAngle = 1.536
  const setOutside = createRoom(kit)
  const { key, sources } = lightRoom(kit)
  const machine = createProps(kit)
  const arcade = createArcade(machine, { reduced, select, requestFrame, showDeck, showQuest })
  const { monitors, cover, desktopMouse, screenBar, ipad, drinks } = createDesk(kit, requestFrame)
  // Maximum viewport fractions for the screen; leave room for the arcade controls.
  const displays = {
    work: { panel: monitors.work, w: 0.954, h: 0.9 },
    play: { panel: monitors.play, w: 0.94, h: 0.93, element: terminal },
    ipad: { panel: ipad, w: 0.87, h: 0.8, element: projection },
    arcade: { panel: machine.crt, w: 0.87, h: 0.65 },
  }
  const cat = createCat(kit, camera, canvas, reduced, requestFrame)
  const menu = createFloorMenu(kit, floorMenu, requestFrame)
  const indirect = renderer.capabilities.isWebGL2 ? indirectLighting(kit, sources) : null

  const surfaces = []
  // A pointer event may arrive before the first render updates world transforms.
  root.updateMatrixWorld()
  root.traverse((obj) => {
    if (obj.isMesh && obj.material.map !== kit.spot) surfaces.push(obj)
  })
  const ray = new T.Raycaster()
  const mouse = new T.Vector2()
  const clip = new T.Vector3()
  let width,
    height,
    narrow,
    raf = null,
    pendingHover = false,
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
    requestFrame()
  })
  const labelAt = (action) => {
    if (hovered === action) return
    hovered = action
    canvas.style.cursor = action && !isDisabled(action) ? 'pointer' : 'grab'
    menu.highlight(action?.floor)
    hover(action?.floor || action === 'catHead' || (action === 'cat' && active === 'cat') ? null : action)
  }
  const panelMatrix = new T.Matrix4()
  let projected = null
  let staticDisplay = false
  function displayScale({ w, h, panel }, size) {
    let pixels = Math.min(width * w / size.x, height * h / size.y)
    // Reserve the top controls when the screen can't fit between them.
    if (panel === monitors.play && width - pixels * size.x < 270) {
      pixels = Math.min(pixels, Math.max(1, height - 104) / size.y)
    }
    return pixels
  }
  function sizeProjection(display) {
    display.panel.updateWorldMatrix(true, false)
    const { geometry } = display.panel
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const size = geometry.boundingBox.getSize(new T.Vector3())
    const pixels = displayScale(display, size)
    // Keep the final layout throughout the flight, including container breakpoints.
    display.element.style.width = size.x * pixels + 'px'
    display.element.style.height = size.y * pixels + 'px'
    display.scale = new T.Vector3(1 / pixels, -1 / pixels, 1)
  }
  function placePanel({ panel, scale, element }) {
    if (!travel && displays[active]?.panel === panel) {
      element.style.transform = 'translate(-50%, -50%)'
      return
    }
    // Map the panel's local XY plane into CSS pixels, retaining perspective (w).
    // Both the DOM origin and the panel's local origin are at the screen centre.
    panelMatrix.makeScale(width / 2, -height / 2, 1)
      .multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
      .multiply(panel.matrixWorld).scale(scale)
    if (panelMatrix.elements[15] <= 0) return
    const m = panelMatrix.multiplyScalar(1 / panelMatrix.elements[15]).elements
    m[2] = m[6] = m[8] = m[9] = m[11] = m[14] = 0
    m[10] = 1
    element.style.transform = `translate(-50%, -50%) matrix3d(${m.join(',')})`
  }
  function projectPanel() {
    menu.plane.visible = !active && !travel
    floorMenu.hidden = !menu.plane.visible
    placePanel(displays.play)
    if (!travel) {
      projected = displays[active]?.element ? active : null
      staticDisplay = active === 'work' || active === 'ipad'
      if (active === 'play') {
        // The portfolio animation stays visible until its right edge leaves the viewport on the left.
        clip.set(monitors.work.geometry.parameters.width / 2, 0, 0)
        staticDisplay = reduced || monitors.work.localToWorld(clip).project(camera).x <= -1
      }
    }
    if (projected === 'ipad') {
      placePanel(displays.ipad)
      // Only the tablet has a separate room texture.
      const progress = !travel ? 1 : active === 'ipad' ? travel.progress : 1 - travel.progress
      projection.style.opacity = T.MathUtils.smoothstep(progress, 0, 0.18)
    }
    showPanel(projected, !!projected && !travel)
  }
  function pose(name) {
    const fov = name ? detailFov : roomFov
    const target = new T.Vector3(-0.4, 1.45, 0.35)
    // 27° above the floor and 14° to the left of the desk.
    const offset = new T.Vector3().setFromSphericalCoords(distance, T.MathUtils.degToRad(63), T.MathUtils.degToRad(-14))
    let slide = 0,
      rise = 0
    if (displays[name]) {
      const { panel } = displays[name]
      // Local bounds also cover the iPad's rounded screen geometry.
      if (!panel.geometry.boundingBox) panel.geometry.computeBoundingBox()
      const size = panel.geometry.boundingBox.getSize(new T.Vector3())
      panel.getWorldPosition(target)
      panel.getWorldDirection(offset)
      // Look slightly over the joystick so its ball clears the bottom of the CRT.
      if (name === 'arcade') {
        offset.y += 0.21
        rise = 0.065
      }
      const pixels = displayScale(displays[name], size)
      offset.setLength(height / (2 * pixels * halfFrustum(fov)))
    } else if (name) {
      const [center, direction, framing] = views[name]
      target.fromArray(center)
      offset.fromArray(direction)
      const fit = framing / (2 * halfFrustum(fov) * camera.aspect)
      offset.setLength(Math.max(offset.length() * (narrow ? 1.62 : 0.966), fit))
      if (narrow) rise = 0.167
      else slide = Math.min(0.234, 195 / width)
    }
    return { eye: offset.add(target), target, slide, rise, fov }
  }
  function alignScreen() {
    if (active !== 'work' && active !== 'arcade') return
    camera.updateMatrixWorld()
    if (active === 'arcade') return arcade.align(camera, width, height)
    const { panel } = displays[active]
    const corner = panel.localToWorld(panel.geometry.boundingBox.max.clone()).project(camera)
    screen({ width: corner.x * width + 'px', height: corner.y * height + 'px' })
  }
  function applyLens(fov) {
    const changed = camera.fov !== fov
    camera.fov = fov
    if (shift || lift) camera.setViewOffset(width, height, width * shift, height * lift, width, height)
    else if (camera.view?.enabled) camera.clearViewOffset()
    else if (changed) camera.updateProjectionMatrix()
  }
  function jumpTo(view) {
    camera.position.copy(view.eye)
    camera.lookAt(view.target)
    controls.target.copy(view.target)
    shift = view.slide
    lift = view.rise
    applyLens(view.fov)
  }
  // Keep camera motion sharp without forcing the lowest adaptive quality.
  const maxPixels = effects?.type === T.HalfFloatType ? 2560 * 1440 : 4096000
  const motionPixels = 1920 * 1080
  const minPixels = 1600 * 900
  let fullRatio, settleTimer, interactive = false
  let budget = maxPixels, samples = 0, elapsed = 0, stable = 0
  function updateResolution(now) {
    // Only camera motion uses the smaller target. Pointer hover keeps the scene sharp.
    if ((moving && last) || (travel && !reduced)) {
      interactive = true
      clearTimeout(settleTimer)
      settleTimer = setTimeout(() => {
        interactive = false
        requestFrame()
      }, 220)
    }
    // Sample only consecutive animation frames. Recover more slowly to avoid oscillation.
    const interval = now - last
    if (!reduced && !interactive && last && interval < 250) {
      elapsed += interval
      if (++samples === 16) {
        const average = elapsed / samples
        stable = average < 41 ? stable + 1 : 0
        if (average > 47) budget = Math.max(minPixels, budget * 0.75)
        if (stable >= 8) {
          budget = Math.min(maxPixels, budget * 1.15)
          stable = 0
        }
        samples = elapsed = 0
      }
    }
    const limit = interactive ? Math.min(budget, motionPixels) : budget
    const ratio = Math.min(fullRatio, Math.sqrt(limit / (width * height)))
    if (drawn && canvas.width === Math.floor(width * ratio) && canvas.height === Math.floor(height * ratio)) return
    renderer.setDrawingBufferSize(width, height, ratio)
    effects?.resize()
  }
  function resize() {
    cancel()
    width = canvas.clientWidth || 1
    height = canvas.clientHeight || 1
    narrow = width < 760 && width / height <= 1.03
    // Slightly supersample 1× displays. The adaptive budget still caps large canvases.
    fullRatio = T.MathUtils.clamp(devicePixelRatio, 1.2, 2)
    samples = elapsed = stable = 0
    camera.aspect = width / height
    camera.clearViewOffset()
    camera.updateProjectionMatrix()
    // Fit both side walls on portrait screens, even when resizing in a close-up.
    distance = Math.max(8.55, 10 / camera.aspect)
    menu.resize(width, height, height / (2 * halfFrustum(roomFov) * distance))
    controls.minDistance = Math.max(5.55, distance * 0.32)
    controls.maxDistance = Math.max(16, distance * 1.44)
    travel = null
    jumpTo(pose(active))
    controls.enabled = !active
    camera.updateMatrixWorld()
    sizeProjection(displays.play)
    sizeProjection(displays.ipad)
    projectPanel()
    alignScreen()
  }
  function focus(name) {
    cancel()
    if (active === 'arcade' || name === 'arcade') arcade.focus(name === 'arcade')
    if (active === 'work') screen(null)
    active = name
    drag = null
    controls.enabled = false
    const end = pose(name)
    if (displays[name]?.element) projected = name
    const start = { eye: camera.position.clone(), target: controls.target.clone(), slide: shift, rise: lift, fov: camera.fov }
    // Clear residual drag inertia so it cannot rotate the camera after a reset.
    controls.enableDamping = false
    controls.update()
    controls.enableDamping = !reduced
    jumpTo(start)
    travel = { start, end, progress: 0 }
    requestFrame()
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
    applyLens(T.MathUtils.lerp(start.fov, end.fov, k))
    if (u >= 1) {
      travel = null
      controls.enabled = !active
      alignScreen()
    }
  }
  function aim(e) {
    const rect = canvas.getBoundingClientRect()
    mouse.set(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2)
    ray.setFromCamera(mouse, camera)
  }
  function pick(e, ripple = false) {
    if (displays[active]) return null
    aim(e)
    // Only the first visible surface (or an intentional hit area) can be selected.
    const hits = ray.intersectObjects(surfaces, false)
    for (const { object, uv } of hits) {
      if (object === menu.plane && object.visible) return menu.pick(uv)
      if (ripple && object === monitors.work) cover.ripple(uv)
      // A nested target (the straw) can belong to a hidden drink.
      let o = object, action
      while (o && o.visible) {
        if (!action) action = o.userData.action
        o = o.parent
      }
      if (o && !o.visible) continue
      if (action) return action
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
    if (active === 'arcade') return
    if (e.buttons || e.pointerType === 'touch') return
    pointer = { clientX: e.clientX, clientY: e.clientY }
    pendingHover = true
    if (reduced && !displays[active]) requestFrame()
  }
  function refreshHover(moved = false) {
    if (!pointer) return
    labelAt(pick(pointer, moved))
    if (hovered) point('cursor', pointer.clientX, pointer.clientY)
  }
  function up(e) {
    const from = drag
    drag = null
    if (!from || e.pointerId !== from.id || travel || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6)
      return
    if (active === 'arcade') {
      aim(e)
      arcade.tap(ray)
      return
    }
    const action = pick(e)
    if (isDisabled(action)) {
      if (e.pointerType === 'mouse') move(e)
      return
    }
    if (action === 'mouse') {
      desktopMouse.nudge()
      requestFrame()
    } else if (action === 'drink' || action === 'straw') {
      if (action === 'straw') {
        drinks.bendStraw()
        requestFrame()
      } else select(action)
      if (e.pointerType === 'mouse') move(e)
    } else if (action) select(action.floor || (action === 'catHead' ? 'cat' : action))
    else if (active) select('reset')
  }
  function cancel() {
    drag = null
    pointer = null
    pendingHover = false
    labelAt(null)
    requestFrame()
  }
  function steer(event) {
    if (active === 'arcade' && !travel) arcade.key(event)
  }
  function blur() {
    if (active === 'arcade') arcade.blur()
    cancel()
  }
  function requestFrame() {
    if (raf === null && !disposed && !document.hidden) raf = requestAnimationFrame(loop)
  }
  function stop() {
    cancelAnimationFrame(raf)
    raf = null
    clearTimeout(settleTimer)
    interactive = false
    last = 0
  }
  function loop(now) {
    raf = null
    if (disposed || document.hidden) return
    const changing = travel || goal !== value || moving || drag || pendingHover || arcade.moving || drinks.moving || hovered === 'catHead'
    if (now - drawn < (changing ? 1000 / 65 : 1000 / 31)) return requestFrame()
    updateResolution(now)
    const cameraMoved = moving
    moving = false
    drawn = now
    const dt = last ? Math.min((now - last) * 0.001, 0.09) : 1 / 60
    last = now
    time += dt
    const inTransit = !!travel
    moveCamera(dt)
    if (active === 'arcade' && !travel) arcade.update(dt)
    value += T.MathUtils.clamp(goal - value, -dt * 1.35, dt * 1.35)
    const k = value * value * (3 - 2 * value)
    camera.updateMatrixWorld()
    if (inTransit || cameraMoved || moving) projectPanel()
    cover.update(dt, active === 'work', reduced, darkMonitor)
    const moved = pendingHover
    if (desktopMouse.update(reduced ? 1 : dt) && pointer) pendingHover = true
    if (drinks.moving) {
      drinks.update(reduced ? 1 : dt)
      renderer.shadowMap.needsUpdate = true
      if (!drinks.moving && pointer) pendingHover = true
    }
    if (pendingHover && !travel) refreshHover(moved)
    pendingHover = false
    const wasReady = cat.ready
    const animating = cat.update(dt, hovered === 'catHead', active === 'cat')
    // A stationary cursor can end up over a different object after waking
    // or zooming in. Recheck once when the pose or camera settles.
    if (!travel && (inTransit || (!wasReady && cat.ready))) {
      root.updateMatrixWorld()
      refreshHover()
    }
    kit.frame(reduced ? 0 : time, k, hovered === 'catHead' ? 'cat' : hovered || active)
    if (effects) effects.render(scene, k)
    else renderer.render(scene, camera)
    screenBar.dial.getWorldPosition(clip).project(camera)
    point('lamp', ((clip.x + 1) * width) / 2, ((1 - clip.y) * height) / 2)
    if (staticDisplay && !travel && goal === value) return
    // With reduced motion the clock, pointer and controls wake a still scene on demand.
    if (!reduced || animating || travel || moving || arcade.moving || cover.moving) requestFrame()
  }
  function visibility() {
    if (active === 'arcade') arcade.blur()
    stop()
    requestFrame()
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
  window.addEventListener('keydown', steer)
  window.addEventListener('keyup', steer)
  window.addEventListener('blur', blur)
  document.addEventListener('visibilitychange', visibility)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  visibility()
  return {
    focus,
    arcadeInput: arcade.input,
    highlightFloorLink: menu.highlight,
    setMonitorDark(dark) {
      darkMonitor = dark
      requestFrame()
    },
    nextDrink() {
      requestFrame()
      return drinks.next()
    },
    setOutside(outside) {
      if (setOutside(outside)) requestFrame()
    },
    setWarm(isWarm) {
      goal = isWarm ? 1 : 0
      if (reduced) value = goal
      labelAt(null)
      requestFrame()
    },
    setScreenBar(on) {
      screenBar.setEnabled(on)
      requestFrame()
    },
    dispose() {
      if (disposed) return
      disposed = true
      stop()
      observer.disconnect()
      host.removeEventListener('pointerup', up)
      window.removeEventListener('keydown', steer)
      window.removeEventListener('keyup', steer)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
      Object.entries(listeners).forEach(([event, fn]) => canvas.removeEventListener(event, fn))
      cat.dispose()
      controls.dispose()
      key.shadow.map?.dispose()
      indirect?.dispose()
      kit.dispose()
      effects?.dispose()
      environment.dispose()
      renderer.dispose()
    },
  }
}
