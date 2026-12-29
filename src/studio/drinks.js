import * as THREE from 'three'

// The centre of a cylinder's UV wrap faces -Z before rotation.
const labelAngle = Math.PI - 0.28

function rim(s, parent, material, radius, y, thickness = 0.006) {
  const ring = new THREE.TorusGeometry(radius, thickness, 8, 40)
  s.mesh(parent, ring, material, 0, y, 0).rotation.x = Math.PI / 2
}

function citrus(s, parent, peel, flesh, radius, x, y, z) {
  const wheel = s.group(parent, x, y, z)
  wheel.rotation.set(1.35, -0.3, 0.28)
  s.cyl(wheel, s.mat(peel), radius, radius, 0.025, 0, 0, 0)
  const pith = s.mat('#fff6c0')
  s.cyl(wheel, pith, radius * 0.91, radius * 0.91, 0.027, 0, 0, 0)
  const pulp = s.mat(flesh)
  const wedge = new THREE.CylinderGeometry(radius * 0.81, radius * 0.81, 0.029, 5, 1, false, 0, 0.71)
  for (let i = 0; i < 8; i++) s.mesh(wheel, wedge, pulp).rotation.y = i * Math.PI / 4
}

// Trace the supplied Snow King artwork on a clear decal, with heavier strokes
// so the crown and ice cream stay legible from across the room.
function snowKing(ctx) {
  ctx.translate(512, 256)
  ctx.scale(1.32, 1.14)
  ctx.translate(-524, -270)
  ctx.strokeStyle = '#170f14'
  ctx.lineWidth = 10
  ctx.lineJoin = ctx.lineCap = 'round'
  const paint = (path, fill, outline = true) => {
    const shape = new Path2D(path)
    ctx.fillStyle = fill
    ctx.fill(shape)
    if (outline) ctx.stroke(shape)
  }
  paint('M500 251 Q452 301 448 369 Q532 416 630 370 Q626 296 582 247Z', '#dc0037')
  paint('M531 269 Q505 298 455 277 C424 265 430 310 469 312 C445 422 620 430 613 344 C645 349 623 280 591 285 Q565 289 550 270Z', 'white')
  paint('M440 229 L456 228 L470 395 L458 395Z', '#ffc543')
  paint('M417 190 Q439 184 462 190 L455 244 Q447 251 438 244Z', '#ffbb27')
  paint('M417 192 Q414 181 423 178 Q416 165 427 161 Q428 134 440 145 Q459 151 453 168 Q465 173 460 181 Q477 204 417 192Z', 'white')
  paint('M483 229 C483 164 600 164 601 229 C601 293 483 293 483 229Z', 'white')
  paint('M522 183 L513 155 Q510 141 525 153 L533 165 L541 145 L551 165 L565 151 L558 183Z', 'white')
  paint('M525 210v14 M562 210v10 M523 248 Q550 268 572 244', 'transparent')
  paint('M542 221 Q527 248 573 229Z', '#ea8802', false)
  paint('M504 233 Q511 220 524 247 Q502 247 504 233', '#e00044', false)
}

function lemonade(s, cup, { plastic, ice, edge }) {
  const juice = s.mat('#fff396', undefined, { emissive: 0x5a4306, transparent: true, opacity: 0.86 })
  s.cyl(cup, juice, 0.148, 0.107, 0.358, 0, 0.198, 0)
  citrus(s, cup, '#ffd700', '#ffe847', 0.104, -0.064, 0.382, -0.05)
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3
    s.box(cup, ice, 0.099, 0.079, 0.096, 0.075 * Math.cos(a), 0.378, 0.075 * Math.sin(a), 0.014)
      .rotation.set(0.2, a, 0.3)
  }
  const logo = s.basic('#ffffff', undefined, { map: s.texture(1024, 512, snowKing), alphaTest: 0.45 })
  const band = new THREE.CylinderGeometry(0.158, 0.114, 0.398, 48, 1, true)
  s.mesh(cup, band, logo, 0, 0.218, 0).rotation.y = labelAngle
  s.cyl(cup, plastic, 0.155, 0.112, 0.398, 0, 0.218, 0)
  s.ball(cup, plastic, 0.156, 0.068, 0.156, 0, 0.415, 0)
  rim(s, cup, edge, 0.159, 0.418, 0.009)
  s.rod(cup, s.mat('#ed1437'), [0.035, 0.389, 0], [0.105, 0.597, 0], 0.016)
}

