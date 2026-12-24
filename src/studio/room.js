import * as T from 'three'
import { platform } from './stage'
import { chair } from './seating'
import { createWindow } from './window'
import { color } from './kit'
import { neonLogo } from './sign'

function wallArt(s) {
  const pin = s.mat(0xccccdd, 0xbbbbbb, { metalness: 0.56, roughness: 0.26 })
  const mount = s.mat(0x1b1a30, 0x433e52, { metalness: 0.37, roughness: 0.39 })
  function tack(x, y) {
    s.cyl(s.root, mount, 0.038, 0.04, 0.072, x, y, -2.278, 16).rotation.x = Math.PI / 2
    s.cyl(s.root, pin, 0.023, 0.03, 0.018, x, y, -2.233, 10).rotation.x = Math.PI / 2
  }
  const print = (x, y, w, h, design) => {
    const map = s.texture(480, 768, (ctx, W, H) => {
      ctx.fillStyle = '#ffedcf'
      ctx.fillRect(0, 0, W, H)
      ctx.beginPath()
      ctx.rect(24, 24, W - 48, H - 48)
      ctx.clip()
      if (!design) {
        ctx.fillStyle = '#f23019'
        for (const [cx, cy] of [
          [24, 24],
          [456, 218],
          [24, 518],
          [456, 740],
        ]) {
          ctx.beginPath()
          ctx.arc(cx, cy, 207, 0, Math.PI * 2)
          ctx.fill()
        }
      } else {
        ctx.fillStyle = '#3429bb'
        ctx.beginPath()
        ctx.arc(315, 283, 195, Math.PI, 2 * Math.PI)
        ctx.fill()
        for (let r = 50; r < 470; r += 39) {
          ctx.lineWidth = 22
          ctx.strokeStyle = r > 265 ? '#322293' : '#fa5630'
          ctx.beginPath()
          ctx.arc(60, 720, r, 0, Math.PI * 2)
          ctx.stroke()
        }
      }
    })
    const page = new T.PlaneGeometry(w, h, 18, 24)
    const pts = page.attributes.position
    // A slight curl lifts the bottom corners of the pinned paper off the wall.
    for (let i = 0; i < pts.count; i++) {
      const u = pts.getX(i) / w,
        v = 0.5 - pts.getY(i) / h
      pts.setZ(i, (0.02 + 0.19 * u * u) * v ** 4 + 0.008 * Math.sin(10 * u) * v)
    }
    page.computeVertexNormals()
    s.mesh(
      s.root,
      page,
      s.mat(0xf3d7eb, 0xfff6ec, { map, roughness: 0.82, side: T.DoubleSide }),
      x,
      y,
      -2.295
    )
    for (const dx of [-0.44, 0.44]) tack(x + dx * w, y + h * 0.455)
  }
  print(-3.155, 3.616, 1.045, 1.738, false)
  print(-2.038, 3.57, 0.925, 1.39, true)
  const palette = [0xef311c, 0xb6579c, 0x342781]
  palette.forEach((ink, i) => {
    const x = -3.559 + 0.273 * i
    const swatch = s.group(s.root, x, 2.397, -2.271)
    swatch.rotation.z = 0.036 * (i - 1)
    s.box(swatch, mount, 0.239, 0.466, 0.03, 0, 0, -0.019, 0.009)
    s.box(swatch, s.mat(0xf5ccc4, 0xf8eee8), 0.234, 0.454, 0.012, 0, 0, 0, 0.005)
    s.box(swatch, s.mat(ink), 0.226, 0.325, 0.011, 0, 0.056, 0.006, 0.002)
    s.box(swatch, mount, 0.091, 0.009, 0.002, -0.042, -0.154, 0.007)
    tack(x, 2.592)
  })
}

