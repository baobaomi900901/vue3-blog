import * as THREE from 'three'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { animateCat, rigTail } from './catMotion'
import { groom } from './coat'
import { createEyes } from './catEyes'
import { createPetHearts, createSleepBubble } from './catBubble'
import { coat, tabbyFur } from './tabby'

const cream = 0xffe7bb
const ink = 0x561e13

// Paint markings in local space before joining the static parts of each moving piece.
function paint(geo, pigment, part = 0) {
  const { position, uv } = geo.attributes
  const colors = new Float32Array(position.count * 3)
  const tone = new THREE.Color()
  for (let i = 0; i < position.count; i++) {
    const hex =
      typeof pigment === 'function'
        ? pigment(position.getX(i), position.getY(i), position.getZ(i), uv.getX(i))
        : pigment
    tone
      .setHex(hex)
      .convertSRGBToLinear()
      .toArray(colors, i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.setAttribute('coatPart', new THREE.BufferAttribute(new Float32Array(position.count).fill(part), 1))
  return geo
}

function oval(color, x, y, z, rx, ry, rz, n = 12, part) {
  const geo = new THREE.SphereGeometry(1, n, n / 2 + 2)
  return paint(geo, color, part).scale(rx, ry, rz).translate(x, y, z)
}

function stroke(points, radius, color, steps, sides, taper, part, flare = 0) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const tube = new THREE.TubeGeometry(curve, steps, radius, sides)
  const { position, normal, uv } = tube.attributes
  const point = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i)
    const base = flare * (1 - THREE.MathUtils.smoothstep(u, 0, 0.21))
    point.fromBufferAttribute(normal, i).multiplyScalar(radius * (1 - taper) * u - base)
    position.setXYZ(i, position.getX(i) - point.x, position.getY(i) - point.y, position.getZ(i) - point.z)
  }
  return paint(tube, color, part)
}

// Each cross-section has height, width/depth radii and a centre offset.
// Offset sections let the back taper into a neck and give the ears their outward lean.
function contour(rows, segments, pigment, part) {
  const geo = new THREE.LatheGeometry(
    rows.map(([y, r]) => new THREE.Vector2(r, y)),
    segments
  )
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [y, r, d, z = 0, x = 0] = rows[i % rows.length]
    p.setXYZ(i, x + p.getX(i), y, z + (p.getZ(i) * d) / r)
  }
  smoothSeam(geo, rows.length, segments)
  return paint(geo, pigment, part)
}

function smoothSeam(geo, count = geo.parameters.points.length, segments = geo.parameters.segments) {
  geo.computeVertexNormals()
  // The lathe repeats its UV seam; reunite the normals after reshaping the profile.
  const normal = geo.attributes.normal
  const v = new THREE.Vector3()
  const other = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    const end = i + count * segments
    v.fromBufferAttribute(normal, i).add(other.fromBufferAttribute(normal, end)).normalize()
    normal.setXYZ(i, v.x, v.y, v.z)
    normal.setXYZ(end, v.x, v.y, v.z)
  }
}

// Surface detail follows the geometry when orbiting, highlights follow the camera.
function finish(material, warmth, effect) {
  material.customProgramCacheKey = () => effect
  material.onBeforeCompile = (shader) => {
    shader.uniforms.warmth = warmth
    shader.vertexShader =
      'varying vec3 localPos;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n localPos = position;')
    shader.fragmentShader =
      'varying vec3 localPos;\nuniform float warmth;\n' +
      shader.fragmentShader.replace(
        '#include <output_fragment>',
        `
        vec3 V = normalize(vViewPosition);
        float facing = clamp(dot(normal, V), 0.0, 1.0);
        vec3 N = normal - V * facing;
        vec3 magenta = mix(vec3(1.0, 0.012, 0.41), vec3(1.0, 0.55, 0.23), warmth);
        vec3 cyan = mix(vec3(0.012, 1.1, 1.4), vec3(0.35, 0.51, 1.0), warmth);
        ${effect}
        #include <output_fragment>
      `
      )
  }
  return material
}