function bendableStraw(s, can) {
  const straw = s.hit(s.group(can, 0, 0.433, 0.055), 'straw')
  const plastic = s.mat('#ffffff', undefined, { roughness: 0.36 })
  s.cyl(straw, plastic, 0.015, 0.015, 0.15, 0, 0.073, 0)
  // Spread the angle across the accordion folds so the mouthpiece follows the bend.
  const fold = new THREE.LatheGeometry([
    new THREE.Vector2(0.014, -0.007), new THREE.Vector2(0.019, 0),
    new THREE.Vector2(0.014, 0.007),
  ], 16)
  const ribs = []
  let joint = s.group(straw, 0, 0.148, 0)
  for (let i = 0; i < 7; i++) {
    ribs.push(joint)
    s.mesh(joint, fold, plastic, 0, 0.004, 0)
    joint = s.group(joint, 0, 0.008, 0)
  }
  s.cyl(joint, plastic, 0.015, 0.015, 0.126, 0, 0.063, 0)
  s.cyl(joint, s.mat('#44444c'), 0.011, 0.011, 0.001, 0, 0.126, 0)
  const hit = s.basic(0, 0, { visible: false })
  s.cyl(straw, hit, 0.038, 0.038, 0.19, 0, 0.1, 0)
  s.cyl(joint, hit, 0.035, 0.035, 0.14, 0, 0.065, 0)

  const angles = [-1.08, 0, 1.08]
  const duration = 0.32
  let index = 0, start = angles[0], elapsed = duration
  for (const rib of ribs) rib.rotation.z = start / ribs.length
  return {
    get moving() {
      return elapsed < duration
    },
    bend() {
      start = ribs[0].rotation.z * ribs.length
      index = (index + 1) % angles.length
      elapsed = 0
    },
    update(dt) {
      if (elapsed >= duration) return
      elapsed += dt
      const t = THREE.MathUtils.smootherstep(elapsed, 0, duration)
      const angle = THREE.MathUtils.lerp(start, angles[index], t)
      for (const rib of ribs) rib.rotation.z = angle / ribs.length
    },
  }
}

