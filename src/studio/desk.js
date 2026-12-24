import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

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

// Same folded silhouette in both lighting modes. Each face has its own
// gradient so the ribbon reads as a continuous surface on the monitor.
function ribbon(ctx, warm) {
  ctx.fillStyle = warm ? '#ffeacb' : '#070410'
  ctx.fillRect(0, 0, 1024, 576)
  const face = (d, start, end, night, day) => {
    const path = new Path2D(d)
    const gradient = ctx.createLinearGradient(...start, ...end)
    const stops = warm ? day : night
    stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color))
    ctx.fillStyle = gradient
    ctx.fill(path)
    if (warm) return
    ctx.save()
    ctx.clip(path)
    ctx.strokeStyle = '#ffd7ff24'
    ctx.lineWidth = 1.6
    for (let i = 0; i < 30; i++) {
      ctx.translate(-1.6, 5.1)
      ctx.stroke(path)
    }
    ctx.restore()
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.shadowColor = '#fa00ce'
    ctx.shadowBlur = 26
    ctx.lineWidth = 9
    ctx.strokeStyle = '#f41cc6'
    ctx.stroke(path)
    ctx.lineWidth = 4
    ctx.shadowBlur = 8
    ctx.strokeStyle = '#fff9ff'
    ctx.stroke(path)
    ctx.restore()
  }

  face(
    'M693 65 C790 114 879 325 689 493 L816 491 C1032 476 1113 31 753 45 Z',
    [812, 114],
    [950, 400],
    ['#100123', '#33048f', '#6a04aa', '#fa00ba'],
    ['#7d1500', '#cf2d00', '#fe4b03', '#ff8521']
  )
  face(
    'M148 373 C377 363 451 35 665 22 C860 6 986 111 999 237 C965 67 803 26 661 214 C582 319 501 464 397 510 Z',
    [482, 441],
    [762, 24],
    ['#080126', '#26037d', '#3c03cd', '#8a04da', '#fa21d6'],
    ['#c21b00', '#e93700', '#ff4d00', '#ff6600', '#ff8e15']
  )
  face(
    'M15 527 L15 335 C108 156 228 178 388 287 C585 419 862 603 987 343 C928 538 660 604 467 535 C325 484 306 348 165 404 Q67 447 15 527 Z',
    [200, 188],
    [553, 557],
    ['#ff13b1', '#7d46ff', '#45ccff', '#280451', '#9c006b', '#ff009a'],
    ['#f53904', '#fc5107', '#ff6505', '#b52701', '#ea3600', '#ff6c05']
  )
}

function codeScreen(ctx, width, height) {
  ctx.fillStyle = '#121021'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#272339'
  ctx.fillRect(0, 0, width, 36)
  ctx.fillRect(0, height - 26, width, 26)
  const colors = ['#ff75c7', '#60f8eb', '#c691ff', '#ffeeaf', '#d4eafe']
  colors.slice(0, 3).forEach((color, i) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(19 + i * 16, 18, 4.5, 0, Math.PI * 2)
    ctx.fill()
  })
  const lines = [
    'import { Canvas } from "studio"',
    'import { Vector3 } from "three"',
    '',
    'const view = new Canvas()',
    'const color = "#06f1ff"',
    '',
    'function wave(x, t) {',
    '  const phase = x + t',
    '  return Math.sin(phase)',
    '}',
    '',
    'function render(time) {',
    '  view.clear()',
    '  for (let i = 0; i < 64; i++) {',
    '    let y = wave(i, time)',
    '    view.line(i, y, color)',
    '  }',
    '  view.render()',
    '}',
    '',
    'view.on("frame", render)',
    'view.play()',
  ]
  ctx.font = '17px Menlo, monospace'
  lines.forEach((line, i) => {
    const y = 74 + 30 * i
    ctx.fillStyle = '#705e91'
    ctx.fillText(String(i + 1).padStart(2, '0'), 12, y)
    let x = 52
    line.split(' ').forEach((word, j) => {
      ctx.fillStyle = colors[(i + j * 3) % colors.length]
      ctx.fillText(word, x, y)
      x += ctx.measureText(word + ' ').width
    })
  })
  ctx.fillStyle = '#67fff0'
  ctx.fillRect(52, 724, 9, 17)
}