function pedestal(s, group, warmth) {
  const spun = (material, profile) =>
    s.mesh(
      group,
      new THREE.LatheGeometry(
        profile.map((p) => new THREE.Vector2(...p)),
        48
      ),
      material
    )
  const metal = finish(
    s.mat(0x9392b8, 0xc9ada4, { roughness: 0.25, metalness: 0.82 }),
    warmth,
    `
    // Soft bands from the studio's vertical neon strips in satin metal.
    float x = N.x;
    float side = 1.0 - abs(normal.y);
    float brush = 0.96 + 0.04 * sin(2200.0 * localPos.y);
    vec3 bands = magenta * (0.53 * exp(-pow(abs(x + 0.62) * 7.0, 2.0)) +
                           0.12 * exp(-pow(abs(x + 0.9) * 20.0, 2.0))) +
                 cyan * (0.93 * exp(-pow(abs(x - 0.81) * 16.0, 2.0)) +
                         0.12 * exp(-pow(abs(x - 0.68) * 4.0, 2.0))) +
                 vec3(0.33, 0.24, 0.38) * exp(-pow(abs(x + 0.18) * 11.0, 2.0));
    float top = max(0.0, normal.y);
    vec3 sweep = mix(magenta, cyan, smoothstep(-0.25,0.25, localPos.x + localPos.z * 0.4));
    outgoingLight += brush * (bands * side + sweep * top * (0.043 + 0.11 * (1.0-facing)));
    outgoingLight *= 1.0 - 0.69 * smoothstep(0.47, 0.87, localPos.y);
  `
  )
  const trim = s.mat(0x252140, 0x343052, { roughness: 0.55 })
  s.shadow(group, 0, 0.008, 0, 1.92, 1.73, 0.87)
  s.cyl(group, trim, 0.424, 0.416, 0.021, 0, 0.012, 0, 48)
  spun(metal, [
    [0, 0.012],
    [0.417, 0.012],
    [0.445, 0.024],
    [0.445, 0.066],
    [0.443, 0.078],
    [0.432, 0.085],
    [0.148, 0.097],
    [0.129, 0.099],
    [0.128, 0.123],
    [0.119, 0.132],
    [0.089, 0.135],
    [0.089, 0.64],
    [0.097, 0.645],
    [0.098, 0.662],
    [0.08, 0.67],
    [0.08, 0.775],
    [0.139, 0.778],
    [0.172, 0.807],
    [0.279, 0.834],
    [0.42, 0.854],
    [0.436, 0.881],
  ])
  s.cyl(group, trim, 0.123, 0.116, 0.06, 0, 0.75, 0)
  s.cyl(group, trim, 0.092, 0.092, 0.017, 0, 0.144, 0)
  // Gussets beneath the seat and a small adjustment lever behind the stem.
  for (const direction of [-1, 1]) {
    s.rod(group, metal, [direction * 0.113, 0.748, 0], [direction * 0.36, 0.868, 0], 0.023)
  }
  s.rod(group, metal, [0.09, 0.752, -0.04], [0.437, 0.681, -0.1], 0.016)
  s.box(group, trim, 0.136, 0.038, 0.108, 0.442, 0.68, -0.1, 0.017).rotation.z = -0.18
  s.cyl(group, trim, 0.52, 0.47, 0.054, 0, 0.891, 0, 48)
  const velvet = finish(
    s.mat(0x343098, 0x383889, { roughness: 0.94 }),
    warmth,
    `
    // Seed the nap in local coordinates so it stays still during camera movement.
    vec3 p = floor(localPos * 240.0);
    float fleck = fract(sin(dot(p, vec3(12.9898,78.233,30.195))) * 4375.23);
    float sheen = pow(1.0 - facing, 2.3);
    float upper = max(0.0, normal.y);
    vec3 edge = mix(magenta, cyan, smoothstep(-0.74,0.65,N.x));
    outgoingLight += (0.22 * edge * sheen + vec3(0.068,0.026,0.17) * upper);
    outgoingLight *= (0.79 + 0.38 * fleck) * mix(0.56,1.0,smoothstep(0.91,1.16,localPos.y));
    outgoingLight *= 1.0 - upper * 0.78 * (1.0 - smoothstep(0.13,0.49,length(localPos.xz)));
  `
  )
  spun(velvet, [
    [0, 0.91],
    [0.49, 0.91],
    [0.532, 0.925],
    [0.55, 0.96],
    [0.55, 1.097],
    [0.544, 1.12],
    [0.52, 1.146],
    [0.464, 1.163],
    [0.35, 1.179],
    [0, 1.18],
  ])
  const piping = s.mat(0x403f90, 0x514da4)
  for (const y of [0.956, 1.11]) {
    const edge = s.mesh(group, new THREE.TorusGeometry(0.547, 0.006, 6, 48), piping, 0, y, 0)
    edge.rotation.x = Math.PI / 2
  }
  // A single mesh for the short runs of thread just inside the upper seam.
  const stitch = new THREE.CylinderGeometry(0.0026, 0.0026, 0.024, 5, 1, true)
  const thread = Array.from({ length: 84 }, (_, i) =>
    stitch
      .clone()
      .rotateZ(Math.PI / 2)
      .translate(0, 1.089, 0.55)
      .rotateY((i * 2 * Math.PI) / 84)
  )
  s.mesh(group, mergeBufferGeometries(thread), s.mat(0x7a74d8, 0x766dc9))
  s.shadow(group, -0.012, 1.182, 0.044, 1.11, 0.94, 0.91)
  s.shadow(group, -0.306, 1.181, 0.099, 0.45, 0.55, 0.88)
}

