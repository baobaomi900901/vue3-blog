import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { batch, color } from './kit'
import { bookcaseAngle } from './layout'

function arcTube(s, parent, material, points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  return s.mesh(parent, new THREE.TubeGeometry(curve, points.length * 4, radius, 7), material)
}

// Keep the glass saturated at grazing angles and expose its brighter core
// head on.
function glass(s, edge, core, warm, power, warmCore = warm) {
  const lamp = s.basic(edge, warm)
  const filament = { value: color(core) }
  const bright = color(core).multiplyScalar(power)
  const dim = color(warmCore).multiplyScalar(1.4)
  s.transition((k) => {
    lamp.color.multiplyScalar(power + (1.4 - power) * k)
    filament.value.copy(bright).lerp(dim, k)
  })
  lamp.onBeforeCompile = (shader) => {
    shader.uniforms.filament = filament
    const varyings = 'varying vec3 glassNormal, glassView;\n'
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
       glassNormal = normalMatrix * normal;
       glassView = -mvPosition.xyz;`
      )
    shader.fragmentShader =
      varyings +
      'uniform vec3 filament;\n' +
      shader.fragmentShader.replace(
        '#include <output_fragment>',
        `float facing = dot(normalize(glassNormal), normalize(glassView));
       outgoingLight = mix(outgoingLight, filament, smoothstep(0.58, 0.96, facing));
       #include <output_fragment>`
      )
  }
  return lamp
}

