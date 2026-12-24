import * as T from 'three'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Cross-sections follow rounded rectangles. Changing their width and depth
// creates the convex upholstery, a tucked seam, and a concave lumbar shell.
function upholstered(s, parent, material, width, height, rings, curve = 0) {
  const positions = [],
    indices = [],
    uv = []
  const points = 64
  const power = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.56)
  const profile = (angle, r, z) => {
    const x = power(Math.cos(angle)) * r,
      y = power(Math.sin(angle)) * r
    return [(width * x) / 2, (height * y) / 2, z - curve * x * x]
  }
  rings.forEach(([radius, z], row) => {
    for (let i = 0; i <= points; i++) {
      const xyz = profile((i / points) * Math.PI * 2, radius, z)
      positions.push(...xyz)
      uv.push(xyz[0] / width + 0.5, xyz[1] / height + 0.5)
      const n = row * (points + 1) + i
      if (row && i) indices.push(n - points - 2, n - points - 1, n, n - points - 2, n, n - 1)
    }
  })
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  s.mesh(parent, g, material)
  return (fabric, radius, z, size) => {
    const points = Array.from(
      { length: 64 },
      (_, i) => new T.Vector3(...profile((i * Math.PI) / 32, radius, z))
    )
    s.mesh(parent, new T.TubeGeometry(new T.CatmullRomCurve3(points, true), 144, size, 6, true), fabric)
  }
}

function pedestal(s, chair, alloy, black) {
  const { group, rod, cyl, box, mat, shadow } = s
  const steel = mat(0x85869e, 0xa3918b, { roughness: 0.205, metalness: 0.78 })
  const base = group(chair)
  for (let i = 0; i < 5; i++) {
    const leg = group(base)
    leg.rotation.y = i * Math.PI * 0.4 + 0.21
    box(leg, alloy, 0.098, 0.073, 0.67, 0, 0.241, 0.355, 0.023).rotation.x = 0.18
    cyl(leg, alloy, 0.069, 0.061, 0.092, 0, 0.161, 0.668)
    cyl(leg, steel, 0.039, 0.039, 0.074, 0, 0.117, 0.668)
    const wheel = group(leg, 0, 0.085, 0.667)
    wheel.rotation.y = 0.4 + Math.sin(i * 2)
    rod(wheel, alloy, [0, 0, 0.04], [0, 0.046, 0], 0.048)
    for (const side of [-1, 1]) {
      const tire = cyl(wheel, black, 0.084, 0.084, 0.056, 0.05 * side, 0, 0.048)
      tire.rotation.z = Math.PI / 2
      cyl(wheel, alloy, 0.059, 0.059, 0.01, 0.077 * side, 0, 0.048).rotation.z = Math.PI / 2
      cyl(wheel, steel, 0.024, 0.024, 0.013, 0.081 * side, 0, 0.048).rotation.z = Math.PI / 2
    }
    shadow(leg, 0, 0.004, 0.706, 0.43, 0.33, 0.96)
  }
  cyl(base, alloy, 0.098, 0.121, 0.151, 0, 0.302, 0)
  cyl(base, black, 0.095, 0.105, 0.053, 0, 0.398, 0)
  cyl(base, steel, 0.059, 0.059, 0.22, 0, 0.51, 0)
  cyl(base, alloy, 0.146, 0.108, 0.084, 0, 0.598, 0)
  box(base, black, 0.59, 0.083, 0.61, 0, 0.641, 0, 0.033)
  rod(base, steel, [0, 0.59, 0], [0.51, 0.545, -0.06], 0.016)
  box(base, black, 0.187, 0.045, 0.077, 0.526, 0.545, -0.06, 0.018)
  // All five casters and their fixings share three opaque draws.
  base.updateWorldMatrix(true, true)
  const inverse = base.matrixWorld.clone().invert()
  for (const finish of [alloy, steel, black]) {
    const parts = []
    base.traverse((obj) => {
      if (obj.material === finish) parts.push(obj)
    })
    const shapes = parts.map((obj) => {
      const geometry = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone()
      return geometry.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, obj.matrixWorld))
    })
    parts.forEach((obj) => obj.removeFromParent())
    s.mesh(base, mergeBufferGeometries(shapes), finish)
  }
}

function weave(s, carpet) {
  const tex = s.texture(1024, 512, (c, w, h) => {
    c.fillStyle = carpet ? '#ebae99' : '#f5f0f1'
    c.fillRect(0, 0, w, h)
    if (carpet) {
      c.lineWidth = 223
      c.strokeStyle = '#372e6c'
      c.beginPath()
      c.moveTo(-35, 341)
      c.bezierCurveTo(355, 563, 535, -162, 1110, 158)
      c.stroke()
      c.fillStyle = '#f6ccb1'
      c.beginPath()
      c.arc(987, 526, 253, 0, Math.PI * 2)
      c.fill()
    }
    const image = c.getImageData(0, 0, w, h)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const value =
          0.76 +
          0.29 * Math.random() +
          0.09 * Math.sin(Math.PI * 0.5 * x + Math.floor(y / 3) * Math.PI) * Math.cos(y * 1.25)
        for (let j = 0; j < 3; j++) image.data[i + j] *= value
      }
    c.putImageData(image, 0, 0)
    if (carpet) {
      c.setLineDash([1.8, 3.2])
      c.lineWidth = 6
      c.strokeStyle = '#ffebd691'
      c.strokeRect(5, 5, w - 10, h - 10)
    }
  })
  return tex
}