// Hip centre (y, z) and radii, followed by paw spacing, depth offset and radius.
const poses = {
  sit: { hip: [0.197, -0.094, 0.197, 0.229], forepaw: [0.091, 0.294, 0.094], hindpaw: [0.219, 0.095, 0.137] },
  sleep: {
    hip: [0.16, -0.149, 0.16, 0.229],
    forepaw: [0.079, 0.289, 0.078],
    hindpaw: [0.144, -0.071, 0.078],
  },
  stretch: {
    hip: [0.299, -0.209, 0.258, 0.174],
    forepaw: [0.112, 0.396, 0.09],
    hindpaw: [0.153, -0.217, 0.105],
  },
}

// Corresponding cross sections keep the shoulders connected to the neck
// as the spine curves down over the tucked forepaws.
function bodyPose(pose) {
  const {
    hip: [hipY, hipZ, hipHeight, hipDepth],
    forepaw,
    hindpaw,
  } = poses[pose]
  const lying = pose !== 'sit'
  const stretch = pose === 'stretch'
  const chest = contour(
    lying
      ? [
          [0.008, 0.151, 0.17, -0.112],
          [0.035, 0.201, 0.251, -0.092],
          [0.075, 0.244, 0.291, -0.089],
          [0.112, 0.258, 0.324, -0.084],
          [0.152, 0.263, 0.341, -0.073],
          [0.202, 0.26, 0.352, -0.066],
          [0.249, 0.258, 0.341, -0.064],
          [0.292, 0.248, 0.327, -0.058],
          [0.331, 0.236, 0.312, -0.056],
          [0.363, 0.216, 0.291, -0.055],
          [0.396, 0.185, 0.262, -0.059],
          [0.422, 0.147, 0.211, -0.063],
          [0.44, 0.104, 0.152, -0.063],
          [0.45, 0.067, 0.091, -0.074],
          [0.456, 0.001, 0.001, -0.083],
        ]
      : [
          [0.008, 0.123, 0.126, -0.088],
          [0.033, 0.186, 0.202, -0.105],
          [0.09, 0.214, 0.249, -0.091],
          [0.153, 0.235, 0.303, -0.06],
          [0.247, 0.246, 0.335, -0.026],
          [0.327, 0.245, 0.343, -0.012],
          [0.373, 0.244, 0.338, 0.002],
          [0.418, 0.241, 0.324, 0.019],
          [0.46, 0.237, 0.302, 0.041],
          [0.497, 0.232, 0.278, 0.063],
          [0.531, 0.226, 0.252, 0.087],
          [0.566, 0.217, 0.224, 0.111],
          [0.598, 0.202, 0.201, 0.13],
          [0.635, 0.176, 0.17, 0.149],
          [0.684, 0.122, 0.117, 0.17],
        ],
    56,
    0xffffff,
    coat.body
  )
  if (stretch) {
    // The sternum stays low as the pelvis rises along the back.
    const p = chest.attributes.position
    for (let i = 0; i < p.count; i++) {
      const rise = THREE.MathUtils.smoothstep(-p.getZ(i), -0.16, 0.32)
      p.setY(i, 0.034 + p.getY(i) * 0.8 + rise * 0.352)
    }
    chest.scale(0.88, 1, 1.06)
    smoothSeam(chest)
  }
  const torso = [chest],
    paws = []
  for (const side of [-1, 1]) {
    const leg = contour(
      lying
        ? [
            [0.033, 0.06, 0.07, 0.244, -side * 0.014],
            [0.052, 0.072, 0.09, 0.229],
            [0.078, 0.079, 0.106, 0.21, side * 0.016],
            [0.108, 0.082, 0.113, 0.193, side * 0.023],
            [0.136, 0.086, 0.113, 0.177, side * 0.024],
            [0.166, 0.087, 0.106, 0.164, side * 0.019],
            [0.209, 0.087, 0.095, 0.16, side * 0.013],
            [0.253, 0.065, 0.082, 0.14],
            [0.292, 0.034, 0.053, 0.13],
          ]
        : [
            [0.04, 0.056, 0.06, 0.257],
            [0.093, 0.061, 0.067, 0.257],
            [0.177, 0.057, 0.068, 0.254],
            [0.239, 0.063, 0.075, 0.246],
            [0.308, 0.069, 0.077, 0.239],
            [0.399, 0.078, 0.088, 0.222],
            [0.458, 0.081, 0.092, 0.203],
            [0.515, 0.066, 0.08, 0.182],
            [0.556, 0.035, 0.048, 0.167],
          ],
      26,
      0xffffff,
      coat.leg
    )
    if (stretch) {
      const p = leg.attributes.position
      for (let i = 0; i < p.count; i++) {
        const reach = 1 - THREE.MathUtils.smoothstep(p.getY(i), 0.037, 0.205)
        p.setZ(i, p.getZ(i) + 0.16 * reach)
        p.setX(i, p.getX(i) + side * 0.031 * reach)
      }
      smoothSeam(leg)
    }
    leg.translate(side * 0.09, 0, 0)
    // Coat coordinates are evaluated after merging so stripes align over the hip.
    paws.push(leg)
    torso.push(oval(0xffffff, side * 0.15, hipY, hipZ, 0.141, hipHeight, hipDepth, 36, coat.body))
    for (const front of [true, false]) {
      const parts = front ? paws : torso
      const [spacing, z, depth] = front ? forepaw : hindpaw
      const x = side * spacing
      const height = front ? 0.061 : 0.056
      parts.push(
        oval(
          (x, y) => (y > 0.45 ? 0xfea43b : 0xffbf65),
          x,
          height,
          z,
          front ? 0.082 : 0.071,
          height,
          depth,
          24,
          coat.short
        )
      )
      for (const toe of [-1, 0, 1]) {
        // Tuck the wrists in and turn the outer toes back toward the chest.
        const tucked = pose === 'sleep'
        const offset = tucked ? toe * 0.034 - side * 0.014 : toe * (front ? 0.046 : 0.037)
        const reach = tucked ? 0.04 - side * toe * 0.014 : front ? 0.07 : 0.101
        const tip = z + reach + (toe === 0 ? 0.009 : 0)
        const pad = oval(
          (x, y) => (y < -0.4 ? 0xe88431 : 0xffce81),
          x + offset,
          height * 0.78,
          tip,
          front ? 0.036 : 0.03,
          height * 0.78,
          lying ? 0.041 : 0.052,
          16,
          coat.short
        )
        parts.push(pad)
      }
    }
  }
  return [mergeBufferGeometries(torso), mergeBufferGeometries(paws)]
}

