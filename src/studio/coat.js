import * as T from 'three'
import { coat } from './tabby'

// Each tapered tuft is rooted in a triangle of the underlying coat. Reuse
// those barycentric coordinates in every pose to keep the fur attached.
export function groom(mesh, material, rig) {
  const source = mesh.geometry
  const { index, attributes, morphAttributes } = source
  const { position, coatPart, uv } = attributes
  const poses = (morphAttributes.position || []).map((position, i) => ({
    position,
    normal: morphAttributes.normal[i],
    vertices: [],
    normals: [],
  }))
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  const root = new T.Vector3(),
    normal = new T.Vector3(),
    axis = new T.Vector3(),
    side = new T.Vector3()
  const base = { position, normal: attributes.normal, vertices: [], normals: [] }
  const roots = [],
    regions = [],
    colors = [],
    coords = []
  const pigment = new T.Vector3(),
    fuzz = new T.Vector3()
  let seed = 31
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  function read(attr, i, j, k) {
    a.fromBufferAttribute(attr, i)
    b.fromBufferAttribute(attr, j)
    c.fromBufferAttribute(attr, k)
  }
  function interpolate(vec, attr, i, j, k, u, v) {
    read(attr, i, j, k)
    return vec
      .copy(a)
      .multiplyScalar(1 - u - v)
      .addScaledVector(b, u)
      .addScaledVector(c, v)
  }
  for (let n = 0; n < index.count; n += 3) {
    const i = index.getX(n),
      j = index.getX(n + 1),
      k = index.getX(n + 2)
    const part = coatPart.getX(i)
    if (!part) continue
    read(position, i, j, k)
    const area = b.sub(a).cross(c.sub(a)).length() * 0.5
    const samples = Math.floor(area * (part === coat.face ? 25500 : 14700) + random())
    for (let sample = 0; sample < samples; sample++) {
      const radius = Math.sqrt(random())
      const u = 1 - radius,
        v = random() * radius
      interpolate(root, position, i, j, k, u, v)
      // Leave the eyes, nose and whisker pads unobstructed.
      const face = part === coat.face
      const cheek = face && Math.abs(root.x) > 0.148 && root.y < 0.078
      if (face && root.z > 0.132 && Math.abs(root.x) < 0.164 && root.y < 0.093 && root.y > -0.135) continue
      const short = part === coat.short
      if (poses.length && root.y < (short ? 0.016 : 0.064)) continue
      interpolate(pigment, attributes.color, i, j, k, u, v)
      const mixUV = (key) => uv[key](i) * (1 - u - v) + uv[key](j) * u + uv[key](k) * v
      const x = mixUV('getX'),
        y = mixUV('getY')
      const ruff = part === coat.body && root.y > 0.485
      const length =
        (short ? 0.013 : cheek || ruff ? 0.052 : face ? 0.024 : rig ? 0.032 : 0.036) *
        (0.53 + random() * 0.65)
      const width = 0.0011 + random() * 0.00165
      const light = 0.75 + 0.39 * random()
      fuzz.set(random() - 0.5, random() - 0.5, random() - 0.5)
      const loft = 0.4 + random() * 0.42
      function grow(out) {
        interpolate(root, out.position, i, j, k, u, v)
        interpolate(normal, out.normal, i, j, k, u, v).normalize()
        if (short) axis.set(root.x, poses.length ? -0.4 : root.y * 3, poses.length ? 1 : -0.35)
        else if (face) axis.set(root.x * 4, root.y * 3 - 0.47, -0.65)
        else if (rig) axis.copy(rig.tangents[Math.round(x * (rig.tangents.length - 1))])
        else axis.set(0.27 * root.x, -1, root.z > 0.12 ? 0.26 : -0.58)
        axis.addScaledVector(fuzz, 0.53)
        axis.addScaledVector(normal, -normal.dot(axis)).normalize()
        side.crossVectors(normal, axis).multiplyScalar(width)
        axis.addScaledVector(normal, loft).normalize().multiplyScalar(length)
        normal.addScaledVector(fuzz, 0.16).normalize()
        for (const direction of [-1, 1, 0]) {
          a.copy(root)
          if (direction) a.addScaledVector(side, direction).addScaledVector(normal, -0.0009)
          else a.add(axis)
          out.vertices.push(a.x, a.y, a.z)
          out.normals.push(normal.x, normal.y, normal.z)
          if (out === base) {
            roots.push(root.x, root.y, root.z)
            coords.push(x, y)
            const tone = light * (direction ? 0.93 : 1.17)
            colors.push(pigment.x * tone, pigment.y * tone, pigment.z * tone)
            regions.push(part)
          }
        }
      }
      grow(base)
      for (const pose of poses) grow(pose)
    }
  }
  const geometry = new T.BufferGeometry()
  const attr = (values, size = 3) => new T.Float32BufferAttribute(values, size)
  geometry.setAttribute('position', attr(base.vertices))
  geometry.setAttribute('normal', attr(base.normals))
  geometry.setAttribute('rootPoint', attr(roots))
  geometry.setAttribute('coatPart', attr(regions, 1))
  geometry.setAttribute('color', attr(colors))
  geometry.setAttribute('uv', attr(coords, 2))
  if (poses.length) {
    geometry.morphAttributes.position = poses.map((pose) => attr(pose.vertices))
    geometry.morphAttributes.normal = poses.map((pose) => attr(pose.normals))
  }
  const fluff = rig ? new T.SkinnedMesh(geometry, material) : new T.Mesh(geometry, material)
  mesh.add(fluff)
  fluff.receiveShadow = true
  fluff.raycast = () => {}
  if (poses.length) fluff.morphTargetInfluences = mesh.morphTargetInfluences
  if (rig) rig.bind(fluff)
  return fluff
}
