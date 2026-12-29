import * as T from 'three'

// Torso rings in mm: height, half-width, half-depth, centre Z, thigh bulge.
const sitting = [
  [695, 105, 105, 173, 0],
  [635, 183, 176, 149, 0],
  [566, 222, 228, 111, 0],
  [497, 238, 284, 63, 0],
  [418, 246, 331, 19, 4],
  [363, 244, 346, 0, 27],
  [305, 237, 351, -20, 62],
  [225, 225, 342, -39, 95],
  [160, 209, 322, -58, 103],
  [112, 186, 280, -73, 99],
]
const resting = [
  [458, 42, 60, -76, 0],
  [445, 111, 166, -63, 0],
  [411, 177, 254, -59, 0],
  [365, 224, 297, -55, 0],
  [319, 244, 324, -56, 0],
  [275, 256, 339, -58, 7],
  [229, 261, 354, -65, 21],
  [179, 261, 354, -73, 37],
  [132, 255, 346, -80, 42],
  [86, 236, 311, -87, 40],
]

// Tilt the stretch rings down towards the chest. The last value is the
// height drop from the ring centre to the front (and rise at the back).
const stretching = [
  [656, 49, 66, -120, 0, 44],
  [616, 133, 160, -112, 17, 90],
  [569, 194, 251, -98, 52, 116],
  [513, 226, 313, -90, 83, 127],
  [455, 244, 351, -89, 106, 137],
  [388, 253, 372, -89, 114, 151],
  [331, 255, 378, -95, 106, 155],
  [289, 250, 376, -107, 94, 163],
  [263, 238, 370, -115, 97, 156],
  [238, 215, 350, -124, 95, 144],
]

// From hock to sole: height, lateral offset, half-width, front Z, back Z,
// and optionally the downward slope from the raised pelvis to the knee.
// The toes draw under the flank in sleep and stay planted as the pelvis rises.
const legs = {
  sit: [
    [88, 143, 135, 136, -309],
    [76, 155, 115, 128, -273],
    [66, 202, 76, 222, -227],
    [45, 215, 78, 259, -187],
    [14, 217, 72, 248, -154],
    [0, 217, 58, 224, -120],
  ],
  sleep: [
    [69, 139, 131, 161, -356],
    [54, 144, 115, 102, -324],
    [37, 155, 97, 133, -290],
    [23, 159, 89, 132, -250],
    [10, 159, 80, 86, -211],
    [0, 159, 62, 63, -180],
  ],
  stretch: [
    [310, 147, 120, -39, -413, 0.4],
    [194, 160, 86, -117, -361, 0.29],
    [100, 165, 66, -76, -322],
    [62, 165, 79, -18, -312],
    [14, 165, 77, -7, -308],
    [0, 165, 61, -32, -282],
  ],
}

// Catmull-Clark on a closed control mesh. Reuse each edge point on both
// faces, including the inside seam where the belly divides into two legs.
function subdivide(points, faces) {
  const next = points.map(() => new T.Vector3())
  const degree = new Uint16Array(points.length)
  const edges = new Map()
  const quads = []
  for (const face of faces) {
    const center = new T.Vector3()
    for (const i of face) center.add(points[i])
    const middle = next.push(center.divideScalar(face.length)) - 1
    const rim = face.map((i, k) => {
      const j = face[(k + 1) % face.length]
      next[i].add(center).add(points[j])
      degree[i]++
      const key = Math.min(i, j) * points.length + Math.max(i, j)
      if (!edges.has(key)) {
        const point = points[i].clone().add(points[j]).multiplyScalar(0.25)
        edges.set(key, next.push(point) - 1)
      }
      const index = edges.get(key)
      next[index].addScaledVector(center, 0.25)
      return index
    })
    face.forEach((i, k) => quads.push([i, rim[k], middle, rim[(k + rim.length - 1) % rim.length]]))
  }
  degree.forEach((n, i) => next[i].divideScalar(n * n).addScaledVector(points[i], 1 - 2 / n))
  return [next, quads]
}