function poseMesh(s, cat, fur, body, rest, stretch) {
  body.morphAttributes.position = [rest.attributes.position, stretch.attributes.position]
  body.morphAttributes.normal = [rest.attributes.normal, stretch.attributes.normal]
  const { position, color } = body.attributes
  for (let i = 0; i < position.count; i++) {
    const shade = 0.51 + 0.49 * THREE.MathUtils.smoothstep(position.getY(i), 0.003, 0.079)
    color.setXYZ(i, color.getX(i) * shade, color.getY(i) * shade, color.getZ(i) * shade)
  }
  return s.mesh(cat, body, fur)
}

function earShell(side) {
  const rows = [
    [0.065, 0.111, 0.079, -0.024, 0.142 * side],
    [0.142, 0.104, 0.067, -0.023, 0.157 * side],
    [0.186, 0.091, 0.062, -0.022, 0.172 * side],
    [0.214, 0.08, 0.057, -0.022, 0.184 * side],
    [0.242, 0.066, 0.049, -0.021, 0.194 * side],
    [0.276, 0.048, 0.038, -0.02, 0.205 * side],
    [0.298, 0.035, 0.031, -0.02, 0.211 * side],
    [0.315, 0.024, 0.022, -0.021, 0.215 * side],
    [0.325, 0.014, 0.014, -0.023, 0.216 * side],
    [0.329, 0.001, 0.001, -0.025, 0.216 * side],
  ]
  const segments = 44
  const shell = contour(
    rows,
    segments,
    (x, y, z, u) => {
      const edge = Math.min(u, 1 - u)
      if (y > 0.319 || edge > 0.198) return 0xed7421
      if (y > 0.301 || edge > 0.139) return 0xffcf7e
      if (y < 0.191 || edge > 0.09) return 0xb94b34
      return y < 0.233 ? 0xe16b55 : 0xff9781
    },
    coat.short
  )
  const { position, uv } = shell.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i)
    const cup = 1 - THREE.MathUtils.smoothstep(Math.min(u, 1 - u), 0.019, 0.15)
    const taper = 1 - THREE.MathUtils.smoothstep(position.getY(i), 0.195, 0.301)
    position.setZ(i, position.getZ(i) - 0.045 * cup * taper)
  }
  smoothSeam(shell, rows.length, segments)
  return shell
}