function addMonitors(s, graphite, edge) {
  const { root, group, box, cyl, mesh, basic, shadow, texture, hit, transition } = s
  const bezel = polished(s, s.mat('#171328', '#1d1d25', { metalness: 0.57, roughness: 0.25 }), 0.23)
  function display(name, x, y, z, w, h, angle) {
    const screen = group(root, x, y, z)
    screen.rotation.y = angle
    hit(screen, name)
    box(screen, edge, w, h, 0.09, 0, 0, 0, 0.043)
    box(screen, bezel, w - 0.015, h - 0.015, 0.072, 0, 0, 0.018, 0.033)
    box(screen, graphite, w * 0.62, h * 0.62, 0.076, 0, 0, -0.065, 0.034)
    const plane = new THREE.PlaneGeometry(w - 0.1, h - 0.113)
    const front = (map, options = {}, dz = 0) => {
      const panel = mesh(
        screen,
        plane,
        basic('#f5f5f5', '#ececec', { map, ...options }),
        0,
        0.006,
        0.056 + dz
      )
      panel.castShadow = false
      return panel.material
    }
    if (name === 'work') {
      front(texture(1024, 576, (ctx) => ribbon(ctx, false)))
      const day = front(
        texture(1024, 576, (ctx) => ribbon(ctx, true)),
        { transparent: true, depthWrite: false },
        0.002
      )
      transition((k) => {
        day.opacity = k
      })
    } else {
      front(texture(416, 754, codeScreen))
    }
    box(screen, basic('#78fdff', '#ffedad'), 0.029, 0.008, 0.005, w / 2 - 0.084, -h / 2 + 0.032, 0.054)

    const standX = name === 'work' ? -1.59 : 0.51
    const stand = group(root, standX, 1.72, -1.18)
    shadow(stand, 0, 0.003, 0, 0.73, 0.62)
    cyl(stand, graphite, 0.185, 0.208, 0.06, 0, 0.03, 0)
    cyl(stand, edge, 0.074, 0.079, 0.31, 0, 0.2, 0)
    cyl(stand, graphite, 0.113, 0.128, 0.123, 0, 0.112, 0)
    cyl(stand, basic('#518ca6', '#eaa15c'), 0.12, 0.12, 0.017, 0, 0.164, 0)
    const length = x - standX
    const lift = 0.82
    const cableX = length + 0.18
    cyl(stand, edge, 0.104, 0.104, 0.018, cableX, 0.01, -0.31)
    cyl(stand, graphite, 0.081, 0.081, 0.021, cableX, 0.011, -0.31)
    wire(
      s,
      stand,
      graphite,
      [
        [length, 0.94, 0.13],
        [length - 0.18, 0.56, 0.13],
        [length - 0.06, 0.236, 0.07],
        [cableX, 0.105, -0.125],
        [cableX, 0, -0.31],
      ],
      0.021
    )
    wire(s, stand, graphite, [
      [length, 0.82, 0],
      [length - 0.21, 0.39, -0.09],
      [0.126, 0.255, -0.06],
      [0, 0.18, -0.075],
      [0.07, 0.02, -0.26],
      [cableX, 0.02, -0.31],
    ])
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
    box(stand, graphite, 0.103, 0.1, 0.33, length, 0.33 + lift, 0.14)
  }
  display('work', -0.46, 2.94, -0.83, 2.51, 1.45, -0.025)
  display('play', 1.32, 2.95, -0.89, 0.94, 1.63, -0.25)
}