export function createRoom(s) {
  const { root, box, mat } = s
  const plaster = s.texture(1024, 1024, (ctx, w, h) => {
    const img = ctx.createImageData(w, h)
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 171 + 84 * Math.random()
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
    ctx.putImageData(img, 0, 0)
  })
  plaster.wrapS = plaster.wrapT = T.RepeatWrapping
  const frame = mat(0x34344d, 0x726477, {
    roughness: 0.54,
    metalness: 0.23,
    bumpMap: plaster,
    bumpScale: 0.001,
  })
  const wall = mat(0x29283a, 0x827487, { map: plaster, roughness: 0.86, bumpMap: plaster, bumpScale: 0.0028 })
  const steps = [
    [-6.038, 5.04],
    [-3.996, 5.61],
    [-2.755, 6.005],
    [-1.651, 6.407],
  ]
  function backing(inset, m, z, depth) {
    const path = new T.Shape()
    path.moveTo(steps[0][0] + inset, 0)
    for (let i = 0; i < steps.length; i++) {
      const [x, y] = steps[i]
      path.lineTo(x + inset, y - inset)
      path.lineTo(steps[i + 1] ? steps[i + 1][0] + inset : 1.285 - inset, y - inset)
    }
    path.lineTo(1.285 - inset, 0)
    path.closePath()
    const block = new T.ExtrudeGeometry(path, {
      depth,
      bevelSegments: 3,
      bevelSize: 0.018,
      bevelThickness: 0.019,
    })
    const uv = block.attributes.uv
    for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getX(n) * 0.17, uv.getY(n) * 0.17)
    s.mesh(root, block, m, 0, 0, z)
  }
  backing(0, frame, -2.681, 0.283)
  backing(0.126, wall, -2.397, 0.061)
  const rim = mat(0x434362, 0x877386, { roughness: 0.38, metalness: 0.45 })
  const outline = s.basic(0xf643b8, 0x7f79a6)
  for (const [i, [x, y]] of steps.entries()) {
    const end = steps[i + 1]?.[0] ?? 1.28
    const prev = steps[i - 1]?.[1] ?? 4.2
    box(root, rim, end - x + 0.05, 0.132, 0.43, (x + end) / 2, y - 0.052, -2.474, 0.015)
    box(root, rim, 0.13, y - prev + 0.005, 0.43, x + 0.039, (y + prev) / 2, -2.474, 0.013)
    box(root, outline, end - x, 0.011, 0.017, (x + end) / 2, y + 0.012, -2.267, 0.004)
  }
  box(root, frame, 0.234, 4.945, 1.63, -5.939, 2.472, -1.62, 0.079)
  box(root, frame, 0.184, 6.38, 0.39, 1.211, 3.19, -2.437, 0.028)
  // Neon bounce behind the sign and focused highlights on the overhead rails.
  s.glow(root, 0x02c8ff, 2.92, 0.37, -1.32, 4.57, -2.118, 0.16, 0.064)
  const mirror = platform(s)
  createWindow(s, frame)
  neonLogo(s)
  wallArt(s)
  chair(s)
  return mirror
}

export function lightRoom(s) {
  const sources = []
  const add = (lamp, x, y, z, a, b, low, high) => {
    lamp.position.set(x, y, z)
    s.root.add(lamp)
    const cold = color(a),
      warm = color(b)
    if (lamp.isPointLight) {
      sources.push({ lamp, power: [cold.clone().multiplyScalar(low), warm.clone().multiplyScalar(high)] })
    }
    s.transition((k) => {
      lamp.color.copy(cold).lerp(warm, k)
      lamp.intensity = low + (high - low) * k
    })
    return lamp
  }
  add(new T.HemisphereLight(0xffffff, 0x493975), 0, 6, 0, 0xa6abff, 0xe2e0ff, 0.138, 0.419)
  const key = add(new T.DirectionalLight(), -3, 7.2, 4.1, 0xbcbaff, 0xffdcab, 0.183, 0.77)
  key.castShadow = true
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 0.1, far: 21 })
  key.shadow.mapSize.set(1536, 1536)
  key.shadow.bias = -0.00035
  key.shadow.normalBias = 0.016
  key.shadow.radius = 3
  const point = (x, y, z, d, ...args) => add(new T.PointLight(0xffffff, 1, d, 2), x, y, z, ...args)
  point(-4.64, 2.51, 0.12, 4.4, 0xff008c, 0xff984e, 1.43, 2.22)
  point(4.19, 2.44, 1.83, 4.2, 0x00ebff, 0x6093ff, 1.18, 0.53)
  point(-0.91, 5.14, -1.91, 2.61, 0x22e7ff, 0x49caff, 6.4, 2.2)
  point(-2.29, 2.53, -0.18, 2.14, 0xff9b38, 0xffb145, 3.47, 6.05)
  point(0.19, 1.99, 0.33, 2.82, 0xff087c, 0xffb189, 1.36, 1.03)
  point(2.82, 3.03, -0.47, 3.72, 0x02dfff, 0x6699ff, 3.2, 1.6)
  add(new T.DirectionalLight(), 3, 0.83, -5, 0x00dfff, 0x5289ff, 1.36, 1.18)
  add(new T.DirectionalLight(), -3, 1.18, -6, 0xff0083, 0xffcc93, 1.29, 0.71)
  point(-2.52, 1.15, 1.06, 2.35, 0xff037a, 0xff9143, 2.46, 0.88)
  point(0.81, 1.06, 1.39, 2.72, 0x00e0ff, 0x5f7bff, 1.75, 0.49)
  return { key, sources }
}