function createEar(s, head, fur, side) {
  const parts = [earShell(side)]
  // A few fine hairs at the inside edge of each ear.
  for (let i = 0; i < 3; i++) {
    parts.push(
      stroke(
        [
          [side * (0.172 + 0.011 * i), 0.159, 0.026],
          [side * (0.187 + 0.009 * i), 0.193 + 0.004 * i, 0.025],
          [side * (0.176 + 0.012 * i), 0.212 + 0.011 * i, 0.028],
        ],
        0.006,
        0xffca74,
        8,
        6,
        0.08
      )
    )
  }
  // Keep the shell and its hairs in the same frame around the ear base.
  const pivot = s.group(head, 0.15 * side, 0.127, -0.024)
  const ear = s.mesh(pivot, mergeBufferGeometries(parts), fur)
  ear.position.copy(pivot.position).negate()
  return ear
}

function lip(side) {
  return [
    [0, -0.069, 0.244],
    [side * 0.012, -0.082, 0.24],
    [side * 0.033, -0.088, 0.242],
    [side * 0.061, -0.078, 0.246],
  ]
}

// The upper boundary follows the smile. Open the lower edge down and
// back toward the chin, with a small rounded tongue just inside the lip.
function yawnMouth() {
  const geo = new THREE.PlaneGeometry(1, 1, 56, 30)
  const { position, uv } = geo.attributes
  const closed = position.clone()
  const colors = new Float32Array(position.count * 3)
  const smile = new THREE.CatmullRomCurve3(lip(1).map((p) => new THREE.Vector3(...p)))
  const tint = new THREE.Color()
  const throat = new THREE.Color(0x8b3042)
  const pink = new THREE.Color(0xff8695)
  const edge = new THREE.Color(ink)
  const halfWidth = smile.getPointAt(0.77).x
  const { smoothstep, lerp } = THREE.MathUtils
  const top = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    const u = 2 * uv.getX(i) - 1
    const v = 1 - uv.getY(i)
    smile.getPointAt(0.77 * Math.abs(u), top)
    const x = Math.sign(u) * top.x
    const round = Math.sqrt(Math.max(0, 1 - (x / halfWidth) ** 2))
    const bottom = lerp(top.y, -0.162, round)
    const y = lerp(top.y, bottom, v)
    const tongue = 1 - smoothstep(Math.hypot(x / 0.028, (y + 0.158) / 0.021), 0.86, 1.04)
    const rim = smoothstep(v, 0.91, 1)
    const z = lerp(top.z, 0.207, v * v * round) + 0.006 * tongue
    closed.setXYZ(i, x, top.y, top.z)
    position.setXYZ(i, x, y, z)
    tint
      .setHex(0x351326)
      .lerp(throat, v)
      .lerp(pink, tongue)
      .lerp(edge, rim)
      .convertSRGBToLinear()
      .toArray(colors, i * 3)
  }
  geo.computeVertexNormals()
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.setAttribute('position', closed)
  geo.morphAttributes.position = [position]
  return geo
}

