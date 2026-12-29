import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { batch } from './kit'
import { createDrinks } from './drinks'
import { createTabletPreview } from './tabletPreview'
import { createPortfolioCover } from './portfolioCover'

function wire(s, parent, material, points, radius = 0.016, steps = 24) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return s.mesh(parent, new THREE.TubeGeometry(path, steps, radius, 7), material)
}

// Reflected strip lights on the bevels, with a softer lobe on the curved enamel.
function polished(s, material, strength) {
  const warmth = { value: 0 }
  s.transition((k) => {
    warmth.value = k
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.warmth = warmth
    shader.uniforms.polish = { value: strength }
    // Sample one continuous cut of walnut through all faces. In particular,
    // the narrow front edge needs far fewer growth rings than the tabletop.
    if (material.bumpMap) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        'vUv = .5 + vec2(.13*position.x + .026*position.z, .73*position.y - .31*position.z);'
      )
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
         roughnessFactor += .13 - .28 * texelColor.r;`
      )
    }
    shader.fragmentShader =
      'uniform float polish, warmth;\n' +
      shader.fragmentShader.replace(
        '#include <output_fragment>',
        `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = reflect(-eye, normal);
      float rim = pow(1.0 - saturate(dot(eye,normal)), 3.1);
      float side = smoothstep(-.53,.31,normal.x + .48*normal.y);
      vec3 lamps = mix(vec3(.99,.006,.29), vec3(.005,.72,1.),side);
      lamps = mix(lamps, mix(vec3(1.,.48,.2),vec3(.46,.58,1.),side),warmth);
      float strip = pow(saturate(dot(ray,normalize(vec3(-.76,.46,.21)))), 20.);
      float pin = pow(saturate(dot(ray,normalize(vec3(.47,.85,-.64)))), 56.);
      float sheen = pow(saturate(dot(ray,normalize(vec3(.08,.62,.89)))), 10.);
      vec3 key = mix(vec3(.31,.025,.11),vec3(.65,.33,.11),warmth);
      outgoingLight += polish * (lamps*rim + key*strip + vec3(.19,.43,.56)*pin + vec3(.14,.068,.05)*sheen);
      #include <output_fragment>
    `
      )
  }
  return material
}

const armZ = -1.42
const grommetZ = armZ - 0.31
const codeStandX = 0.51
const codeGrommetX = codeStandX + 0.24

function addMonitors(s, graphite, edge) {
  const { root, group, box, cyl, mesh, basic, shadow, hit } = s
  const monitors = {}
  const sockets = {}
  const bezel = polished(s, s.mat('#171328', '#1d1d25', { metalness: 0.57, roughness: 0.25 }), 0.23)
  const faceZ = 0.056
  function display(name, x, y, w, h, angle, reach) {
    const screen = group(root, x, y, armZ + reach)
    screen.rotation.y = angle
    hit(screen, name)
    box(screen, edge, w, h, 0.09, 0, 0, 0, 0.043)
    box(screen, bezel, w - 0.015, h - 0.015, 0.072, 0, 0, 0.018, 0.033)
    const rearHeight = h * 0.62
    box(screen, graphite, w * 0.62, rearHeight, 0.076, 0, 0, -0.065, 0.034)
    sockets[name] = group(screen, name === 'work' ? -0.641 : -0.142, -rearHeight / 2, -0.074)
    const plane = new THREE.PlaneGeometry(w - 0.1, h - 0.113)
    // A depth-tested cutout reveals the live terminal behind the canvas.
    const surface = name === 'work' ? basic('#f5f5f5', '#ececec') : new THREE.ShaderMaterial({
      blending: THREE.NoBlending,
      fragmentShader: 'void main() { gl_FragColor = vec4(0.); }',
    })
    const panel = mesh(screen, plane, surface, 0, 0.006, faceZ)
    panel.castShadow = false
    monitors[name] = panel
    box(screen, basic('#78fdff', '#ffedad'), 0.029, 0.008, 0.005, w / 2 - 0.084, -h / 2 + 0.032, 0.054)

    const standX = name === 'work' ? -1.59 : codeStandX
    const stand = group(root, standX, 1.72, armZ)
    shadow(stand, 0, 0.003, 0, 0.73, 0.62)
    cyl(stand, graphite, 0.185, 0.208, 0.06, 0, 0.03, 0)
    cyl(stand, edge, 0.074, 0.079, 0.31, 0, 0.2, 0)
    cyl(stand, graphite, 0.113, 0.128, 0.123, 0, 0.112, 0)
    cyl(stand, basic('#518ca6', '#eaa15c'), 0.12, 0.12, 0.017, 0, 0.164, 0)
    const length = x - standX
    const lift = 0.82
    const mountDepth = reach - 0.045
    const cableX = name === 'work' ? length + 0.18 : codeGrommetX - standX
    cyl(stand, edge, 0.104, 0.104, 0.018, cableX, 0.01, grommetZ - armZ)
    cyl(stand, graphite, 0.081, 0.081, 0.021, cableX, 0.011, grommetZ - armZ)
    if (name === 'work') {
      wire(s, stand, graphite, [
        [length, 1.15, 0.13],
        [length + 0.08, 0.78, -0.035],
        [cableX + 0.06, 0.43, -0.22],
        [cableX, 0.105, -0.31],
        [cableX, 0, -0.31],
      ], 0.021)
    } else {
      // Both cables follow the rear face of the arm, clear of the pivot bolts.
      const channel = [
        [0.015, 0.16, -0.15],
        [0.02, 0.346, -0.12],
        [length * 0.42, 0.33 + lift * 0.42, -0.087],
        [length * 0.7, 0.33 + lift * 0.7, -0.087],
      ]
      stand.updateWorldMatrix(true, false)
      sockets.channel = channel.map((point) => stand.localToWorld(new THREE.Vector3(...point)))
      wire(s, stand, graphite, [
        [cableX, 0, -0.31], [cableX - 0.08, 0.058, -0.26],
        ...channel.map(([dx, dy, dz]) => [dx + 0.043, dy, dz]),
        [length - 0.06, 1.025, -0.04], [length + 0.1, 1.015, 0.04],
        [length + 0.11, 1.015, mountDepth],
      ], 0.016)
    }
    s.rod(stand, edge, [0, 0.19, 0], [length * 0.63, 0.765, 0], 0.033)
    s.rod(stand, graphite, [0, 0.19, 0], [length * 0.33, 0.489, 0], 0.047)
    box(
      stand,
      graphite,
      Math.hypot(length, lift),
      0.14,
      0.1,
      length / 2,
      0.33 + lift / 2,
      0,
      0.022
    ).rotation.z = Math.atan2(lift, length)
    for (const [px, py] of [
      [0, 0.33],
      [length, 0.33 + lift],
    ]) {
      cyl(stand, edge, 0.091, 0.091, 0.15, px, py, 0).rotation.x = Math.PI / 2
      cyl(stand, graphite, 0.038, 0.038, 0.17, px, py, 0).rotation.x = Math.PI / 2
    }
    box(stand, graphite, 0.103, 0.1, mountDepth + 0.025, length, 0.33 + lift, (mountDepth - 0.025) / 2)
  }
  // Match depth at the adjacent bezels while turning the outer edge toward the viewer.
  const mainAngle = -0.025
  const codeAngle = mainAngle - THREE.MathUtils.degToRad(18)
  const mainWidth = 2.51, codeWidth = 0.94
  const mainReach = 0.35
  const seamZ = mainReach + faceZ * Math.cos(mainAngle) - mainWidth / 2 * Math.sin(mainAngle)
  const codeReach = seamZ - faceZ * Math.cos(codeAngle) - codeWidth / 2 * Math.sin(codeAngle)
  display('work', -0.46, 2.94, mainWidth, 1.45, mainAngle, mainReach)
  display('play', 1.32, 2.95, codeWidth, 1.63, codeAngle, codeReach)
  addMacStudio(s, sockets, graphite)
  return { monitors, cover: createPortfolioCover(s, monitors.work) }
}

function roundedOutline(w, h, radius) {
  const shape = new THREE.Shape()
  for (let i = 0; i < 4; i++) {
    const x = (i === 0 || i === 3 ? 1 : -1) * (w / 2 - radius)
    const y = (i < 2 ? 1 : -1) * (h / 2 - radius)
    shape.absarc(x, y, radius, i * Math.PI / 2, (i + 1) * Math.PI / 2)
  }
  return shape
}

function addMacBase(s, mac, silver, black, height) {
  // Tile staggered vents around the sloped intake so they filter down at room scale.
  const vents = s.texture(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#171820'
    for (let row = 0; row < 8; row++) {
      for (let x = (row % 2) * 8; x <= w; x += 16) {
        ctx.beginPath()
        ctx.arc(x, row * 16 + 8, 5.6, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  })
  vents.wrapS = THREE.RepeatWrapping
  vents.repeat.x = 40
  const intake = s.mat('#c6ccdc', '#e0e1e4', { map: vents, metalness: 0.4, roughness: 0.48 })
  const rim = 0.004
  const radius = 0.319
  const grille = new THREE.CylinderGeometry(0.366, radius, height - rim, 96, 1, true)
  s.mesh(mac, grille, intake, 0, (height + rim) / 2, 0)
  s.mesh(mac, new THREE.CircleGeometry(radius, 96).rotateX(Math.PI / 2), silver, 0, rim, 0)

  // Only the rubber ring touches the desk. The centre plate sits just above it.
  const ring = [[0.284, rim], [0.286, 0], [0.314, 0], [0.316, rim]]
  s.mesh(mac, new THREE.LatheGeometry(ring.map(([r, y]) => new THREE.Vector2(r, y)), 96), black)
}

function addMacStudio(s, sockets, graphite) {
  const { box, mesh } = s
  const main = sockets.work.parent.position
  const mac = s.group(s.root, main.x, 1.72, -0.99)
  mac.scale.setScalar(0.74)
  mac.name = 'Mac Studio'
  const silver = polished(s, s.mat('#c6ccdc', '#e0e1e4', { metalness: 0.48, roughness: 0.36 }), 0.12)
  const black = s.mat('#080910', '#101017', { roughness: 0.55 })
  const half = 0.42
  const top = 0.402
  const foot = 0.034
  s.shadow(mac, 0, 0.001, 0, 1.38, 1.38, 0.92)
  addMacBase(s, mac, silver, black, foot)

  // The aluminium shell has a broad radius in plan and a much finer lip at the top.
  const bevel = 0.006
  const side = 2 * (half - bevel)
  const shell = new THREE.ExtrudeGeometry(roundedOutline(side, side, 0.115), {
    depth: top - foot - 2 * bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 12,
  })
  mesh(mac, shell.rotateX(-Math.PI / 2), silver, 0, foot + bevel, 0)

  // Inlaid mark, with the leaf pointing towards the back of the desk.
  const apple = new THREE.Shape()
  apple.moveTo(0, 0.076)
  apple.bezierCurveTo(-0.095, 0.128, -0.155, 0.016, -0.078, -0.095)
  apple.bezierCurveTo(-0.045, -0.143, -0.032, -0.108, 0, -0.108)
  apple.bezierCurveTo(0.039, -0.108, 0.056, -0.148, 0.104, -0.039)
  apple.bezierCurveTo(0.058, -0.018, 0.057, 0.037, 0.096, 0.059)
  apple.bezierCurveTo(0.066, 0.102, 0.029, 0.088, 0, 0.076)
  const leaf = new THREE.Shape()
  leaf.moveTo(0, 0.092)
  leaf.bezierCurveTo(0, 0.126, 0.026, 0.151, 0.057, 0.155)
  leaf.bezierCurveTo(0.058, 0.123, 0.034, 0.092, 0, 0.092)
  const mark = new THREE.ShapeGeometry([apple, leaf], 10).rotateX(-Math.PI / 2)
  mesh(mac, mark, black, 0, top + 0.001, 0.016)

  const portY = 0.135
  for (const x of [-0.254, -0.188]) box(mac, black, 0.016, 0.044, 0.015, x, portY, half - 0.004, 0.007)
  box(mac, black, 0.125, 0.012, 0.011, -0.055, portY, half - 0.003, 0.005)
  s.ball(mac, s.basic('#fffef2'), 0.008, 0.008, 0.004, 0.26, portY, half)

  // Anchor the two plugs to the underside of each monitor's rear housing.
  mac.updateWorldMatrix(true, false)
  function connect(socket, portX, bends) {
    const end = mac.worldToLocal(socket.getWorldPosition(new THREE.Vector3()))
    box(mac, graphite, 0.056, 0.034, 0.084, portX, 0.205, -half - 0.04, 0.007)
    box(mac, graphite, 0.053, 0.081, 0.035, end.x, end.y - 0.039, end.z, 0.006).rotation.y = socket.parent.rotation.y
    wire(s, mac, black, [
      [portX, 0.205, -half - 0.075],
      [portX, 0.205, -half - 0.13],
      ...bends,
      [end.x, end.y - 0.15, end.z],
      [end.x, end.y - 0.075, end.z],
    ], 0.013, 36)
  }
  connect(sockets.work, -0.183, [
    [-0.34, 0.153, -0.647], [-0.69, 0.14, -0.59], [-0.84, 0.304, -0.44],
  ])
  connect(sockets.play, 0.165, [
    [0.34, 0.095, -0.81], [0.72, 0.03, -1.01], [1.04, 0.063, -1.015],
    ...sockets.channel.map((point) => mac.worldToLocal(point).toArray()),
    [2.25, 1.158, -0.573], [2.17, 0.834, -0.442],
  ])
  batch(s, mac)
}

function addScreenBar(s, monitor, graphite) {
  const { group, box, cyl, hit } = s
  const screen = monitor.parent
  const housing = polished(s, s.mat('#191a22', '#202126', { metalness: 0.52, roughness: 0.38 }), 0.11)
  const trim = s.mat('#090a0e', '#0d0d10', { roughness: 0.65 })
  const lens = s.basic('#fff')
  const bar = hit(group(screen, 0, 0.725, 0), 'bar')
  bar.name = 'Monitor light bar'

  // Padded saddle over the bezel, rear counterweight and hinged front arm.
  box(bar, trim, 0.265, 0.023, 0.111, 0, 0.009, 0, 0.006)
  box(bar, housing, 0.26, 0.041, 0.19, 0, 0.037, -0.014, 0.01)
  box(bar, trim, 0.25, 0.046, 0.018, 0, -0.008, 0.06, 0.005)
  box(bar, graphite, 0.225, 0.244, 0.068, 0, -0.091, -0.095, 0.014).rotation.x = 0.12
  box(bar, trim, 0.203, 0.069, 0.039, 0, -0.174, -0.062, 0.008)
  cyl(bar, housing, 0.043, 0.043, 0.276, 0, 0.033, -0.096).rotation.z = Math.PI / 2
  box(bar, housing, 0.202, 0.04, 0.237, 0, 0.069, 0.118, 0.009).rotation.x = -0.29
  const rail = group(bar, 0, 0.111, 0.248)
  cyl(rail, housing, 0.059, 0.059, 2.04, 0, 0, 0, 32).rotation.z = Math.PI / 2
  for (const sign of [-1, 1]) {
    cyl(rail, trim, 0.06, 0.06, 0.018, sign * 1.024, 0, 0, 32).rotation.z = Math.PI / 2
  }
  const diffuser = group(rail, 0, 0, 0)
  diffuser.rotation.x = -0.75
  box(diffuser, trim, 2.013, 0.018, 0.085, 0, -0.049, 0, 0.006)
  box(diffuser, lens, 1.976, 0.011, 0.066, 0, -0.062, 0, 0.004)
  batch(s, bar)

  // One downward light, independent of the room's warm/neon switch.
  const beam = new THREE.SpotLight(0xffffff, 0, 4.25, 0.78, 0.64, 2)
  beam.position.set(0, -0.08, 0.012)
  rail.add(beam)
  beam.target = group(s.root, screen.position.x, 1.72, 0.05)
  const cool = new THREE.Color('#dceaff').convertSRGBToLinear()
  const warm = new THREE.Color('#ffdfaa').convertSRGBToLinear()

  const controller = hit(group(s.root, 0.265, 1.72, -0.745), 'bar')
  controller.name = 'Light controller'
  const dial = group(controller)
  dial.scale.setScalar(0.88)
  s.shadow(dial, 0, 0.004, 0, 0.61, 0.56, 0.88)
  cyl(dial, trim, 0.159, 0.153, 0.019, 0, 0.01, 0, 40)
  cyl(dial, graphite, 0.168, 0.165, 0.036, 0, 0.035, 0, 40)
  cyl(dial, trim, 0.16, 0.16, 0.014, 0, 0.059, 0, 40)
  const knob = group(dial, 0, 0.066, 0)
  cyl(knob, housing, 0.164, 0.168, 0.126, 0, 0.063, 0, 48)
  cyl(knob, housing, 0.157, 0.164, 0.006, 0, 0.129, 0, 48)
  box(knob, lens, 0.012, 0.003, 0.047, 0, 0.132, 0.118)
  box(knob, lens, 0.012, 0.035, 0.005, 0, 0.107, 0.164)
  batch(s, knob)
  const pick = s.basic(0, 0, { transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  // Preserve the touch target as the visible dial gets smaller.
  cyl(controller, pick, 0.224, 0.224, 0.256, 0, 0.128, 0)
  box(bar, pick, 2.07, 0.19, 0.16, 0, 0.118, 0.248)

  let enabled = true
  let level = 1
  s.update((t, k, hover) => {
    const target = enabled ? 1 : 0
    level = t ? THREE.MathUtils.lerp(level, target, 0.24) : target
    beam.color.copy(cool).lerp(warm, k)
    beam.intensity = level * (2.85 + 1.75 * k)
    lens.color.copy(beam.color).multiplyScalar(0.085 + level * 3.1 + (hover === 'bar' ? 0.18 : 0))
    knob.rotation.y = THREE.MathUtils.lerp(-1.05, 0.52, level)
  })
  return { dial: controller, setEnabled(on) { enabled = on } }
}

// HHKB Professional US layout in key units, including the two bottom-row blockers.
const hhkbRows = [
  ['Esc', ...'1234567890-=\\`'],
  [['Tab', 1.5], ...'QWERTYUIOP[]', ['Delete', 1.5]],
  [['Control', 1.75], ..."ASDFGHJKL;'", ['Return', 2.25]],
  [['Shift', 2.25], ...'ZXCVBNM,./', ['Shift', 1.75], 'Fn'],
  [[null, 1.5], 'Alt', ['◇', 1.5], [' ', 6], ['◇', 1.5], 'Alt', [null, 2.5]],
]

function addKeyboard(s, graphite, edge) {
  const { root, group, box, shadow } = s
  const base = group(root, -0.46, 1.72, 0.117)
  const keyboard = group(base, 0, 0.019, 0)
  keyboard.name = 'HHKB Professional'
  keyboard.rotation.x = 0.08
  wire(s, base, graphite, [
    [-0.49, 0.09, -0.24],
    [-0.535, 0.026, -0.59],
    [-0.51, 0.022, -1.156],
    [-0.304, 0.022, -1.45],
    [0.18, 0.025, grommetZ - base.position.z],
  ], 0.012)

  shadow(base, 0, 0.002, 0, 2.1, 0.91, 0.91)
  box(keyboard, graphite, 1.46, 0.075, 0.555, 0, 0.04, 0, 0.021)
  box(keyboard, edge, 1.444, 0.025, 0.539, 0, 0.082, 0, 0.009)
  const pitch = 0.092
  box(keyboard, graphite, 15 * pitch + 0.01, 0.009, 5 * pitch + 0.01, 0, 0.094, 0)
  const key = new RoundedBoxGeometry(0.086, 0.056, 0.086, 1, 0.009)
  const pos = key.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const k = 0.92 - pos.getY(i) * 2.8
    pos.setXYZ(i, k * pos.getX(i), pos.getY(i), k * pos.getZ(i))
  }
  key.computeVertexNormals()

  const keys = []
  hhkbRows.forEach((row, r) => {
    let start = 0
    for (const item of row) {
      const [label, width] = Array.isArray(item) ? item : [item, 1]
      const x = (start + width / 2 - 7.5) * pitch
      const z = (r - 2) * pitch
      start += width
      if (label) keys.push({ label, width, x, z })
      else box(keyboard, edge, width * pitch, 0.023, 0.102, x, 0.103, z + 0.004, 0.004)
    }
  })
  const caps = new THREE.InstancedMesh(key, s.mat('#ffffff', '#ffffff', { roughness: 0.58 }), keys.length)
  const transform = new THREE.Matrix4()
  const color = new THREE.Color()
  keys.forEach(({ label, width, x, z }, i) => {
    const modifier = label.length > 1 || label === '◇'
    const fill = label === 'Esc' ? '#ff602b' : modifier ? '#918b9e' : '#f5f1e9'
    transform.makeScale((width * pitch - 0.006) / 0.086, 1, 1)
    transform.setPosition(x, 0.124, z)
    caps.setMatrixAt(i, transform)
    caps.setColorAt(i, color.set(fill).convertSRGBToLinear())
  })
  keyboard.add(caps)

  // One shared print for all key legends, aligned to the flat tops of the caps.
  const map = s.texture(960, 320, (ctx, w, h) => {
    ctx.translate(w / 2, h / 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const { label, width, x, z } of keys) {
      ctx.fillStyle = label === 'Esc' ? '#fff8ea' : '#302936'
      ctx.font = label.length > 1 ? 'bold 15px Arial' : 'bold 22px Arial'
      ctx.fillText(label, (x / pitch) * 64, (z / pitch) * 64, width * 44)
    }
  })
  const print = s.basic('#ffffff', '#ffffff', { map, transparent: true, depthWrite: false })
  const text = s.mesh(keyboard, new THREE.PlaneGeometry(15 * pitch, 5 * pitch), print, 0, 0.1523, 0)
  text.rotation.x = -Math.PI / 2
  batch(s, keyboard)
}