// Batch positions are in furniture coordinates. Compute the local falloff
// there so it adheres to the trim and shaded recesses as the camera moves.
function arcadeSpill(s, material) {
  const warmth = { value: 0 }
  s.transition((k) => {
    warmth.value = k
  })
  const spill = `
    float dz = panel.z - 0.46 + (panel.y - 2.09) * 0.263;
    float border = max(abs(panel.x), abs(panel.y - 2.09)) - 0.55;
    float crt = 0.18 / (1. + 145. * (dz * dz + border * border));
    float foot = max(panelNormal.z, 0.) * exp(-6. * abs(panel.y - 0.09));
    float console = max(panelNormal.y, 0.) * exp(-8. * abs(panel.y - 1.51));
    float marquee = max(panelNormal.z, 0.) * exp(-12. * abs(panel.y - 2.87));
    vec3 rgb = vec3(0., 0.73, 1.) * (crt + 0.38 * foot + 0.043 * console);
    totalEmissiveRadiance += (rgb + vec3(0.25, 0., 0.082) * marquee) * (1. - lampWarmth);`
  material.customProgramCacheKey = () => 'arcade-spill'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lampWarmth = warmth
    const varyings = 'varying vec3 panel, panelNormal;\n'
    shader.vertexShader =
      varyings +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
       panel = position;
       panelNormal = normal;`
      )
    shader.fragmentShader =
      varyings +
      'uniform float lampWarmth;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n' + spill
      )
  }
}

// One texture atlas gives the spines different paper, ink and foil detailing.
function books(s, shelf) {
  const colors = [
    '#e76b47',
    '#eee0b9',
    '#5264b5',
    '#dd8d7d',
    '#342973',
    '#c83069',
    '#ecb260',
    '#292641',
    '#bca3e2',
    '#d15538',
    '#fff5d2',
    '#71669a',
  ]
  const titles = [
    'RGB',
    'OBJECTS',
    'MOTION',
    '03',
    'SYSTEM',
    'TYPE',
    'FORM',
    'LAYOUT',
    '01',
    'GRAPHIC',
    'LIGHT',
    'M',
  ]
  const atlas = s.texture(1536, 512, (ctx) => {
    colors.forEach((color, i) => {
      ctx.save()
      ctx.translate(i * 128, 0)
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 128, 512)
      const shade = ctx.createLinearGradient(0, 0, 128, 0)
      shade.addColorStop(0, '#0009')
      shade.addColorStop(0.12, '#fff3')
      shade.addColorStop(0.24, '#fff0')
      shade.addColorStop(0.88, '#0001')
      shade.addColorStop(1, '#0009')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, 128, 512)
      ctx.fillStyle = [1, 6, 8, 10].includes(i) ? '#25131fa8' : '#ffebe8d0'
      ctx.fillRect(52, 455, 24, 13)
      if (i % 3 === 0) {
        ctx.fillRect(8, 35, 112, 4)
        ctx.fillRect(8, 45, 112, 3)
      }
      ctx.translate(57, i % 3 === 0 ? 74 : 32)
      ctx.rotate(Math.PI / 2)
      ctx.font = 'bold 26px Arial'
      ctx.fillText(titles[i], 0, 0)
      ctx.restore()
    })
  })
  const cover = s.mat(0xbebceb, 0xfff9eb, { map: atlas, emissiveMap: atlas, roughness: 0.85 })
  const paper = s.mat(0xd69fce, 0xead2ac, { roughness: 0.9 })
  const binding = s.basic(0xee5ba8, 0xf5c183)
  let highlight = 0
  s.update((t, k, hover) => {
    highlight += ((hover === 'blog' ? 0.24 : 0) - highlight) * (t === 0 ? 1 : 0.16)
    cover.emissive.setScalar(highlight)
  })
  const row = (x, y, books) => {
    books.forEach(([w, h, color], i) => {
      const depth = 0.51 + 0.065 * Math.cos(i * 4 + color)
      const geo = new RoundedBoxGeometry(w - 0.009, h, depth, 1, 0.014)
      const uv = geo.attributes.uv
      for (let j = 0; j < uv.count; j++) {
        uv.setX(j, (color + 0.04 + 0.92 * uv.getX(j)) / colors.length)
      }
      const volume = s.group(shelf, x + w / 2, y, 0.114 + Math.sin(i * 4 + color) * 0.062)
      volume.rotation.y = 0.037 * Math.cos(i * 9)
      s.mesh(volume, geo, cover, 0, h / 2, 0)
      s.box(volume, paper, w - 0.032, 0.01, depth - 0.053, 0, h, -0.006)
      if (color % 3 !== 1) {
        s.box(volume, binding, w - 0.027, 0.012, 0.009, 0, h - 0.026, depth / 2)
      }
      x += w
    })
  }
  row(-0.8, 0.17, [
    [0.13, 0.78, 1],
    [0.14, 0.72, 4],
    [0.15, 0.83, 10],
    [0.16, 0.73, 0],
    [0.1, 0.65, 5],
  ])
  row(-0.8, 1.35, [
    [0.12, 0.84, 3],
    [0.11, 0.79, 1],
    [0.15, 0.87, 4],
    [0.1, 0.79, 2],
    [0.13, 0.81, 7],
    [0.11, 0.78, 9],
    [0.07, 0.83, 5],
    [0.09, 0.73, 0],
  ])
  row(-0.8, 2.51, [
    [0.18, 0.76, 9],
    [0.13, 0.76, 7],
    [0.1, 0.85, 4],
    [0.11, 0.8, 0],
    [0.13, 0.84, 10],
    [0.12, 0.86, 3],
    [0.15, 0.79, 1],
    [0.13, 0.72, 8],
    [0.13, 0.73, 4],
    [0.17, 0.61, 7],
    [0.16, 0.63, 1],
    [0.11, 0.65, 6],
  ])
  row(0.19, 3.67, [
    [0.13, 0.67, 3],
    [0.11, 0.71, 0],
    [0.11, 0.7, 6],
    [0.14, 0.69, 4],
    [0.1, 0.67, 2],
  ])
}

// One continuous square-cornered profile for the case, reveal and inlay.
function shelfFrame(outer, inner, bottom, depth) {
  const shape = new THREE.Shape()
  const top = 3.92 + outer
  const opening = 3.92 + inner
  shape.moveTo(-outer, bottom)
  shape.lineTo(-outer, top)
  shape.lineTo(outer, top)
  shape.lineTo(outer, bottom)
  shape.lineTo(inner, bottom)
  shape.lineTo(inner, opening)
  shape.lineTo(-inner, opening)
  shape.lineTo(-inner, bottom)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
}

function bookcase(s, finishes) {
  const { box, mat } = s
  const shelf = s.group(s.root, -4.956, 0, -1.21)
  shelf.rotation.y = bookcaseAngle
  const frame = mat(0x241e37, 0x625975, { roughness: 0.73, metalness: 0.055 })
  const walnut = mat(0x40213e, 0x915432, { roughness: 0.84 })
  s.mesh(shelf, shelfFrame(1, 0.82, 0, 1.04), frame, 0.03, 0, -0.52)
  box(shelf, finishes.dark, 1.64, 4.74, 0.06, 0.03, 2.37, -0.49)
  // Unlit strips keep their color without casting light on the shelves.
  const strip = s.basic(0xb93875, 0xd39a62)
  const rail = mat(0x99648e, 0xc59e76, { roughness: 0.78, metalness: 0.12 })
  s.mesh(shelf, shelfFrame(0.938, 0.882, 0.055, 0.008), finishes.dark, 0.03, 0, 0.52)
  s.mesh(shelf, shelfFrame(0.921, 0.899, 0.072, 0.007), rail, 0.03, 0, 0.528)
  box(shelf, finishes.dark, 1.764, 0.056, 0.008, 0.03, 0.083, 0.524)
  box(shelf, rail, 1.798, 0.022, 0.007, 0.03, 0.083, 0.5315)
  for (const y of [0.17, 1.35, 2.51, 3.67]) {
    box(shelf, walnut, 1.64, 0.125, 0.94, 0.03, y - 0.0625, 0.01, 0.008)
    box(shelf, frame, 1.64, 0.125, 0.04, 0.03, y - 0.0625, 0.5, 0.006)
    box(shelf, rail, 1.58, 0.012, 0.007, 0.03, y - 0.029, 0.5235)
    const lightY = y + 0.971
    box(shelf, finishes.dark, 1.455, 0.079, 0.163, 0.036, lightY + 0.036, 0.419, 0.02)
    for (const sign of [-1, 1]) {
      const x = sign * 0.703 + 0.036
      box(shelf, frame, 0.09, 0.11, 0.16, x, lightY + 0.024, 0.45, 0.017)
      s.cyl(shelf, rail, 0.023, 0.023, 0.02, x, lightY + 0.018, 0.53, 8).rotation.x = Math.PI / 2
    }
    s.cyl(shelf, strip, 0.021, 0.021, 1.34, 0.036, lightY, 0.504, 12).rotation.z = Math.PI / 2
  }
  books(s, shelf)
  const art = s.texture(256, 384, (ctx) => {
    ctx.fillStyle = '#ffe4bd'
    ctx.fillRect(0, 0, 256, 384)
    ctx.strokeStyle = '#21227a'
    ctx.lineWidth = 138
    ctx.beginPath()
    ctx.arc(255, 345, 171, -Math.PI, -0.85)
    ctx.stroke()
  })
  const sketchbook = s.group(shelf, 0.47, 1.81, 0.21)
  sketchbook.rotation.set(-0.23, -0.08, 0.05)
  box(sketchbook, finishes.dark, 0.593, 0.895, 0.09, 0, 0, 0, 0.01)
  s.mesh(sketchbook, new THREE.PlaneGeometry(0.573, 0.87), mat(0xff8ec1, 0xfff5dd, { map: art }), 0, 0, 0.046)
  const fileBox = mat(0x422e71, 0x78648c)
  for (const [x, w, y, h, color] of [
    [0.36, 0.9, 0.17, 0.49, finishes.dark],
    [0.15, 0.48, 0.67, 0.34, fileBox],
  ]) {
    box(shelf, color, w, h, 0.7, x, y + h / 2, 0.062, 0.02)
    box(shelf, color, w + 0.014, 0.07, 0.72, x, y + h - 0.035, 0.062, 0.008)
    for (const dx of w > 0.5 ? [-0.19, 0.19] : [0]) {
      box(shelf, finishes.metal, 0.19, 0.093, 0.025, x + dx, y + h * 0.54, 0.42, 0.005)
      box(shelf, finishes.dark, 0.144, 0.047, 0.021, x + dx, y + h * 0.54, 0.429)
      box(shelf, rail, 0.144, 0.022, 0.062, x + dx, y + h * 0.43, 0.448)
    }
  }
  box(shelf, mat(0xb43255, 0xde6732), 0.358, 0.41, 0.51, 0.615, 0.875, 0.06, 0.01)
  planter(s, shelf, finishes, -0.28, 3.67, 0.19, true)
  batch(s, shelf)
  s.hit(shelf, 'blog')
}

// Fold and curl each leaf about the stem. The opaque cutout also works in
// depth and shadow passes; there is no transparent sorting between leaves.
function leafGeometry() {
  const geo = new THREE.PlaneGeometry(1, 1, 10, 12)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      t = 0.5 - p.getY(i)
    // The vein joins the stem about 15% down the heart-shaped cutout.
    p.setXYZ(i, x, 0.023 - t * t, 0.85 * t - 0.17 - 0.33 * Math.abs(x) + 0.09 * Math.sin(t * Math.PI))
  }
  p.needsUpdate = true
  geo.computeVertexNormals()
  return geo
}

function leafPrint(s, hanging) {
  return s.texture(256, 256, (ctx) => {
    ctx.lineCap = 'round'
    ctx.moveTo(128, 250)
    ctx.bezierCurveTo(94, 210, 6, 180, 6, 89)
    ctx.bezierCurveTo(6, 7, 100, -18, 128, 39)
    ctx.bezierCurveTo(159, -16, 250, 7, 250, 89)
    ctx.bezierCurveTo(250, 180, 162, 210, 128, 250)
    const fill = ctx.createLinearGradient(0, 0, 256, 0)
    fill.addColorStop(0, hanging ? '#b4c94d' : '#40dba5')
    fill.addColorStop(0.09, hanging ? '#839539' : '#0c6845')
    fill.addColorStop(0.48, hanging ? '#90a432' : '#1c916a')
    fill.addColorStop(0.52, hanging ? '#486a22' : '#0d5f52')
    fill.addColorStop(0.9, hanging ? '#829735' : '#168966')
    fill.addColorStop(1, hanging ? '#ccdf7a' : '#4ff7da')
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = hanging ? '#e2ce66' : '#68daba'
    ctx.lineWidth = hanging ? 6 : 4
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-atop'
    ctx.lineWidth = 2.5
    ctx.strokeStyle = hanging ? '#e1de7388' : '#78d6a179'
    for (let i = 0; i < 7; i++) {
      const y = 54 + i * 27
      ctx.beginPath()
      ctx.moveTo(4, y + 10)
      ctx.quadraticCurveTo(36, y - 23, 128, y)
      ctx.quadraticCurveTo(193, y - 21, 252, y + 13)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(128, 38)
    ctx.lineTo(128, 249)
    ctx.lineWidth = 4
    ctx.stroke()
    if (!hanging) {
      ctx.globalCompositeOperation = 'destination-out'
      for (let side of [-1, 1]) {
        for (let y of [64, 113, 156]) {
          const start = y + (side > 0 ? 11 : -3)
          ctx.lineWidth = 11
          ctx.beginPath()
          ctx.moveTo(128 + side * 33, start)
          ctx.quadraticCurveTo(128 + side * 70, start - 8, 128 + side * 135, start + 64)
          ctx.stroke()
        }
      }
    }
  })
}

function floorLeaves(s, plant, geometry, material, branches) {
  // Keep the stem joints fixed and draw all nine blades together.
  const blades = new THREE.InstancedMesh(geometry, material, branches.length)
  blades.castShadow = blades.receiveShadow = true
  blades.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  plant.add(blades)
  const pose = new THREE.Object3D()
  const windAxis = new THREE.Vector3(0.28, 0, -1).normalize()
  const { smoothstep, randFloat } = THREE.MathUtils
  let start = 1.8
  let duration = 2.6
  let strength = 1

  function bend(elapsed) {
    branches.forEach(([x, y, z, size, yaw, tilt], i) => {
      // Wind reaches the window side first. Lower leaves are more sheltered.
      const delay = (0.25 - x) * 0.5 + (1.85 - y) * 0.16
      const u = (elapsed - delay) / duration
      const envelope = smoothstep(u, 0, 0.2) * (1 - smoothstep(u, 0.28, 1))
      const force = strength * envelope * (0.55 + 0.45 * (y - 1))
      const sway = 0.08 + 0.15 * Math.sin(13 * u - 0.7)
      const flutter = Math.sin((32 + i) * u + 2.4 * i)
      pose.position.set(x, y, z)
      pose.scale.set(size, size * 0.86, size * 0.86)
      pose.rotation.set(tilt + force * 0.09 * flutter, yaw + force * 0.07 * flutter, 0, 'YXZ')
      pose.rotateOnWorldAxis(windAxis, force * sway)
      pose.updateMatrix()
      blades.setMatrixAt(i, pose.matrix)
    })
    blades.instanceMatrix.needsUpdate = true
  }
  bend(0)
  s.update((t) => {
    if (t < start) return
    bend(t - start)
    if (t >= start + duration + 0.45) {
      start = t + randFloat(4, 8)
      duration = randFloat(2.2, 3)
      strength = randFloat(0.72, 1.15)
    }
  })
}

function planter(s, parent, finishes, x, y, z, hanging) {
  const plant = s.group(parent, x, y, z)
  const r = hanging ? 0.24 : 0.32
  const h = hanging ? 0.35 : 0.69
  s.cyl(plant, finishes.pottery, r, r * 0.84, h, 0, h / 2, 0, 36)
  s.cyl(plant, finishes.pottery, r + 0.012, r + 0.012, 0.048, 0, h - 0.02, 0, 36)
  s.cyl(plant, finishes.dark, r - 0.024, r - 0.024, 0.02, 0, h + 0.001, 0)
  if (!hanging) {
    // Fluted porcelain on a stepped metal saucer, with raised base.
    s.cyl(plant, finishes.metal, 0.322, 0.301, 0.047, 0, 0.095, 0, 40)
    s.cyl(plant, finishes.dark, 0.305, 0.292, 0.059, 0, 0.054, 0, 40)
    s.cyl(plant, finishes.metal, r + 0.011, r + 0.011, 0.015, 0, h - 0.064, 0, 40)
    for (let i = 0; i < 30; i++) {
      const a = (i * Math.PI) / 15
      const point = (y, radius) => [Math.sin(a) * radius, y, Math.cos(a) * radius]
      s.rod(plant, finishes.pottery, point(0.13, 0.279), point(h - 0.077, 0.315), 0.012)
    }
  }
  s.shadow(plant, 0, 0.006, 0, r * 3.5, r * 3.5, 0.8)
  const geo = leafGeometry()
  const map = leafPrint(s, hanging)
  const leaves = s.mat(0xb8ffdd, 0xe6ffcd, {
    map,
    side: THREE.DoubleSide,
    roughness: 0.37,
    alphaTest: 0.45,
    emissiveMap: map,
    emissive: hanging ? 0x150f06 : 0x031c18,
  })
  function leaf(x, y, z, width, length, yaw, pitch, roll = 0) {
    const blade = s.mesh(plant, geo, leaves, x, y, z)
    blade.rotation.set(pitch, yaw, roll, 'YXZ')
    blade.scale.set(width, length, length)
  }
  if (hanging) {
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4,
        distance = 0.16 + 0.04 * Math.cos(i * 3)
      const start = [Math.sin(a) * distance, h + 0.16 + 0.055 * Math.cos(i), Math.cos(a) * distance]
      s.rod(plant, finishes.stem, [0, h, 0], start, 0.008)
      leaf(...start, 0.24, 0.32, a, i % 2 === 0 ? -0.35 : -1.05, 0.16 * Math.cos(i))
    }
    for (let i = 0; i < 3; i++) {
      const vine = (t) => [
        (i === 2 ? 0.12 - 0.095 * t : -0.09 - 0.22 * t - 0.12 * i) + 0.06 * Math.sin(t * 9 + i * 2),
        0.38 - t,
        0.426 + 0.029 * Math.sin(9 * t),
      ]
      const n = [12, 7, 5][i]
      arcTube(
        s,
        plant,
        finishes.stem,
        [[0, 0.33, 0], [-0.1, 0.41, 0.35], ...Array.from({ length: n }, (_, j) => vine(j * 0.149))],
        0.009
      )
      for (let j = 0; j < n; j++) {
        const direction = (j % 2 ? 1 : -1) * (i ? -1 : 1)
        const size = 0.22 - j * 0.006 + Math.sin(j * 4 + i) * 0.029
        leaf(...vine(j * 0.149), size, size * 1.18, direction * 0.41, 0.4, direction * 0.69)
      }
    }
  } else {
    const branches = [
      [-0.29, 1.85, 0.04, 0.6, -0.64, -0.28],
      [0.24, 1.79, -0.04, 0.65, 0.71, -0.21],
      [0.04, 1.48, 0.25, 0.58, 0.06, 0.38],
      [-0.17, 1.22, 0.02, 0.49, -0.77, -0.05],
      [0.15, 1.32, -0.11, 0.54, 1.56, -0.12],
      [0, 1.72, -0.09, 0.58, 2.84, -0.53],
      [-0.13, 1.52, 0.01, 0.5, -1.69, -0.46],
      [0.21, 1.11, 0.18, 0.41, 0.77, 0.09],
      [-0.061, 1.015, 0.258, 0.36, -0.345, 0.47],
    ]
    for (const [lx, ly, lz] of branches) {
      arcTube(
        s,
        plant,
        finishes.stem,
        [
          [lx * 0.31, h, lz * 0.28],
          [lx * 0.52, (h + ly) * 0.5, lz * 0.6],
          [lx, ly, lz],
        ],
        0.017
      )
    }
    floorLeaves(s, plant, geo, leaves, branches)
    plant.scale.y = 1.23
    batch(s, plant)
  }
}

function waveform(ctx) {
  const bg = ctx.createLinearGradient(0, 0, 0, 512)
  bg.addColorStop(0, '#030813')
  bg.addColorStop(1, '#064662')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, 512, 512)
  ctx.shadowColor = '#00eeff'
  ctx.shadowBlur = 12
  ctx.strokeStyle = '#61eaff'
  ctx.lineWidth = 3
  const point = (u, v) => [
    u * 540 - 14,
    275 + v * 188 - 136 * Math.cos(u * 7.6 + v * 3 - 4.87) * (1 - v * 0.55),
  ]
  for (let i = 0; i <= 25; i++) {
    ctx.beginPath()
    for (let j = 0; j <= 75; j++) ctx.lineTo(...point(j / 75, i / 25))
    ctx.stroke()
    ctx.beginPath()
    for (let j = 0; j <= 25; j++) ctx.lineTo(...point(i / 25, j / 25))
    ctx.stroke()
  }
  ctx.shadowBlur = 0
  ctx.fillStyle = '#03071c42'
  for (let i = 0; i < 512; i += 5) ctx.fillRect(0, i, 512, 2)
}

function arcade(s, finishes) {
  const { mat, box, cyl, glow, mesh } = s
  const cabinet = s.group(s.root, 4.85, 0, 0.54)
  cabinet.rotation.y = -0.99
  const { dark, metal } = finishes
  const casing = mat(0x424366, 0xd3bdab, { roughness: 0.31, metalness: 0.21 })
  arcadeSpill(s, casing)
  const red = mat(0xed1639, 0xe6370e, { roughness: 0.16, emissive: 0x340100 })
  const cyan = glass(s, 0x00e4ff, 0xb0ffff, 0x3d4164, 3.05)
  const pink = glass(s, 0xff008f, 0xff92dc, 0xc79c8c, 2.85)
  // Side profile in (depth, height) coordinates. Extrude toward +X.
  const outline = new THREE.Shape()
  outline.moveTo(0.64, 0.045)
  outline.lineTo(0.64, 2.97)
  outline.quadraticCurveTo(0.64, 3.08, 0.52, 3.08)
  outline.lineTo(-0.325, 3.08)
  outline.quadraticCurveTo(-0.41, 3.08, -0.43, 3)
  outline.lineTo(-0.52, 2.78)
  outline.quadraticCurveTo(-0.55, 2.7, -0.47, 2.65)
  outline.lineTo(-0.31, 2.54)
  outline.lineTo(-0.55, 1.66)
  outline.lineTo(-0.63, 1.52)
  outline.lineTo(-0.983, 1.443)
  outline.quadraticCurveTo(-1.04, 1.432, -1.04, 1.365)
  outline.lineTo(-1.04, 1.209)
  outline.quadraticCurveTo(-1.04, 1.148, -0.981, 1.13)
  outline.lineTo(-0.6, 1.017)
  outline.lineTo(-0.6, 0.045)
  outline.closePath()
  const side = new THREE.ExtrudeGeometry(outline, {
    depth: 0.044,
    bevelThickness: 0.02,
    bevelSize: 0.025,
    bevelSegments: 3,
  }).rotateY(Math.PI / 2)
  mesh(cabinet, side, casing, -0.636)
  mesh(cabinet, side, casing, 0.592)
  box(cabinet, dark, 1.19, 2.99, 0.79, 0, 1.5, -0.245, 0.045)
  box(cabinet, casing, 1.19, 1.17, 0.55, 0, 0.595, 0.3, 0.032)
  box(cabinet, dark, 1.025, 0.905, 0.05, 0, 0.604, 0.57, 0.032)
  box(cabinet, casing, 1.0, 0.88, 0.03, 0, 0.604, 0.588, 0.015)
  for (const y of [0.25, 0.34, 0.43]) box(cabinet, dark, 0.31, 0.047, 0.026, 0.25, y, 0.602, 0.022)
  for (const y of [0.23, 0.975]) {
    for (const x of [-0.438, 0.438]) {
      cyl(cabinet, dark, 0.025, 0.025, 0.018, x, y, 0.606, 12).rotation.x = Math.PI / 2
    }
  }
  const coin = s.group(cabinet, -0.274, 0, 0)
  box(coin, dark, 0.238, 0.528, 0.064, 0, 0.689, 0.623, 0.025)
  box(coin, metal, 0.156, 0.223, 0.054, 0, 0.785, 0.662, 0.014)
  box(coin, red, 0.128, 0.153, 0.036, 0, 0.802, 0.689, 0.012)
  box(coin, dark, 0.028, 0.113, 0.015, 0, 0.802, 0.708)
  box(coin, dark, 0.14, 0.146, 0.09, 0, 0.551, 0.677, 0.014)
  box(coin, metal, 0.106, 0.08, 0.019, 0, 0.559, 0.72).rotation.x = -0.19
  for (const y of [0.233, 0.323, 0.413]) box(cabinet, metal, 0.29, 0.012, 0.035, 0.25, y, 0.619)
  box(cabinet, dark, 1.22, 0.089, 1.28, 0, 0.053, 0, 0.022)
  box(cabinet, cyan, 1.09, 0.018, 0.029, 0, 0.094, 0.643)
  glow(cabinet, 0x00bfff, 1.63, 0.36, 0, 0.092, 0.674, 0.6, 0)
  box(cabinet, dark, 1.19, 0.375, 0.62, 0, 1.318, 0.306, 0.03)
  // Keep the marquee clear of the top edge when looking down over the controls.
  box(cabinet, dark, 1.18, 0.3, 0.5, 0, 2.91, 0.231, 0.036).rotation.x = -0.125
  box(cabinet, casing, 1.16, 0.215, 0.043, 0, 2.915, 0.49, 0.019).rotation.x = -0.125
  box(cabinet, pink, 0.96, 0.087, 0.035, 0, 2.915, 0.517, 0.016).rotation.x = -0.125
  glow(cabinet, 0xff008a, 1.48, 0.6, 0, 2.915, 0.57, 0.95, 0)
  for (const y of [2.798, 3.028]) {
    box(cabinet, metal, 1.165, 0.023, 0.078, 0, y, 0.486 - (y - 2.87) * 0.125, 0.011)
  }
  const screen = s.group(cabinet, 0, 2.092, 0.365)
  screen.rotation.x = -0.262
  // Seat the surround inside the side panels, marquee and deck, including the corners.
  const bezelFace = 0.055
  const centerY = 0.045
  box(screen, dark, 1.19, 1.34, 0.23, 0, centerY, bezelFace - 0.115)
  // One square-cornered rim behind the full, unobstructed display plane.
  const width = 1.108
  const height = 1.06
  const rim = 0.014
  box(screen, cyan, width + 2 * rim, height + 2 * rim, 0.01, 0, centerY, bezelFace + 0.005)
  const display = mat(0x06121b, 0x0c1525, {
    emissiveMap: s.texture(512, 512, waveform),
    roughness: 0.17,
    metalness: 0.22,
  })
  s.update((t, k, hover) => {
    const intensity = hover === 'arcade' ? 1.65 + 0.35 * Math.sin(4 * t) : 1
    display.emissive.setScalar(intensity * (1.52 - 0.48 * k))
  })
  const crt = mesh(screen, new THREE.PlaneGeometry(width, height), display, 0, centerY, bezelFace + 0.012)
  for (const sign of [-1, 1]) {
    // Moulded T-strip follows the cut edge of the two solid side panels.
    const rail = [
      [0.37, 3.077],
      [0.433, 3.003],
      [0.519, 2.783],
      [0.52, 2.715],
      [0.482, 2.663],
      [0.345, 2.558],
      [0.327, 2.503],
      [0.546, 1.677],
      [0.63, 1.517],
      [0.691, 1.494],
      [0.983, 1.44],
      [1.041, 1.391],
      [1.044, 1.222],
      [0.998, 1.146],
      [0.64, 1.036],
      [0.6, 0.977],
    ]
    arcTube(
      s,
      cabinet,
      cyan,
      rail.map(([z, y]) => [sign * 0.656, y, z]),
      0.013
    )
    box(cabinet, metal, 0.032, 0.943, 0.037, sign * 0.653, 0.506, 0.604, 0.014)
  }
  // The control panel slopes toward the player and projects clear of the CRT.
  const deck = s.group(cabinet, 0, 1.504, 0.736)
  deck.rotation.x = 0.182
  box(deck, dark, 1.175, 0.289, 0.652, 0, -0.149, 0, 0.032)
  box(deck, casing, 1.154, 0.037, 0.621, 0, -0.013, 0, 0.018)
  box(deck, cyan, 1.164, 0.024, 0.029, 0, -0.036, 0.32, 0.011)
  box(deck, metal, 1.149, 0.02, 0.024, 0, -0.247, 0.319, 0.009)
  for (let i = 0; i < 13; i++)
    box(deck, casing, 0.028, 0.116, 0.016, (i - 6) * 0.061, -0.144, 0.326).rotation.z = -0.32
  glow(deck, 0x00edff, 1.61, 0.32, 0, -0.036, 0.365, 0.5, 0)
  const stick = s.group(deck, -0.274, 0, 0.154)
  cyl(stick, dark, 0.135, 0.14, 0.037, 0, 0.023, 0)
  cyl(stick, metal, 0.087, 0.11, 0.024, 0, 0.052, 0)
  cyl(stick, dark, 0.048, 0.08, 0.036, 0, 0.08, 0)
  for (const [x, z, tint] of [
    [0.135, -0.004, 0xffc400],
    [0.342, -0.024, 0xff2435],
    [0.135, 0.191, 0x00d768],
    [0.342, 0.171, 0x1474ff],
  ]) {
    const button = s.group(deck, x, 0.0055, z)
    button.scale.setScalar(0.73)
    const cap = mat(tint, tint, { roughness: 0.24, emissive: color(tint), emissiveIntensity: 0.46 })
    cyl(button, dark, 0.103, 0.11, 0.035, 0, 0.0175, 0)
    cyl(button, metal, 0.094, 0.098, 0.016, 0, 0.041, 0)
    cyl(button, cap, 0.08, 0.086, 0.041, 0, 0.068, 0)
    s.ball(button, cap, 0.08, 0.014, 0.08, 0, 0.088, 0)
  }
  // Screen-printed twin sweeps and a perforated service panel on the flank.
  const stripe = mat(0xc81035, 0xc83a19, { emissive: 0x420103, roughness: 0.39 })
  for (const offset of [0, 0.824]) {
    const shape = new THREE.Shape()
    shape.moveTo(-0.53, 0.092 + offset)
    shape.quadraticCurveTo(-0.32, 1.106 + offset, 0.595, 1.229 + offset)
    shape.lineTo(0.595, 0.802 + offset)
    shape.quadraticCurveTo(-0.19, 0.698 + offset, -0.53, 0.092 + offset)
    mesh(cabinet, new THREE.ShapeGeometry(shape).rotateY(Math.PI / 2), stripe, 0.662)
  }
  for (let i = 0; i < 6; i++) box(cabinet, dark, 0.019, 0.041, 0.515, 0.66, 2.298 + i * 0.087, -0.186, 0.009)
  for (const y of [0.164, 1.16, 2.931]) {
    for (const z of [-0.525, 0.273])
      cyl(cabinet, metal, 0.025, 0.025, 0.023, 0.664, y, z, 8).rotation.z = Math.PI / 2
  }
  s.shadow(cabinet, 0, 0.009, 0, 2.53, 2.4, 0.85)
  batch(s, cabinet)
  s.hit(cabinet, 'arcade')

  // Only the shaft and ball rotate. Keep them out of the static cabinet batch.
  const lever = s.group(stick, 0, 0.084, 0)
  cyl(lever, metal, 0.025, 0.025, 0.14, 0, 0.05, 0)
  s.ball(lever, red, 0.088, 0.088, 0.088, 0, 0.146, 0)
  s.ball(lever, pink, 0.017, 0.015, 0.011, 0.032, 0.196, 0.061)
  lever.children.forEach((part) => { part.castShadow = false })
  return { crt, lever }
}

export function createProps(s) {
  const finishes = {
    dark: s.mat(0x141428, 0x272237, { roughness: 0.38 }),
    metal: s.mat(0x9faac1, 0xc2b1ab, { roughness: 0.21, metalness: 0.63 }),
    pottery: s.mat(0x565275, 0xa78c91, { roughness: 0.35 }),
    stem: s.mat(0x316d41, 0x444b15),
  }
  bookcase(s, finishes)
  const machine = arcade(s, finishes)
  planter(s, s.root, finishes, 3.57, 0, -0.22, false)
  return machine
}