function createExpression(s, head, fur, ears) {
  const jaw = s.group(head, 0, -0.067, 0.04)
  s.mesh(jaw, oval(cream, 0, -0.039, 0.13, 0.082, 0.052, 0.05, 26), fur)
  const mouth = s.mesh(head, yawnMouth(), s.basic(0xffffff, 0xffffff, { vertexColors: true }))
  return (yawn, left, right) => {
    jaw.rotation.x = 0.36 * yawn
    jaw.position.z = 0.04 + 0.006 * yawn
    jaw.scale.x = 1 - 0.16 * yawn
    mouth.visible = yawn > 0.001
    mouth.morphTargetInfluences[0] = yawn
    ears[0].parent.rotation.set(-0.09 * left, 0.055 * left, 0.15 * left)
    ears[1].parent.rotation.set(-0.09 * right, -0.055 * right, -0.15 * right)
  }
}

function tabbyHead() {
  const face = oval(0xffffff, 0, 0, 0, 0.259, 0.226, 0.225, 80, coat.face)
  const p = face.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    // Rounded cheeks, a softer jawline and shallow eye sockets.
    const cheek = Math.exp(-(((y + 0.04) / 0.085) ** 2))
    const socket = Math.exp(-(((Math.abs(x) - 0.102) / 0.063) ** 2 + (y / 0.054) ** 2))
    p.setX(i, x * (0.974 + 0.085 * cheek))
    p.setZ(i, z + (0.008 * cheek - 0.014 * socket) * THREE.MathUtils.smoothstep(z, 0, 0.16))
  }
  face.computeVertexNormals()
  const parts = [face]
  for (const side of [-1, 1]) {
    parts.push(
      oval(cream, side * 0.051, -0.069, 0.194, 0.078, 0.054, 0.052, 28, coat.short),
      stroke(lip(side), 0.0039, ink, 12, 6, 0.42)
    )
    for (const i of [-1, 0, 1]) {
      const h = -0.066 + 0.014 * i
      const base = 0.084 + (i === 0 ? 0.015 : 0)
      parts.push(
        oval(0xb56431, base * side, h, 0.237 - (i === 0 ? 0.006 : 0), 0.004, 0.0037, 0.004, 10),
        stroke(
          [
            [base * side, h, 0.231],
            [0.15 * side, -0.061 + 0.025 * i, 0.233],
            [0.261 * side, -0.063 + 0.047 * i, 0.209],
            [(0.362 - 0.014 * i * i) * side, -0.089 + 0.076 * i, 0.168],
          ],
          0.0038,
          0xffebc9,
          20,
          6,
          0.18
        )
      )
    }
  }
  const nose = contour(
    [
      [-0.072, 0.003, 0.003, 0.242],
      [-0.06, 0.018, 0.013, 0.242],
      [-0.047, 0.03, 0.016, 0.242],
      [-0.039, 0.032, 0.014, 0.241],
      [-0.033, 0.024, 0.01, 0.24],
      [-0.032, 0.001, 0.001, 0.238],
    ],
    24,
    (x, y) => (y < -0.055 ? 0xc04638 : 0xf47365)
  )
  parts.push(nose, oval(0xffad96, -0.007, -0.042, 0.256, 0.009, 0.003, 0.002))
  for (const side of [-1, 1]) parts.push(oval(0x972f2c, 0.021 * side, -0.052, 0.252, 0.0046, 0.003, 0.002))
  return mergeBufferGeometries(parts)
}