function addMouse(s, graphite, edge) {
  const mouse = s.group(s.root, 0.765, 1.72, 0.082)
  mouse.name = 'G502 HERO'
  mouse.rotation.y = 0.16
  mouse.scale.setScalar(0.00378)
  s.shadow(mouse, -4, 0.9, 0, 108, 172, 0.94)
  const rubber = s.mat('#090a11', '#0c0d14', { roughness: 0.88 })
  const finish = { roughness: 0.36, metalness: 0.24 }
  const shell = s.mat('#272733', '#2b2a32', finish)
  const blue = s.mat('#0068df', '#0786f5', { roughness: 0.3, emissive: 0x001536 })
  // Project the seam and badge in the same local coordinates as the housing.
  const palm = s.mat('#393848', '#3b3941', {
    ...finish,
    map: s.texture(256, 256, (ctx) => {
      ctx.scale(3.2, 3.2)
      ctx.translate(40, 10)
      ctx.fillStyle = '#fff'
      ctx.fillRect(-40, -10, 80, 80)
      ctx.beginPath()
      ctx.moveTo(-29, 9)
      ctx.bezierCurveTo(-27, 32, -22, 30, -2, 37)
      ctx.bezierCurveTo(3, 38, 1, 45, 3, 69)
      ctx.lineTo(-40, 69)
      ctx.lineTo(-40, 9)
      ctx.fillStyle = '#b9b9bf'
      ctx.fill()
      ctx.strokeStyle = '#24242e'
      ctx.lineWidth = 2.8
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(25, -3)
      ctx.lineTo(24, 17)
      ctx.lineTo(35, 30)
      ctx.stroke()
    }),
    emissive: 0x289aff,
    emissiveMap: s.texture(256, 256, (ctx) => {
      ctx.scale(3.2, 3.2)
      ctx.translate(40 - 13, 10 + 18)
      ctx.strokeStyle = '#fff'
      ctx.lineCap = ctx.lineJoin = 'round'
      ctx.lineWidth = 2.9
      ctx.beginPath()
      ctx.moveTo(5, -5.5)
      ctx.lineTo(0, -5.5)
      ctx.arc(0, 0, 5.5, -Math.PI / 2, -1.5 * Math.PI, true)
      ctx.moveTo(0, 0)
      ctx.lineTo(5.5, 0)
      ctx.lineTo(5.5, 5.5)
      ctx.stroke()
    }),
  })

  // Cross sections from nose to heel: depth, lateral centre, half-width, crown height.
  function housing(material, sections, floor, angledFront = false) {
    const vertices = []
    const faces = []
    const uvs = []
    const round = (v) => Math.sign(v) * Math.abs(v) ** 0.68
    const ring = 16
    sections.forEach(([depth, x, width, top], i) => {
      for (let j = 0; j < ring; j++) {
        const angle = (j * Math.PI * 2) / ring
        const y = Math.sin(angle)
        const px = x + width * round(Math.cos(angle))
        // The two main buttons end on different diagonals across the palm rest.
        const z = angledFront && !i ? depth + Math.abs(px - 7) * (px < 7 ? 0.45 : 0.22) : depth
        uvs.push((px + 40) / 80, 1 - (z + 10) / 80)
        vertices.push(px, floor + (top - floor) * (1 + round(y)) / 2, z)
        if (i) {
          const a = (i - 1) * ring + j
          const b = (i - 1) * ring + ((j + 1) % ring)
          faces.push(a, b, a + ring, b, b + ring, a + ring)
        }
      }
    })
    const end = (sections.length - 1) * ring
    for (let j = 1; j < ring - 1; j++) faces.push(0, j + 1, j, end, end + j, end + j + 1)
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geometry.setIndex(faces)
    geometry.computeVertexNormals()
    s.mesh(mouse, geometry, material)
  }
  housing(rubber, [
    [-56, 0, 19, 13], [-51, 0, 25, 17], [-31, -2, 32, 23], [-10, -1, 31, 29],
    [9, 0, 31, 33], [26, 0, 32, 31], [43, 1, 29, 22], [58, 2, 18, 12], [63, 3, 8, 7],
  ], 0)
  housing(palm, [
    [-3, -1, 28, 36], [16, 0, 30, 40], [25, 0, 32, 39.5], [34, 2, 32, 37],
    [45, 3, 29, 32], [54, 3, 24, 25], [61, 3, 17, 16], [65, 3, 7, 8],
  ], 5, true)

  // Angular thumb ledge and independent click plates sloping down to the nose.
  function panel(material, points, height, thickness, slope = 0) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)))
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness, bevelSize: 0.65, bevelThickness: 0.65, bevelSegments: 1,
    })
    geo.rotateX(-Math.PI / 2)
    const positions = geo.attributes.position
    for (let i = 0; i < positions.count; i++) {
      positions.setY(i, positions.getY(i) + slope * positions.getZ(i))
    }
    geo.computeVertexNormals()
    s.mesh(mouse, geo, material, 0, height, 0)
  }
  // The lower edge of the thumb rest is blue, with a raised rubber grip above it.
  panel(blue, [[-31, -8], [-39, -2], [-41, 20], [-39, 26], [-27, 26]], 0.9, 2.5)
  panel(shell, [[-28, -16], [-37, 2], [-38, 24], [-20, 48], [-14, 15]], 2.2, 3)
  panel(rubber, [[-26, -22], [-34, 0], [-37, 23], [-24, 40], [-18, 17]], 4, 5)

  // Split nose with the longest points facing inward, flanking the recessed wheel.
  panel(graphite, [[-25, -51], [-6, -55], [20, -52], [28, -6], [6, 1], [-28, 12]], 26, 6, 0.32)
  panel(shell, [[-24, -54], [-7, -63], [-6, -28], [-5, -7], [-23, 2], [-26, -12]], 31, 4, 0.355)
  panel(shell, [[4, -65], [21, -54], [26, -34], [26, -4], [8, -11], [7, -41]], 31, 4, 0.355)
  panel(rubber, [[-5, -54], [4, -54], [7, -5], [-3, -1]], 28, 5, 0.34)
  panel(graphite, [[-25, -53], [-25, -35], [-34, -33]], 29, 4, 0.35)
  panel(graphite, [[-34, -30], [-25, -33], [-27, -15], [-30, -13]], 29, 4, 0.35)
  panel(shell, [[-33, -22], [-23, 3], [-28, 7]], 25, 4, 0.34)

  s.box(mouse, rubber, 9, 4, 21, 0, 20, -37, 1).rotation.x = -0.33
  s.cyl(mouse, edge, 10, 10, 6.5, 0, 18, -37, 24).rotation.z = Math.PI / 2
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.34
    s.box(mouse, rubber, 6, 0.7, 1, 0, 18 + 10 * Math.cos(a), -37 + 10 * Math.sin(a)).rotation.x = a
  }
  for (const z of [-20, -10]) s.box(mouse, graphite, 7, 3, 7, 1, 34 + z * 0.34, z, 0.6).rotation.x = -0.33
  for (const z of [-12, 6]) s.box(mouse, graphite, 6, 6, 16, -30, 22, z, 1).rotation.x = -0.15
  s.box(mouse, graphite, 5, 12, 14, -32, 13, -21, 1).rotation.x = 0.48
  s.cyl(mouse, rubber, 2.6, 2.6, 12, 0, 7, -59, 10).rotation.x = Math.PI / 2
  batch(s, mouse)
  // The shadow map is baked once. Only the contact shadow travels with the mouse.
  mouse.traverse((part) => { part.castShadow = false })
  s.hit(mouse, 'mouse')
  s.box(mouse, s.basic(0, 0, { visible: false }), 94, 52, 146, -4, 26, 0)
  return mouseMotion(s, mouse, rubber)
}