export function chair(s) {
  const { root, group, box, mat, shadow } = s
  const rug = weave(s, true)
  const carpet = group(root, 0.285, 0.028, 1.555)
  carpet.rotation.y = -0.035
  const fibers = mat(0xd3bef1, 0xfffcf9, { map: rug, bumpMap: rug, bumpScale: 0.005, roughness: 0.91 })
  const warmth = { value: 0 }
  s.transition((k) => (warmth.value = k))
  fibers.onBeforeCompile = (shader) => {
    shader.uniforms.warmth = warmth
    shader.fragmentShader =
      'uniform float warmth;\n' +
      shader.fragmentShader.replace(
        '#include <output_fragment>',
        `
      vec2 p=vUv;
      float fiber=fract(sin(dot(floor(p*vec2(620.,281.)),vec2(36.77,29.35)))*438.79);
      vec3 rim=mix(vec3(.31,.001,.176),vec3(.02,.123,.24),smoothstep(.18,.9,p.x));
      outgoingLight+=rim*pow(abs(2.*p.x-1.),2.)*(1.-warmth)*(.18+fiber*.64);
      outgoingLight*=.72+.53*fiber;
      #include <output_fragment>
    `
      )
  }
  box(carpet, fibers, 4.72, 0.049, 2.01, 0, 0, 0, 0.02)
  const seam = mat(0x504269, 0x916369, { roughness: 0.84 })
  for (const side of [-1, 1]) {
    box(carpet, seam, 4.69, 0.026, 0.027, 0, 0.006, side * 1.003, 0.012)
    box(carpet, seam, 0.024, 0.026, 2, side * 2.358, 0.006, 0, 0.011)
  }
  const seat = group(root, -0.98, 0.055, 1.59)
  seat.rotation.y = -1.125
  seat.scale.setScalar(1.055)
  const alloy = mat(0x746789, 0x766f75, { roughness: 0.255, metalness: 0.58 })
  const black = mat(0x181529, 0x23202a, { roughness: 0.47 })
  const textile = weave(s, false)
  const cushion = mat(0xff5133, 0xed6937, {
    map: textile,
    bumpMap: textile,
    bumpScale: 0.0015,
    roughness: 0.8,
  })
  const shell = mat(0x443451, 0xa08888, { roughness: 0.48 })
  // The colored grazing light follows the convex piping and lumbar curve.
  for (const material of [shell, alloy, cushion]) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.warmth = warmth
      shader.fragmentShader =
        'uniform float warmth;\n' +
        shader.fragmentShader.replace(
          '#include <output_fragment>',
          `
        vec3 edge=mix(vec3(1.,.014,.41),vec3(.008,.9,1.),smoothstep(-.68,.56,normal.x));
        float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.2);
        outgoingLight+=rim*mix(edge*.77,vec3(.22,.18,.14),warmth);
        #include <output_fragment>
      `
        )
    }
  }
  cushion.emissive.setRGB(0.068, 0.008, 0.001)
  shadow(seat, 0, 0.002, 0, 2.52, 2.16, 0.96)
  pedestal(s, seat, alloy, black)
  const top = group(seat, 0, 0.76, 0)
  top.rotation.x = -Math.PI / 2
  const cap = [
    [0, -0.07],
    [0.84, -0.07],
    [0.95, -0.061],
    [0.986, -0.044],
    [1, -0.018],
    [1, 0.02],
    [0.974, 0.041],
    [0, 0.042],
  ]
  upholstered(s, top, black, 1.41, 1.2, cap)(alloy, 0.994, -0.022, 0.012)
  const pad = group(top, 0, 0, 0.106)
  upholstered(s, pad, cushion, 1.395, 1.193, [
    [0, -0.063],
    [0.96, -0.063],
    [1, -0.045],
    [1, 0.009],
    [0.98, 0.052],
    [0.91, 0.087],
    [0.71, 0.103],
    [0, 0.11],
  ])(cushion, 0.997, 0.003, 0.009)
  const back = group(seat, 0, 1.342, 0.603)
  back.rotation.x = 0.187
  upholstered(
    s,
    back,
    shell,
    1.35,
    0.9,
    [
      [0, -0.078],
      [0.9, -0.078],
      [0.97, -0.06],
      [1, -0.02],
      [0.99, 0.029],
      [0.95, 0.059],
      [0.84, 0.08],
      [0, 0.086],
    ],
    0.132
  )(alloy, 0.997, -0.015, 0.011)
  const liner = group(back, 0, 0, -0.086)
  upholstered(s, liner, cushion, 1.276, 0.832, cap, 0.12)
  // Bent mounting plate, visible on the outside of the chair.
  const bracket = new T.Shape()
  bracket.moveTo(0.09, 0.602)
  bracket.lineTo(0.555, 0.602)
  bracket.quadraticCurveTo(0.655, 0.602, 0.682, 0.737)
  bracket.lineTo(0.802, 1.336)
  bracket.lineTo(0.747, 1.336)
  bracket.lineTo(0.626, 0.751)
  bracket.quadraticCurveTo(0.61, 0.659, 0.547, 0.659)
  bracket.lineTo(0.09, 0.659)
  bracket.closePath()
  const rail = new T.ExtrudeGeometry(bracket, {
    depth: 0.143,
    bevelSize: 0.009,
    bevelThickness: 0.009,
    bevelSegments: 2,
  })
  s.mesh(seat, rail.rotateY(-Math.PI / 2), alloy, 0.071, 0, 0)
  for (const x of [-0.045, 0.045])
    s.cyl(seat, black, 0.017, 0.017, 0.025, x, 1.302, 0.803, 10).rotation.x = Math.PI / 2
}