function stripedTail() {
  // Keep the curl clear of the cushion and lift the tip above the navigation.
  const path = [
    [0, 0, 0],
    [0.128, -0.044, 0.046],
    [0.237, -0.099, 0.121],
    [0.35, -0.116, 0.21],
    [0.414, -0.205, 0.332],
    [0.395, -0.298, 0.449],
    [0.315, -0.331, 0.51],
    [0.253, -0.312, 0.53],
  ]
  // Flare the first rings into the fur on the rump.
  const tube = stroke(path, 0.076, 0xffffff, 96, 20, 0.68, coat.tail, 0.043)
  tube.computeVertexNormals()
  const tip = oval(0xffffff, ...path[path.length - 1], 0.0517, 0.0517, 0.0517, 24, coat.tail)
  const uv = tip.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1)
  return {
    geometry: mergeBufferGeometries([tube, tip]),
    curve: new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p))),
  }
}

export function createCat(s, camera, canvas, reduced, requestFrame) {
  const warmth = { value: 0 }
  s.transition((k) => {
    warmth.value = k
  })
  const seat = s.group(s.root, 2.135, 0.052, 1.32)
  seat.scale.setScalar(1.1)
  pedestal(s, seat, warmth)
  const anchor = s.group(seat, 0, 1.174, 0)
  const cat = s.group(anchor, 0, 0, 0.014)
  const { base: fur, strands, jaw } = tabbyFur(s, warmth)
  const sitting = bodyPose('sit'),
    sleeping = bodyPose('sleep'),
    stretch = bodyPose('stretch')
  const trunk = poseMesh(s, cat, fur, sitting[0], sleeping[0], stretch[0])
  const paws = poseMesh(s, cat, fur, sitting[1], sleeping[1], stretch[1])
  const head = s.group(cat, 0.027, 0.688, 0.198)
  const face = s.mesh(head, tabbyHead(), fur)
  const eyes = createEyes(s, head, warmth)
  const ears = [-1, 1].map((side) => createEar(s, head, fur, side))
  const expression = createExpression(s, head, fur, ears)
  const { geometry, curve } = stripedTail()
  const tail = rigTail(anchor, geometry, fur, curve)
  const tufts = [
    groom(face, strands),
    ...ears.map((ear) => groom(ear, strands)),
    groom(trunk, strands),
    groom(paws, strands),
    groom(tail.tail, strands, tail),
  ]
  s.hit(anchor, 'cat')
  s.hit(head, 'catHead')
  const bubble = createSleepBubble(s, anchor, camera, canvas, reduced)
  const hearts = createPetHearts(s, anchor, camera, canvas, reduced)
  return animateCat(camera, canvas, reduced, {
    requestFrame,
    cat,
    trunk,
    paws,
    head,
    jaw,
    eyes,
    tail,
    tufts,
    bubble,
    hearts,
    expression,
  })
}