function mouseMotion(s, mouse, rubber) {
  const home = mouse.position.clone()
  const start = home.clone()
  const end = home.clone()
  mouse.updateMatrix()
  const plug = new THREE.Vector3(0, 7, -64).applyMatrix4(mouse.matrix)
  const cable = wire(s, s.root, rubber, [
    plug.toArray(), [0.73, 1.734, -0.39], [0.83, 1.734, -0.78],
    [0.86, 1.734, -1.34], [codeGrommetX + 0.04, 1.74, grommetZ],
  ], 0.008)
  cable.castShadow = false
  cable.raycast = () => {}
  const { position } = cable.geometry.attributes
  const { tubularSegments, radialSegments } = cable.geometry.parameters
  const rest = position.clone()
  position.setUsage(THREE.DynamicDrawUsage)
  cable.geometry.computeBoundingSphere()
  cable.geometry.boundingSphere.radius += 0.6

  // Reverse the step near an edge rather than accumulating at the boundary.
  function step(from, low, high, size) {
    const delta = Math.random() < 0.5 ? size : -size
    return from + delta < low || from + delta > high ? from - delta : from + delta
  }
  let progress = 1
  return {
    nudge() {
      start.copy(mouse.position)
      end.x = step(start.x, 0.56, 1.22, 0.16 + Math.random() * 0.16)
      end.z = step(start.z, -0.27, 0.27, 0.12 + Math.random() * 0.13)
      progress = 0
    },
    update(dt) {
      if (progress === 1) return false
      progress = Math.min(1, progress + dt / 0.42)
      mouse.position.lerpVectors(start, end, THREE.MathUtils.smootherstep(progress, 0, 1))
      mouse.updateWorldMatrix(true, true)
      // Bend only the loose end of the wire. The far end stays in the desk grommet.
      for (let i = 0; i <= tubularSegments; i++) {
        const weight = 1 - THREE.MathUtils.smoothstep(i / tubularSegments, 0, 0.74)
        const dx = (mouse.position.x - home.x) * weight
        const dz = (mouse.position.z - home.z) * weight
        for (let j = 0; j <= radialSegments; j++) {
          const n = i * (radialSegments + 1) + j
          position.setXYZ(n, rest.getX(n) + dx, rest.getY(n), rest.getZ(n) + dz)
        }
      }
      position.needsUpdate = true
      return true
    },
  }
}

