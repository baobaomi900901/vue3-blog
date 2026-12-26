import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const color = (hex) => new T.Color(hex).convertSRGBToLinear()

// Keep each interactive assembly separately pickable. Repeated opaque pieces
// share one draw per finish, including the books, foliage and cabinet trim.
export function batch(s, root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const batches = new Map()
  root.traverse((child) => {
    // A glow's transparent quad often extends beyond the furniture.
    if (child.isSprite || child.material?.transparent) child.raycast = () => {}
    if (!child.isMesh || child.isInstancedMesh || child.material.transparent) return
    const items = batches.get(child.material) || []
    items.push(child)
    batches.set(child.material, items)
  })
  batches.forEach((items, material) => {
    if (items.length < 2) return
    const parts = items.map((child) => {
      const geo = child.geometry
      const copy = geo.index ? geo.toNonIndexed() : geo.clone()
      return copy.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, child.matrixWorld))
    })
    s.mesh(root, mergeBufferGeometries(parts), material)
    items.forEach((child) => child.removeFromParent())
  })
}

// Objects share geometries and own their resources for the lifetime of this preview.
export function createKit(root) {
  const shapes = new Map()
  const materials = new Set()
  const maps = new Set()
  const frames = []
  const transitions = []
  const shape = (key, create) => {
    if (!shapes.has(key)) shapes.set(key, create())
    return shapes.get(key)
  }
  function place(parent, obj, x = 0, y = 0, z = 0) {
    obj.position.set(x, y, z)
    parent.add(obj)
    return obj
  }
  function group(parent, ...xyz) {
    return place(parent, new T.Group(), ...xyz)
  }
  function mesh(parent, geometry, material, ...xyz) {
    const obj = new T.Mesh(geometry, material)
    obj.castShadow = !material.transparent && !material.isMeshBasicMaterial
    obj.receiveShadow = !material.isMeshBasicMaterial
    return place(parent, obj, ...xyz)
  }
  function box(p, m, w, h, d, x, y, z, radius = 0) {
    const geo = shape(['box', w, h, d, radius].join(), () =>
      radius > 0
        ? new RoundedBoxGeometry(w, h, d, radius > 0.035 ? 3 : 1, radius)
        : new T.BoxGeometry(w, h, d)
    )
    return mesh(p, geo, m, x, y, z)
  }
  function cyl(p, m, rt, rb, h, x, y, z, n = 24) {
    return mesh(
      p,
      shape(['c', rt, rb, h, n].join(), () => new T.CylinderGeometry(rt, rb, h, n)),
      m,
      x,
      y,
      z
    )
  }
  function ball(p, m, rx, ry, rz, x, y, z) {
    const obj = mesh(
      p,
      shape('s', () => new T.SphereGeometry(1, 28, 18)),
      m,
      x,
      y,
      z
    )
    obj.scale.set(rx, ry, rz)
    return obj
  }
  function rod(p, m, a, b, r) {
    const axis = new T.Vector3(...b).sub(new T.Vector3(...a))
    const obj = mesh(
      p,
      shape('rod', () => new T.CylinderGeometry(1, 1, 1, 12)),
      m
    )
    obj.scale.set(r, axis.length(), r)
    obj.position.fromArray(a).addScaledVector(axis, 0.5)
    obj.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize())
    return obj
  }
  function paint(m, a, b = a) {
    materials.add(m)
    const start = color(a)
    m.color.copy(start)
    if (a !== b) {
      const end = color(b)
      transitions.push((k) => m.color.copy(start).lerp(end, k))
    }
    return m
  }
  function mat(a, b, options) {
    return paint(new T.MeshStandardMaterial({ roughness: 0.61, ...options }), a, b)
  }
  function basic(a, b, options) {
    return paint(new T.MeshBasicMaterial(options), a, b)
  }
  function texture(w, h, draw) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    draw(canvas.getContext('2d'), w, h)
    const map = new T.CanvasTexture(canvas)
    map.encoding = T.sRGBEncoding
    map.anisotropy = 4
    maps.add(map)
    return map
  }
  const spot = texture(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [at, alpha] of [
      [0, 1],
      [0.18, 0.76],
      [0.4, 0.4],
      [0.75, 0.06],
      [1, 0],
    ])
      gradient.addColorStop(at, 'rgba(255,255,255,' + alpha + ')')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 128, 128)
  })
  function glow(parent, tint, w, h, x, y, z, neon = 0.5, warm = neon) {
    // Align each halo with its emitting surface. Camera-facing sprites can
    // slice through the wall or the cabinet at oblique viewing angles.
    const m = new T.MeshBasicMaterial({
      map: spot,
      color: color(tint),
      transparent: true,
      depthWrite: false,
      opacity: neon,
      blending: T.AdditiveBlending,
    })
    const obj = mesh(
      parent,
      shape('plane', () => new T.PlaneGeometry()),
      m,
      x,
      y,
      z
    )
    obj.scale.set(w, h, 1)
    transitions.push((k) => {
      m.opacity = neon + (warm - neon) * k
    })
    return obj
  }
  function shadow(parent, x, y, z, w, d, opacity = 0.65) {
    const m = basic(0, 0, { map: spot, transparent: true, depthWrite: false, opacity })
    const o = mesh(
      parent,
      shape('plane', () => new T.PlaneGeometry()),
      m,
      x,
      y,
      z
    )
    o.rotation.x = -Math.PI / 2
    o.scale.set(w, d, 1)
    return o
  }
  function hit(object, key) {
    object.userData.action = key
    return object
  }
  function dispose() {
    const geometries = new Set(shapes.values())
    root.traverse((obj) => {
      if (obj.geometry && !obj.isSprite) geometries.add(obj.geometry)
      if (obj.material) [obj.material].flat().forEach((m) => materials.add(m))
    })
    for (const m of materials) {
      Object.values(m).forEach((value) => {
        if (value?.isTexture) maps.add(value)
      })
      m.dispose()
    }
    for (const item of [...geometries, ...maps]) item.dispose()
    root.clear()
  }
  let previous = -1
  function frame(t, k, hover) {
    if (k !== previous) {
      for (const morph of transitions) morph(k)
      previous = k
    }
    for (const fn of frames) fn(t, k, hover)
  }
  return {
    root,
    group,
    box,
    cyl,
    ball,
    rod,
    mesh,
    mat,
    basic,
    texture,
    glow,
    shadow,
    hit,
    spot,
    update: (fn) => frames.push(fn),
    transition: (fn) => transitions.push(fn),
    frame,
    dispose,
  }
}