function addLamp(s, graphite, edge) {
  const { root, group, cyl, ball, mesh, rod, mat, basic, glow, hit, shadow, update } = s
  const lamp = group(root, -2.92, 1.72, -0.4)
  hit(lamp, 'lamp')
  // Fill the gap between the articulated arms for touch and trackpad users.
  const pick = basic(0, 0, { transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
  s.box(lamp, pick, 0.68, 1.16, 0.3, 0.055, 0.595, 0)
  s.box(lamp, pick, 0.8, 0.73, 0.49, 0.599, 1.068, 0.04)
  const enamel = polished(
    s,
    mat('#d42f0e', '#f25418', {
      roughness: 0.28,
      metalness: 0.27,
      emissive: 0x100100,
      envMapIntensity: 1.28,
    }),
    0.54
  )
  const brass = polished(s, mat('#e29c68', '#f7be78', { roughness: 0.27, metalness: 0.62 }), 0.27)
  shadow(lamp, 0, 0.003, 0, 0.86, 0.78)
  cyl(lamp, graphite, 0.277, 0.306, 0.031, 0, 0.016, 0)
  cyl(lamp, enamel, 0.267, 0.307, 0.082, 0, 0.07, 0, 48)
  cyl(lamp, brass, 0.265, 0.266, 0.012, 0, 0.113, 0, 48)
  cyl(lamp, enamel, 0.088, 0.12, 0.097, 0, 0.161, 0)
  const joints = [
    [0, 0.21],
    [-0.185, 0.735],
    [0.32, 1.21],
  ]
  joints.forEach(([x, y], i) => {
    cyl(lamp, graphite, 0.081, 0.081, 0.182, x, y, 0).rotation.x = Math.PI / 2
    cyl(lamp, brass, 0.063, 0.063, 0.19, x, y, 0).rotation.x = Math.PI / 2
    cyl(lamp, edge, 0.04, 0.04, 0.198, x, y, 0).rotation.x = Math.PI / 2
    if (i === 0) return
    const [ax, ay] = joints[i - 1]
    for (const z of [-0.061, 0.061]) {
      rod(lamp, enamel, [ax, ay, z], [x, y, z], 0.043)
    }
    rod(lamp, graphite, [ax - 0.049, ay, 0], [x - 0.049, y, 0], 0.021)
  })
  wire(s, lamp, graphite, [
    [0.315, 1.2, -0.04],
    [0.268, 1.4, -0.018],
    [0.38, 1.48, -0.033],
    [0.516, 1.336, -0.031],
  ])
  wire(s, lamp, graphite, [
    [-0.23, 0.042, 0],
    [-0.46, 0.02, -0.03],
    [-0.54, 0.02, -0.61],
    [-0.34, 0.02, -1.52],
    [-0.35, -0.31, -1.61],
  ])
  // Tension spring spanning the lower arm's two pivot pins.
  rod(lamp, edge, [-0.085, 0.226, 0.097], [0, 0.21, 0.097], 0.019)
  rod(lamp, edge, [-0.185, 0.735, 0.097], [-0.265, 0.707, 0.097], 0.019)
  wire(
    s,
    lamp,
    brass,
    Array.from({ length: 97 }, (_, i) => {
      const t = i / 96,
        angle = t * 24 * Math.PI
      return [
        -0.085 - 0.18 * t + 0.032 * Math.cos(angle),
        0.226 + 0.481 * t + 0.012 * Math.cos(angle),
        0.097 + 0.032 * Math.sin(angle),
      ]
    }),
    0.008,
    96
  )
  rod(lamp, graphite, [0.32, 1.21, 0], [0.57, 1.19, -0.044], 0.047)

  const shade = group(lamp, 0.62, 1.11, 0.05)
  shade.rotation.z = 0.36
  shade.rotation.x = -0.53
  const profile = [
    [0.34, -0.105],
    [0.335, -0.025],
    [0.3, 0.06],
    [0.25, 0.116],
    [0.187, 0.165],
    [0.092, 0.196],
    [0.08, 0.204],
    [0, 0.204],
  ]
  mesh(
    shade,
    new THREE.LatheGeometry(
      profile.map((p) => new THREE.Vector2(...p)),
      48
    ),
    enamel
  )
  cyl(shade, enamel, 0.086, 0.116, 0.158, 0, 0.251, 0)
  cyl(shade, graphite, 0.052, 0.059, 0.032, 0, 0.34, 0)
  cyl(shade, brass, 0.34, 0.34, 0.014, 0, -0.104, 0, 48)
  mesh(shade, new THREE.TorusGeometry(0.335, 0.014, 8, 48), enamel, 0, -0.101, 0).rotation.x = Math.PI / 2
  cyl(shade, brass, 0.097, 0.098, 0.021, 0, 0.302, 0)
  cyl(shade, graphite, 0.124, 0.121, 0.025, 0, 0.204, 0)
  const lens = basic('#ffe5c5', '#ffefdd', {
    map: s.texture(128, 128, (ctx) => {
      const light = ctx.createRadialGradient(64, 64, 14, 64, 64, 64)
      light.addColorStop(0, '#fff9c0')
      light.addColorStop(0.72, '#ffbf5f')
      light.addColorStop(1, '#ff7718')
      ctx.fillStyle = light
      ctx.fillRect(0, 0, 128, 128)
    }),
  })
  cyl(shade, lens, 0.325, 0.324, 0.011, 0, -0.115, 0, 48).castShadow = false
  const bulb = basic('#fff6cc', '#fffffb')
  s.transition((k) => {
    bulb.color.multiplyScalar(3.3 - 0.6 * k)
    lens.color.multiplyScalar(1.88 - 0.22 * k)
  })
  ball(shade, bulb, 0.113, 0.098, 0.113, 0, -0.108, 0).castShadow = false
  glow(shade, '#ff721d', 1.06, 0.83, 0, -0.178, 0.24, 0.36, 0.42).rotation.x = Math.PI / 2
  let tilt = 0
  update((t, k, hover) => {
    tilt += ((hover === 'lamp' ? 1 : 0) - tilt) * 0.17
    shade.rotation.z = 0.36 - 0.13 * tilt
    shade.rotation.x = -0.53 - 0.14 * tilt + 0.06 * k
  })
}

function addKeyboard(s, graphite, edge) {
  const { root, group, box, shadow } = s
  const base = group(root, -0.46, 1.72, 0.117)
  const keyboard = group(base, 0, 0.025, 0)
  keyboard.rotation.x = 0.08
  keyboard.scale.set(1.11, 1, 1.33)
  wire(
    s,
    base,
    graphite,
    [
      [-0.49, 0.09, -0.24],
      [-0.47, 0.026, -0.61],
      [-0.06, 0.022, -0.73],
      [0.18, 0.025, -1.61],
    ],
    0.012
  )

  shadow(base, 0, 0.002, 0, 2.1, 0.91, 0.91)
  box(keyboard, graphite, 1.25, 0.071, 0.428, 0, 0.04, 0, 0.028)
  box(keyboard, edge, 1.227, 0.026, 0.412, 0, 0.081, 0, 0.012)
  box(keyboard, s.basic('#904383', '#ac7951'), 1.187, 0.009, 0.39, 0, 0.094, 0)
  const key = new RoundedBoxGeometry(0.077, 0.056, 0.071, 1, 0.009)
  const pos = key.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const k = 0.9 - pos.getY(i) * 3.5
    pos.setXYZ(i, k * pos.getX(i), pos.getY(i), k * pos.getZ(i))
  }
  key.computeVertexNormals()

  // Shared key geometry, with a single draw call for all of the keycaps.
  const caps = new THREE.InstancedMesh(key, s.mat('#ffffff', '#ffffff', { roughness: 0.58 }), 14 * 5 - 5)
  const transform = new THREE.Matrix4()
  const color = new THREE.Color()
  let index = 0
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 14; col++) {
      const space = row === 4 && col === 3
      const accent = (row === 0 && col === 0) || (row === 2 && col === 13)
      const fill = accent ? '#ff602b' : col === 0 || col > 11 || row === 0 ? '#645c84' : '#f0ebec'
      const pos = (col - 6.5 + (space ? 2.5 : 0)) * 0.085
      transform.makeScale(space ? 6.88 : 1, 1, 1)
      transform.setPosition(pos, 0.124, (row - 2) * 0.08)
      caps.setMatrixAt(index, transform)
      caps.setColorAt(index, color.set(fill).convertSRGBToLinear())
      index++
      if (space) col += 5
    }
  }
  keyboard.add(caps)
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