export function catBody(pose) {
  const points = []
  const faces = []
  const add = (x, y, z) => points.push(new T.Vector3(x, y, z)) - 1
  function bridge(top, bottom) {
    top.forEach((a, i) => {
      const j = (i + 1) % top.length
      faces.push([a, bottom[i], bottom[j], top[j]])
    })
  }
  const stretch = pose === 'stretch'
  const rows = stretch ? stretching : pose === 'sit' ? sitting : resting
  let waist
  for (const [height, width, depth, center, thigh, tilt = 0] of rows) {
    const ring = Array.from({ length: 20 }, (_, i) => {
      const angle = (i * Math.PI) / 10
      const flank = Math.cos(angle)
      const z = center + depth * flank
      const knee = stretch
        ? Math.exp(-(((z + 290) / 172) ** 2))
        : Math.exp(-((flank + 0.14) ** 2) / (pose === 'sit' ? 0.46 : 0.22))
      const x = Math.sin(angle) * (width + thigh * knee)
      if (pose === 'sit') {
        const seat = T.MathUtils.smoothstep(-z, -82, 285)
        const low = 1 - T.MathUtils.smoothstep(height, 112, 320)
        return add(x, height - 62 * seat * low, z)
      }
      return add(x, height - tilt * flank, z)
    })
    if (waist) bridge(waist, ring)
    else faces.push(ring)
    waist = ring
  }

  // Each leg inherits ten edges from the waist and six along the belly.
  // Traverse the shared belly edges in opposite directions on the two sides.
  const belly = Array.from({ length: 5 }, (_, i) => {
    const p = points[waist[10]].clone().lerp(points[waist[0]], (i + 1) / 6)
    return add(0, p.y, p.z)
  })
  for (const side of [1, -1]) {
    let loop =
      side === 1
        ? [...waist.slice(0, 11), ...belly]
        : [...waist.slice(10), waist[0], ...belly.slice().reverse()]
    for (const [height, spacing, width, front, back, slope = 0] of legs[pose]) {
      const ring = loop.map((_, i) => {
        const angle = (((side === 1 ? i : 10 - i) - 1) * Math.PI) / 8
        const x = spacing + width * Math.sin(angle)
        const z = T.MathUtils.lerp(back, front, (1 + Math.cos(angle)) / 2)
        if (pose === 'sit') {
          const heel = T.MathUtils.smoothstep(-z, -88, 302)
          const ankle = T.MathUtils.smoothstep(-z, -75, 195)
          const tuck = 1 - T.MathUtils.smoothstep(height, 45, 78)
          const pad = T.MathUtils.smoothstep(z, 42, 160) * (1 - T.MathUtils.smoothstep(height, 66, 76))
          const widthAtToe = T.MathUtils.lerp(x, 222 + 88 * Math.sin(angle), pad)
          return add(side * widthAtToe * (1 - 0.24 * heel - 0.12 * ankle * tuck), height * (1 - 0.74 * heel), z)
        }
        return add(side * x, height - slope * (z - back), z)
      })
      bridge(loop, ring)
      loop = ring
    }
    faces.push(loop.slice().reverse())
  }

  const [vertices, quads] = subdivide(...subdivide(points, faces))
  // Sculpt three toe lobes on each paw without adding separate meshes.
  // In the sleeping pose the paws fold flat under the belly.
  if (pose !== 'sleep') {
    for (const p of vertices) {
      const low = 1 - T.MathUtils.smoothstep(p.y, 73, 202)
      const offset = Math.abs(Math.abs(p.x) - (stretch ? 165 : 222))
      const groove = Math.exp(-(((offset - 22) / 9) ** 2))
      const outer = T.MathUtils.smoothstep(offset, 20, 40)
      if (stretch) {
        // Fill the transition from the outer thigh into the raised pelvis.
        const hip = Math.exp(-(((p.z + 310) / 125) ** 2 + ((p.y - 307) / 103) ** 2))
        p.x *= 1 + 0.08 * hip
        // Round the underside forward of the thighs, leaving the feet planted.
        const belly = Math.exp(-(((p.z - 53) / 161) ** 2))
        p.y -= 32 * belly * T.MathUtils.smoothstep(p.y, 88, 174) * (1 - T.MathUtils.smoothstep(p.y, 160, 360))
        const toe = low * T.MathUtils.smoothstep(p.z, -108, -35)
        p.y *= 1 + toe * (0.25 - 0.14 * groove)
        p.z += toe * (13 * outer - 15 * groove)
        // Set the hind paws back under the pelvis, keeping the belly forward.
        const hock = T.MathUtils.smoothstep(p.z, -385, -256) * (1 - T.MathUtils.smoothstep(p.z, -20, 101))
        p.z -= 54 * (1 - T.MathUtils.smoothstep(p.y, 108, 350)) * hock
        continue
      }
      const knee = Math.hypot((p.y - 193) / 157, (p.z + 58) / 173)
      const flank = T.MathUtils.smoothstep(Math.abs(p.x), 125, 240)
      p.x += Math.sign(p.x) * flank * 24 * (1 - T.MathUtils.smoothstep(knee, 0.25, 1.06))
      const seat = T.MathUtils.smoothstep(-p.z, -45, 158) * (1 - T.MathUtils.smoothstep(p.y, 32, 138))
      p.y *= 1 - 0.88 * seat
      const toe = low * T.MathUtils.smoothstep(p.z, 153, 218)
      const instep = 107 + 14 * T.MathUtils.smoothstep(Math.abs(p.x), 148, 175)
      p.y *= 1 + low * T.MathUtils.smoothstep(p.z, instep, 218) * 0.54 - toe * groove * 0.14
      p.z += toe * (7 - 20 * groove + 17 * outer)
      p.z -= low * T.MathUtils.smoothstep(p.z, 65, 250) * 42
    }
  }
  const geometry = new T.BufferGeometry()
  for (const p of vertices) p.multiplyScalar(0.001)
  geometry.setFromPoints(vertices)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(vertices.flatMap((p) => [p.x, p.y]), 2))
  geometry.setIndex(quads.flatMap(([a, b, c, d]) => [a, b, d, b, c, d]))
  geometry.computeVertexNormals()
  return geometry
}