function sketch(ctx) {
  ctx.strokeStyle = '#503936'
  ctx.lineWidth = 1.6
  for (let i = 0; i < 12; i++) {
    ctx.beginPath()
    ctx.ellipse(147, 139, 93, 53, i * 0.14, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    for (let corner = 0; corner < 7; corner++) {
      const angle = Math.PI * (corner / 3 + 0.1667)
      ctx.lineTo(442 + 78 * Math.cos(angle), 111 + i * 27 + 76 * Math.sin(angle))
    }
    ctx.stroke()
  }
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(288, 0)
  ctx.lineTo(288, 280)
  ctx.stroke()
  for (let i = 0; i < 24; i++) ctx.fillRect(273, 4 + 11.5 * i, 30, 6)
}

function latteArt(ctx) {
  ctx.translate(128, 128)
  const crema = ctx.createRadialGradient(0, 0, 0, 0, 0, 128)
  crema.addColorStop(0, '#9e5228')
  crema.addColorStop(0.78, '#b96830')
  crema.addColorStop(0.93, '#e3a35d')
  crema.addColorStop(1, '#633017')
  ctx.fillStyle = crema
  ctx.fillRect(-128, -128, 256, 256)

  // A heart at the tip, paired milk folds and a narrow pull through the centre.
  ctx.fillStyle = '#fff6d9'
  ctx.fill(new Path2D('M0 -37 C-88 -84 -29 -116 0 -88 C29 -116 88 -84 0 -37'))
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.scale(side, 1)
    for (const [y, width] of [[-8, 66], [23, 84], [53, 88], [80, 74]]) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.bezierCurveTo(width * 0.72, y - 3, width, y - 32, width, y - 60)
      ctx.bezierCurveTo(width * 0.72, y - 35, 8, y - 41, 0, y)
      ctx.fill()
    }
    ctx.restore()
  }
  ctx.fill(new Path2D('M-4 -58 Q-9 37 0 107 Q9 37 4 -58Z'))
}