function cola(s, can) {
  const metal = s.mat('#e4e9fa', undefined, { metalness: 0.65, roughness: 0.24 })
  const wrap = s.texture(1024, 512, (ctx) => {
    ctx.fillStyle = '#0047b9'
    ctx.fillRect(0, 0, 1024, 512)
    ctx.translate(512, 205)
    ctx.save()
    ctx.scale(1, 1.18)
    ctx.beginPath()
    ctx.arc(0, 0, 136, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(0, 0, 123, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = '#eb1237'
    ctx.fill(new Path2D('M-130 5 C-60 -77 40 45 130 -45 V-130 H-130Z'))
    ctx.fillStyle = '#0051b7'
    ctx.fill(new Path2D('M-130 45 C-40 -45 60 77 130 -5 V130 H-130Z'))
    ctx.restore()
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'
    ctx.font = '900 96px Arial, sans-serif'
    ctx.fillText('PEPSI', 0, 255, 296)
  })
  const enamel = s.mat('#ffffff', undefined, { map: wrap, roughness: 0.26, metalness: 0.22 })
  const blue = s.mat('#0047b9')
  s.cyl(can, enamel, 0.128, 0.128, 0.352, 0, 0.224, 0, 40).rotation.y = labelAngle
  s.cyl(can, blue, 0.128, 0.107, 0.023, 0, 0.037, 0)
  s.cyl(can, blue, 0.107, 0.128, 0.028, 0, 0.414, 0)
  rim(s, can, metal, 0.106, 0.026, 0.007)
  rim(s, can, metal, 0.107, 0.431, 0.008)
  s.cyl(can, metal, 0.106, 0.106, 0.008, 0, 0.428, 0)
  s.ball(can, s.mat('#271822'), 0.034, 0.003, 0.028, 0, 0.433, 0.055)
  s.box(can, metal, 0.047, 0.007, 0.079, 0, 0.436, -0.018, 0.003)
  return bendableStraw(s, can)
}

function crystal(s) {
  const glass = s.mat('#b9e7ff', '#d5efff', {
    transparent: true, depthWrite: false, opacity: 0.06, roughness: 0.055, envMapIntensity: 1.6,
  })
  // Keep the centre clear. Reflect the studio strip lights at grazing angles
  // without a screen-wide transmission pass for two small objects.
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <output_fragment>', `
      vec3 eye = normalize(vViewPosition);
      vec3 ray = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
      float fresnel = pow(1.0 - saturate(dot(eye, normal)), 2.5);
      vec2 direction = ray.xz / max(.001, length(ray.xz));
      // Broaden sub-pixel reflections on the stem and curved glass edges.
      float spread = 1. + 5. * min(1., length(fwidth(normal)));
      float strip = pow(saturate(dot(direction, normalize(vec2(-.9, -.43)))), 80. / spread);
      float glint = pow(saturate(dot(direction, normalize(vec2(.99, .12)))), 150. / spread);
      float light = (.68 * strip + .48 * glint) * smoothstep(.05, .42, length(ray.xz));
      float bevel = smoothstep(.65, .92, abs(normal.y));
      light += bevel * (.14 + .66 * pow(saturate(dot(normal.xz, vec2(-.8, .6)) * 2.4), 4.));
      vec3 reflection = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
      float shine = max(reflection.x, max(reflection.y, reflection.z));
      diffuseColor.a = min(.94, diffuseColor.a + .83 * fresnel + light + .6 * shine);
      outgoingLight = .33 * outgoingLight + reflection + vec3(.82, .95, 1.) * (.19 + light + .57 * fresnel);
      #include <output_fragment>
    `)
  }
  return glass
}

// Revolve a continuous section from the underside up over the lip and down
// the inner wall. The rounded transitions catch light as the glass tilts.
function glassware(s, cup, glass, profile) {
  const section = profile.map(([r, y]) => new THREE.Vector2(r, y))
  const shell = s.mesh(cup, new THREE.LatheGeometry(section, 64), glass)
  shell.renderOrder = 1
}

function orangeJuice(s, cup, { glass, ice }) {
  glassware(s, cup, glass, [
    [0, 0.019], [0.107, 0.019], [0.116, 0.022], [0.117, 0.03],
    [0.117, 0.046], [0.139, 0.385], [0.139, 0.391], [0.137, 0.395],
    [0.133, 0.396], [0.129, 0.393], [0.129, 0.385], [0.108, 0.065],
    [0.105, 0.055], [0.095, 0.05], [0, 0.05],
  ])
  const juice = s.mat('#ff8a00', undefined, { roughness: 0.21, emissive: 0xb32b00 })
  s.cyl(cup, juice, 0.124, 0.106, 0.277, 0, 0.194, 0)
  s.box(cup, ice, 0.101, 0.069, 0.104, -0.046, 0.334, 0, 0.013).rotation.set(0.24, 0.3, 0.16)
  citrus(s, cup, '#ff7900', '#ffad0b', 0.101, 0.112, 0.395, 0.014)
}

function bubbles(s, cup) {
  const fizz = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), s.basic('#fffee0'), 25)
  const matrix = new THREE.Matrix4()
  fizz.raycast = () => {}
  cup.add(fizz)
  s.update((time) => {
    if (!cup.visible) return
    for (let i = 0; i < fizz.count; i++) {
      const phase = (i * 0.618 + time * (0.44 + 0.09 * (i % 4))) % 1
      // Streams start at different depths to stay inside the tapered bowl.
      const start = 0.04 + (i % 5) * 0.17
      const height = start + (1 - start) * phase
      const angle = i * 2.4 + 0.1 * Math.sin(phase * 6)
      const radius = 0.15 * start
      const size = (0.004 + 0.003 * (i % 3)) * Math.sin(phase * Math.PI)
      matrix.makeScale(size, size, size)
      matrix.setPosition(radius * Math.cos(angle), 0.251 + 0.178 * height, radius * Math.sin(angle))
      fizz.setMatrixAt(i, matrix)
    }
    fizz.instanceMatrix.needsUpdate = true
  })
}

function cocktail(s, cup, { glass }) {
  glassware(s, cup, glass, [
    // A shallow conical foot rises directly into the stem.
    [0, 0.019], [0.121, 0.019], [0.125, 0.021], [0.125, 0.025],
    [0.119, 0.028], [0.025, 0.063], [0.019, 0.069], [0.017, 0.078],
    [0.017, 0.225], [0.019, 0.238], [0.023, 0.249],
    [0.204, 0.45], [0.207, 0.455], [0.205, 0.459], [0.2, 0.459],
    [0.196, 0.455], [0.018, 0.258], [0.01, 0.254], [0, 0.254],
  ])
  const punch = s.basic('#ffcd57', undefined, { transparent: true, opacity: 0.65, depthWrite: false })
  s.cyl(cup, punch, 0.173, 0.012, 0.178, 0, 0.34, 0, 40)
  rim(s, cup, s.basic('#ffe093'), 0.172, 0.429, 0.003)
  bubbles(s, cup)
  citrus(s, cup, '#62ba29', '#ccf361', 0.079, -0.161, 0.462, 0.01)
  s.rod(cup, s.mat('#f1bf72'), [0, 0.384, 0], [0.213, 0.555, 0], 0.005)
  s.ball(cup, s.mat('#dc0031', undefined, { roughness: 0.16 }), 0.047, 0.045, 0.047, 0.125, 0.485, 0)
}

function leatherCoaster(s, coaster) {
  const grain = s.texture(256, 256, (ctx) => {
    ctx.translate(128, 128)
    const hide = ctx.createRadialGradient(0, 0, 0, 0, 0, 128)
    hide.addColorStop(0, '#743b20')
    hide.addColorStop(0.8, '#a65c30')
    hide.addColorStop(0.96, '#91451f')
    hide.addColorStop(1, '#57301c')
    ctx.fillStyle = hide
    ctx.fillRect(-128, -128, 256, 256)
    // Small irregular pores in the hide also provide the bump texture.
    for (let i = 0; i < 5200; i++) {
      ctx.fillStyle = i % 3 ? '#3e160d30' : '#ffce9338'
      ctx.fillRect(Math.random() * 256 - 128, Math.random() * 256 - 128, 1 + Math.random() * 2, 1.5)
    }
    ctx.beginPath()
    ctx.arc(0, 0, 114, 0, Math.PI * 2)
    ctx.strokeStyle = '#653219'
    ctx.lineWidth = 8
    ctx.stroke()
    ctx.setLineDash([11, 2 * Math.PI * 114 / 40 - 11])
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#e5ac70'
    ctx.lineWidth = 3.5
    ctx.stroke()
  })
  const leather = s.mat('#ffffff', undefined, { map: grain, bumpMap: grain, bumpScale: 0.001, roughness: 0.71 })
  const edge = s.mat('#703719', undefined, { roughness: 0.52 })
  s.shadow(coaster, 0, 0.003, 0, 0.62, 0.55)
  // Keep the top at the original landing height for every drink.
  s.mesh(coaster, new THREE.CylinderGeometry(0.192, 0.19, 0.018, 64, 1, true), edge, 0, 0.01, 0)
  s.mesh(coaster, new THREE.CircleGeometry(0.192, 64), leather, 0, 0.019, 0).rotation.x = -Math.PI / 2
}

export function createDrinks(s, coaster, coffee) {
  leatherCoaster(s, coaster)
  // The hit area stays on the coaster even while the drink is airborne.
  s.cyl(coaster, s.basic(0, 0, { visible: false }), 0.181, 0.181, 0.305, 0, 0.171, 0)
  const plastic = s.mat('#d7f4ff', undefined, {
    transparent: true, opacity: 0.12, roughness: 0.08, depthWrite: false,
  })
  const ice = s.mat('#fffceb', undefined, {
    transparent: true, opacity: 0.69, roughness: 0.15, depthWrite: false,
  })
  const edge = s.basic('#ecfaff', undefined, { transparent: true, opacity: 0.61, depthWrite: false })
  const materials = { plastic, ice, edge, glass: crystal(s) }
  coffee.name = '咖啡'
  const models = [{ model: coffee, radius: 0.127 }]
  const menu = [
    ['蜜雪冰城柠檬水', lemonade, 0.112],
    ['百事可乐', cola, 0.106],
    ['橙汁', orangeJuice, 0.116],
    ['鸡尾酒', cocktail, 0.125],
  ]
  for (const [name, build, radius] of menu) {
    const model = s.group(coaster)
    model.name = name
    const straw = build(s, model, materials)
    model.visible = false
    models.push({ model, radius, straw })
  }
  let current = 0, elapsed = null
  const dropHeight = 0.1, fallTime = 0.21, rockTime = 0.4
  const tilt = THREE.MathUtils.degToRad(8)

  function pose(height, angle) {
    const { model, radius } = models[current]
    model.rotation.z = angle
    // Pivot on the low edge of the base, 0.019 units above the desk.
    model.position.y = height + radius * Math.abs(Math.sin(angle)) + 0.019 * (1 - Math.cos(angle))
  }

  return {
    get moving() {
      return elapsed !== null || !!models[current].straw?.moving
    },
    bendStraw() {
      models[current].straw?.bend()
    },
    next() {
      models[current].model.visible = false
      current = (current + 1) % models.length
      const { model } = models[current]
      model.visible = true
      elapsed = 0
      pose(dropHeight, tilt)
      return model.name
    },
    update(dt) {
      models[current].straw?.update(dt)
      if (elapsed === null) return false
      elapsed += dt
      if (elapsed < fallTime) {
        const t = elapsed / fallTime
        pose(dropHeight * (1 - t * t), tilt * (1 - 0.2 * t))
      } else if (elapsed < fallTime + rockTime) {
        const t = (elapsed - fallTime) / rockTime
        pose(0, tilt * 0.8 * (1 - t) ** 2 * Math.cos(2.25 * Math.PI * t))
      } else {
        pose(0, 0)
        elapsed = null
      }
    },
  }
}