function addAccessories(s, graphite, edge) {
  const { root, group, mesh, mat, basic, box, cyl, texture, shadow } = s
  const desk = group(root, 0, 1.72, 0)
  const cup = group(desk, -1.55, 0, -0.139)
  shadow(cup, 0, 0.003, 0, 0.54, 0.48)
  const porcelain = polished(s, mat('#e6bcab', '#fff3d7', { roughness: 0.31 }), 0.21)
  cyl(cup, graphite, 0.167, 0.165, 0.018, 0, 0.01, 0)
  cyl(cup, porcelain, 0.139, 0.127, 0.253, 0, 0.145, 0)
  mesh(cup, new THREE.TorusGeometry(0.132, 0.009, 8, 32), porcelain, 0, 0.271, 0).rotation.x = Math.PI / 2
  cyl(cup, mat('#35160c'), 0.124, 0.124, 0.01, 0, 0.272, 0)
  mesh(cup, new THREE.TorusGeometry(0.077, 0.018, 8, 20), porcelain, 0.146, 0.154, 0).scale.y = 1.14

  const journal = group(desk, -2.42, 0, 0.152)
  journal.scale.set(1.15, 1, 1.26)
  journal.rotation.y = 0.115
  shadow(journal, 0, 0.002, 0, 1.68, 0.91)
  box(journal, graphite, 1.16, 0.026, 0.607, 0, 0.02, 0, 0.012)
  // The lamp grazes the right page. Leave the edges and the fold dim enough
  // for the paper's edge and the wire binding to read in both light settings.
  const paper = mat('#c5afa7', '#dfd4be', {
    roughness: 0.87,
    emissive: 0x5c2708,
    emissiveMap: texture(512, 256, (ctx, w, h) => {
      const pool = ctx.createRadialGradient(310, 134, 16, 310, 134, 260)
      pool.addColorStop(0, '#fff8de')
      pool.addColorStop(0.46, '#ffeeb4')
      pool.addColorStop(0.77, '#c3712c')
      pool.addColorStop(1, '#371606')
      ctx.fillStyle = pool
      ctx.fillRect(0, 0, w, h)
      const fold = ctx.createLinearGradient(227, 0, 285, 0)
      fold.addColorStop(0, '#260f0600')
      fold.addColorStop(0.5, '#260f06ad')
      fold.addColorStop(1, '#260f0600')
      ctx.fillStyle = fold
      ctx.fillRect(0, 0, w, h)
    }),
  })
  s.transition((k) => {
    paper.emissiveIntensity = 0.81 - 0.39 * k
  })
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

  const tablet = group(desk, 0.807, 0, 0.091)
  tablet.scale.set(1.1, 1, 1.32)
  tablet.rotation.y = 0.055
  shadow(tablet, 0, 0.003, 0, 1.09, 0.704)
  box(tablet, graphite, 0.81, 0.041, 0.529, 0, 0.024, 0, 0.018)
  box(tablet, edge, 0.7, 0.008, 0.443, -0.012, 0.047, 0, 0.003)
  const indicator = basic('#16e8f2', '#ffd296')
  for (let i = 0; i < 3; i++) cyl(tablet, indicator, 0.012, 0.012, 0.008, 0.37, 0.047, i * 0.049 - 0.145, 8)
  cyl(desk, graphite, 0.075, 0.085, 0.175, 1.31, 0.09, -0.111)
  cyl(desk, edge, 0.019, 0.029, 0.267, 1.31, 0.298, -0.111)
  cyl(desk, indicator, 0.005, 0.021, 0.048, 1.31, 0.455, -0.111)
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
      shadow(root, x + side * 0.126, 0.007, z, 1.06, 0.9, 0.88)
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
  reflection(-2.36, 1.723, -0.298, 2.72, 1.84, '#ed6714', '#ee922b', 0.21)
  reflection(-2.31, 1.789, 0.138, 1.23, 0.71, '#fca946', '#ffbb57', 0.095)
}

export function createDesk(s) {
  const graphite = polished(s, s.mat('#211e2b', '#262434', { roughness: 0.36, metalness: 0.38 }), 0.091)
  const edge = polished(s, s.mat('#736c82', '#877f82', { roughness: 0.267, metalness: 0.64 }), 0.266)
  addTable(s, graphite, edge)
  addMonitors(s, graphite, edge)
  addLamp(s, graphite, edge)
  addKeyboard(s, graphite, edge)
  addAccessories(s, graphite, edge)
}