function coffeeSteam(s, cup) {
  // A single translucent surface stays upright over the cup as the camera orbits.
  const steam = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, warmth: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord = uv;
        vec4 center = modelViewMatrix * vec4(0., position.y, 0., 1.);
        center.x += position.x;
        gl_Position = projectionMatrix * center;
      }
    `,
    fragmentShader: `
      varying vec2 coord;
      uniform float time, warmth;
      float wisp(float origin, float phase, float speed) {
        float h = coord.y;
        float rise = 10. * h - time * speed + phase;
        float curl = sin(rise) + .42 * sin(1.73 * rise + phase + time * .42);
        float x = coord.x - .5 - origin - (.024 + .09 * h) * curl;
        float width = .029 + .078 * h + .01 * sin(1.6 * rise);
        return exp(-x*x/(width*width)) * (.72 + .28 * sin(rise * 1.27));
      }
      void main() {
        float mist = wisp(-.10, 0., 2.4) + .84 * wisp(.073, 2.1, 2.8) + .5 * wisp(.01, 4.6, 2.1);
        float fade = smoothstep(0., .09, coord.y) * (1. - smoothstep(.18, 1., coord.y));
        gl_FragColor = vec4(mix(vec3(.69,.84,1.), vec3(1.,.93,.82), warmth), min(.45, mist * .34) * fade);
        #include <encodings_fragment>
      }
    `,
  })
  const vapor = s.mesh(cup, new THREE.PlaneGeometry(0.54, 0.68), steam, 0, 0.277 + 0.34, 0)
  vapor.raycast = () => {}
  s.update((t, k) => {
    steam.uniforms.time.value = t
    steam.uniforms.warmth.value = k
  })
}

function addIPad(s, desk, graphite, edge, map) {
  const { group, mesh, box, cyl } = s
  const stand = s.hit(group(desk, -2.53, 0, -0.92), 'ipad')
  stand.name = 'iPad Pro stand'
  stand.rotation.y = 0.24
  const silver = s.mat('#969fb7', '#c4c6ce', { metalness: 0.48, roughness: 0.34 })
  const glass = s.mat('#080911', '#0b0c11', { roughness: 0.18 })
  s.shadow(stand, 0, 0.003, -0.04, 1.27, 1.03, 0.83)
  box(stand, graphite, 0.67, 0.012, 0.51, 0, 0.006, -0.04, 0.005)
  box(stand, silver, 0.71, 0.034, 0.55, 0, 0.028, -0.04, 0.016)
  box(stand, silver, 0.21, 0.61, 0.068, 0, 0.33, -0.16, 0.015).rotation.x = 0.22
  cyl(stand, edge, 0.059, 0.059, 0.245, 0, 0.62, -0.095).rotation.z = Math.PI / 2
  const tablet = group(stand, 0, 0.65, 0)
  tablet.name = 'iPad Pro'
  tablet.rotation.x = -0.34
  box(tablet, silver, 0.51, 0.37, 0.037, 0, 0, -0.045, 0.018)
  box(tablet, graphite, 0.48, 0.34, 0.013, 0, 0, -0.021, 0.006)

  // The corner radius of the display is wider than the entire aluminium body is thick.
  const shell = new THREE.ExtrudeGeometry(roundedOutline(1.19, 0.91, 0.064), {
    depth: 0.025, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 5,
  })
  mesh(tablet, shell, silver, 0, 0, -0.0125)
  mesh(tablet, new THREE.ShapeGeometry(roundedOutline(1.185, 0.905, 0.062), 5), glass, 0, 0, 0.016)
  const display = new THREE.ShapeGeometry(roundedOutline(1.1, 0.82, 0.037), 5)
  const { uv, position } = display.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 1.1 + 0.5, position.getY(i) / 0.82 + 0.5)
  const panel = mesh(tablet, display, s.basic('#ffffff', '#ffffff', { map }), 0, 0, 0.017)
  cyl(tablet, edge, 0.009, 0.009, 0.002, 0, 0.432, 0.016).rotation.x = Math.PI / 2
  box(tablet, edge, 0.127, 0.127, 0.018, 0.493, 0.354, -0.022, 0.009)
  cyl(tablet, glass, 0.039, 0.039, 0.016, 0.502, 0.366, -0.033).rotation.x = Math.PI / 2
  for (const x of [0.303, 0.395]) box(tablet, edge, 0.072, 0.009, 0.016, x, 0.46, 0, 0.004)
  batch(s, stand)
  return panel
}

function addAccessories(s, graphite, edge, preview) {
  const { root, group, mesh, mat, basic, box, cyl, texture, shadow } = s
  const desk = group(root, 0, 1.72, 0)
  const coaster = s.hit(group(desk, -1.55, 0, -0.139), 'drink')
  const cup = group(coaster)
  const porcelain = polished(s, mat('#e6bcab', '#fff3d7', { roughness: 0.31 }), 0.21)
  cyl(cup, porcelain, 0.139, 0.127, 0.253, 0, 0.145, 0)
  mesh(cup, new THREE.TorusGeometry(0.132, 0.009, 8, 32), porcelain, 0, 0.271, 0).rotation.x = Math.PI / 2
  const latte = mat('#fff4e7', '#ffffff', { map: texture(256, 256, latteArt), roughness: 0.46 })
  cyl(cup, latte, 0.124, 0.124, 0.01, 0, 0.272, 0, 48).rotation.y = Math.PI / 2 - 0.28
  coffeeSteam(s, cup)
  mesh(cup, new THREE.TorusGeometry(0.077, 0.018, 8, 20), porcelain, 0.146, 0.154, 0).scale.y = 1.14
  const drinks = createDrinks(s, coaster, cup)

  const journal = group(desk, -2.42, 0, 0.152)
  journal.scale.set(1.15, 1, 1.26)
  journal.rotation.y = 0.115
  shadow(journal, 0, 0.002, 0, 1.68, 0.91)
  box(journal, graphite, 1.16, 0.026, 0.607, 0, 0.02, 0, 0.012)
  const paper = mat('#c5bfd1', '#dfd4be', { roughness: 0.87 })
  box(journal, paper, 1.113, 0.033, 0.587, 0, 0.047, 0, 0.012)
  const ink = basic('#3d2328', '#463837', {
    map: texture(576, 280, sketch),
    transparent: true,
    depthWrite: false,
  })
  const drawing = mesh(journal, new THREE.PlaneGeometry(1.104, 0.577), ink, 0, 0.065, 0)
  drawing.rotation.x = -Math.PI / 2
  drawing.castShadow = false

  const binding = new THREE.InstancedMesh(new THREE.TorusGeometry(0.042, 0.0065, 5, 12), edge, 16)
  const transform = new THREE.Matrix4()
  for (let i = 0; i < 16; i++) binding.setMatrixAt(i, transform.makeTranslation(0, 0.051, 0.035 * (i - 7.5)))
  journal.add(binding)
  s.rod(journal, graphite, [0.37, 0.083, 0.23], [0.57, 0.083, -0.145], 0.018)
  s.rod(journal, edge, [0.57, 0.083, -0.145], [0.593, 0.083, -0.184], 0.013)
  return { ipad: addIPad(s, desk, graphite, edge, preview), drinks }
}

function walnut(ctx, w, h) {
  ctx.fillStyle = '#e5c7af'
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < h * 2; i++) {
    const y = i / 2
    const ring = 0.5 + 0.5 * Math.sin(y * 0.28 + 1.34 * Math.cos(y * 0.076))
    const tone = 0.156 + 0.19 * ring ** 3 + 0.103 * Math.sin(i * 2.786) + 0.06 * Math.cos(y * 0.072)
    ctx.strokeStyle = i % 3 ? 'rgba(55,18,11,' + tone + ')' : 'rgba(255,242,214,.17)'
    ctx.lineWidth = 1.18 + 0.84 * Math.cos(i * 2.333)
    ctx.beginPath()
    for (let j = 0; j <= 60; j++) {
      const vein = 6.3 * Math.sin(j * 0.12 + y * 0.014) + 2.3 * Math.sin(j * 0.32 + y * 0.038)
      const knot = 13 * Math.exp(-((j - 13) ** 2 / 40 + (y - h * 0.66) ** 2 / 850)) * Math.sin(y * 0.159)
      ctx.lineTo((j * w) / 60, y + vein + knot + 0.64 * Math.sin(j * 1.2 + i * 0.41))
    }
    ctx.stroke()
  }
}

function addTable(s, graphite, edge) {
  const { root, mat, texture, group, shadow, rod, box, cyl } = s
  const grain = texture(1024, 384, walnut)
  const wood = polished(
    s,
    mat('#92564b', '#e8aa70', {
      map: grain,
      roughness: 0.456,
      bumpMap: grain,
      bumpScale: 0.00175,
    }),
    0.052
  )
  box(root, wood, 6.8, 0.245, 2.52, -0.4, 1.5975, -0.63, 0.044)
  box(root, graphite, 6.43, 0.089, 2.22, -0.4, 1.444, -0.63, 0.024)
  box(root, wood, 5.63, 0.161, 0.144, -0.4, 1.346, 0.25, 0.015)
  box(root, graphite, 5.7, 0.185, 0.365, -0.4, 1.286, -1.47, 0.021)
  box(root, edge, 6.57, 0.015, 0.012, -0.4, 1.526, 0.629, 0.005)
  const brass = polished(s, mat('#ad6046', '#f4b157', { metalness: 0.58, roughness: 0.32 }), 0.34)
  const footHeight = 0.102
  for (const side of [-1, 1]) {
    const x = -0.4 + side * 2.73
    box(root, graphite, 0.422, 0.165, 2.21, x, 1.343, -0.63, 0.019)
    box(root, edge, 0.41, 0.045, 2.23, x, 1.414, -0.63, 0.009)
    box(root, wood, 0.21, 0.128, 1.78, x + side * 0.076, 0.434, -0.63, 0.014)
    rod(root, edge, [x, 0.876, 0.246], [x - side * 0.633, 1.352, 0.246], 0.037)
    for (const z of [-1.506, 0.246]) {
      const leg = group(root, x, 0.704, z)
      leg.rotation.z = side * 0.195
      box(leg, wood, 1.327, 0.286, 0.32, 0, 0, 0, 0.027).rotation.z = Math.PI / 2
      box(leg, graphite, 0.305, 0.142, 0.336, 0, -0.586, 0, 0.021)
      box(leg, brass, 0.308, 0.035, 0.337, 0, -0.522, 0, 0.008)
      box(leg, graphite, 0.328, 0.212, 0.356, 0, 0.53, 0, 0.018)
      cyl(leg, brass, 0.044, 0.044, 0.029, 0, 0.53, 0.184, 8).rotation.x = Math.PI / 2
      // Keep the foot level on the floor below the angled leg.
      const footX = x + (leg.position.y - footHeight / 2) * Math.tan(leg.rotation.z)
      box(root, graphite, 0.34, footHeight, 0.358, footX, footHeight / 2, z, 0.012)
      shadow(root, footX, 0.007, z, 1.06, 0.9, 0.88)
    }
    for (const dx of [-0.11, 0.11]) {
      cyl(root, brass, 0.032, 0.032, 0.042, x + dx, 1.336, 0.481, 8).rotation.x = Math.PI / 2
    }
  }
  wire(
    s,
    root,
    graphite,
    [
      [0.23, 1.31, -1.47],
      [1.11, 0.848, -1.52],
      [2.25, 1.04, -1.465],
      [2.36, 1.34, -1.442],
    ],
    0.029
  )
  wire(
    s,
    root,
    graphite,
    [
      [-2.82, 1.37, -1.53],
      [-2.09, 0.923, -1.37],
      [-0.89, 1.305, -1.42],
    ],
    0.021
  )
  // Reflected colour stays on the tabletop, including during the mode fade.
  function reflection(x, y, z, w, d, tint, warm, opacity) {
    const m = s.basic(tint, warm, {
      map: s.spot,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity,
    })
    const plane = s.mesh(root, new THREE.PlaneGeometry(w, d), m, x, y, z)
    plane.rotation.x = -Math.PI / 2
    plane.raycast = () => {}
  }
  reflection(-0.54, 1.723, -0.59, 3.76, 2.24, '#af148a', '#f2a969', 0.14)
  reflection(1.64, 1.723, -0.63, 2.42, 2.4, '#079de8', '#dfb48a', 0.15)
}

export function createDesk(s, requestFrame) {
  const graphite = polished(s, s.mat('#211e2b', '#262434', { roughness: 0.36, metalness: 0.38 }), 0.091)
  const edge = polished(s, s.mat('#736c82', '#877f82', { roughness: 0.267, metalness: 0.64 }), 0.266)
  addTable(s, graphite, edge)
  const { monitors, cover } = addMonitors(s, graphite, edge)
  const screenBar = addScreenBar(s, monitors.work, graphite)
  addKeyboard(s, graphite, edge)
  const desktopMouse = addMouse(s, graphite, edge)
  const { ipad, drinks } = addAccessories(s, graphite, edge, createTabletPreview(s, requestFrame))
  return { monitors, cover, desktopMouse, screenBar, ipad, drinks }
}
