import * as T from 'three'

// A deterministic skyline behind the glass. Neon and tungsten share the same buildings.
function city(ctx, w, h, warm) {
  let seed = 907
  const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, warm ? '#0d2141' : '#030a20')
  sky.addColorStop(0.64, warm ? '#354e84' : '#17205c')
  sky.addColorStop(1, '#0b1036')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  for (let layer = 0; layer < 3; layer++) {
    let x = -50
    while (x < w) {
      const width = 65 + rand() * 156 + layer * 40
      const y = (0.06 + layer * 0.21 + rand() * 0.4) * h
      const primary = rand() < 0.45
      const hot = warm ? '#ffd694' : primary ? '#fe3baa' : '#1ef5ff'
      const tower = ctx.createLinearGradient(x, 0, x + width, 0)
      tower.addColorStop(0, ['#16336b', '#091b42', '#040e27'][layer])
      tower.addColorStop(0.62, ['#122559', '#0f1642', '#06142e'][layer])
      tower.addColorStop(0.63, ['#0e204a', '#061031', '#060a25'][layer])
      ctx.fillStyle = tower
      ctx.fillRect(x, y, width, h)
      if (rand() < 0.55) {
        ctx.fillRect(x + width * 0.3, y - 34, width * 0.23, 35)
        ctx.fillRect(x + width * 0.38, y - 105, 4, 100)
        ctx.fillStyle = hot
        ctx.fillRect(x + width * 0.38, y - 105, 5, 5)
      }
      const step = 13 + 6 * layer
      for (let a = x + 8; a < x + width - step; a += step)
        for (let b = y + 18; b < h; b += step * 1.65) {
          const b1 = rand()
          if (b1 < 0.47) continue
          ctx.fillStyle = b1 > 0.945 ? hot : '#76caff'
          ctx.globalAlpha = b1 > 0.945 ? 0.98 : 0.08 + rand() * 0.26
          ctx.fillRect(a, b, step * 0.58, step * 0.87)
        }
      ctx.globalAlpha = 1
      if (rand() < 0.52) {
        ctx.shadowBlur = 26
        ctx.shadowColor = hot
        ctx.fillStyle = hot
        ctx.globalAlpha = warm ? 0.36 : 0.94
        for (let j = 0; j < 4; j++) ctx.fillRect(x + width * 0.5, y + 14 + j * 33, 10, 23)
        ctx.shadowBlur = 0
        ctx.globalAlpha = 1
      }
      x += width + rand() * 13
    }
  }
  // Bright window clusters give the distant skyline some larger landmarks.
  for (const [left, top, neon] of [
    [0.13, 0.19, '#ff178a'],
    [0.275, 0.4, '#ff1398'],
    [0.91, 0.16, '#ff178a'],
    [0.59, 0.23, '#00eaff'],
  ]) {
    const light = warm ? '#ffb25c' : neon
    ctx.shadowColor = light
    ctx.shadowBlur = warm ? 13 : 47
    ctx.fillStyle = light
    ctx.globalAlpha = warm ? 0.7 : 1
    for (let col = 0; col < 3; col++)
      for (let row = 0; row < 4; row++) {
        const x = w * left + col * 15,
          y = h * top + row * 23
        ctx.fillRect(x, y, 10, 16)
        if (!warm) {
          ctx.fillStyle = '#f4faff'
          ctx.fillRect(x + 1.5, y + 1.5, 7, 13)
          ctx.fillStyle = light
        }
      }
  }
}

// A continuous skyline wraps the two sides of the bay. The rain layer is closer
// to the camera than the buildings, so orbiting moves it against the skyline.
function glazing(s) {
  const night = s.texture(1792, 1024, (...args) => city(...args, false))
  const day = s.texture(1792, 1024, (...args) => city(...args, true))
  const glass = s.texture(1536, 1024, (ctx, width, height) => {
    for (let i = 0; i < 4250; i++) {
      const x = Math.random() * width,
        y = Math.random() * height,
        r = Math.random() ** 3 * 2.9 + 0.65
      const h = r * (1.5 + Math.random())
      if (i % 6 === 0) {
        const tail = ctx.createLinearGradient(0, y - 68, 0, y)
        tail.addColorStop(0, '#58adfe00')
        tail.addColorStop(1, '#80cdff7a')
        ctx.fillStyle = tail
        ctx.fillRect(x - r * 0.25, y - 68, r * 0.52, 68)
      }
      ctx.beginPath()
      ctx.ellipse(x, y, r, h, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#03153398'
      ctx.fill()
      ctx.fillStyle = i % 5 === 0 ? '#ffb5e9b0' : '#9be8ffb8'
      ctx.fillRect(x - r * 0.62, y + h * 0.25, r * 1.14, r)
      ctx.fillStyle = '#a8e5ff66'
      ctx.fillRect(x - r * 0.72, y - h * 0.74, r * 0.54, h * 0.84)
    }
    const light = ctx.createLinearGradient(0, 0, width, 100)
    light.addColorStop(0, '#00ceff09')
    light.addColorStop(0.4, '#04246000')
    light.addColorStop(0.7, '#00c8ff0b')
    light.addColorStop(1, '#ff009c0c')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, width, height)
  })
  const cool = s.basic(0xd7e2ff, 0xffffff, { map: night })
  const warm = s.basic(0xffffff, 0xffffff, { map: day, transparent: true, depthWrite: false })
  const beads = s.basic(0xffffff, 0xffffff, { map: glass, transparent: true, depthWrite: false })
  s.transition((k) => {
    warm.opacity = k
    beads.opacity = 0.74 - 0.22 * k
  })
  return (wall, w, start, end) => {
    const plane = new T.PlaneGeometry(w + 0.04, 3.88)
    const uv = plane.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, start + (end - start) * uv.getX(i))
    const far = plane.clone()
    far.scale(1.095, 1.07, 1)
    s.mesh(wall, far, cool, 0, 3.01, -0.21)
    s.mesh(wall, far, warm, 0, 3.01, -0.203).renderOrder = -3
    s.mesh(wall, plane, beads, 0, 3.01, -0.035).renderOrder = -2
    const drops = []
    for (let i = 0; i < 270; i++) {
      const x = (Math.random() - 0.5) * w,
        y = Math.random() * 3.64
      drops.push(x, y, 0, x - 0.002, y + 0.036 + Math.random() * 0.2, 0)
    }
    const geometry = new T.BufferGeometry()
    const pos = new T.Float32BufferAttribute(drops, 3)
    geometry.setAttribute('position', pos)
    const rain = new T.LineSegments(
      geometry,
      new T.LineBasicMaterial({
        color: 0x6dceff,
        opacity: 0.18,
        transparent: true,
        depthWrite: false,
      })
    )
    rain.position.set(0, 1.1, -0.002)
    wall.add(rain)
    s.update((t) => {
      for (let i = 0; i < pos.count; i += 2) {
        const y = (drops[i * 3 + 1] - ((t * (0.33 + (i % 11) * 0.09)) % 3.64) + 3.64) % 3.64
        pos.setY(i, y)
        pos.setY(i + 1, y + drops[i * 3 + 4] - drops[i * 3 + 1])
      }
      pos.needsUpdate = true
    })
  }
}

function canopy(s, steel, chrome) {
  const { root, box, cyl, group, rod } = s
  // Cantilevered steel joists with end caps, gussets and bolted wall plates.
  for (const [x, y, dx, dz] of [
    [1.051, 5.87, 1.12, 3.02],
    [2.19, 5.29, 1.66, 3.18],
  ]) {
    const arm = group(root, x, y, -2.22)
    const length = Math.hypot(dx, dz)
    box(arm, steel, 0.5, 0.56, 0.14, 0, 0, -0.04, 0.022)
    for (const oy of [-0.17, 0.17])
      for (const ox of [-0.19, 0.19])
        cyl(arm, chrome, 0.04, 0.041, 0.047, ox, oy, 0.043, 6).rotation.x = Math.PI / 2
    const spar = group(arm)
    spar.rotation.y = Math.atan2(dx, dz)
    const satin = s.mat(0x27334b, 0x7e7181, { roughness: 0.46, metalness: 0.36 })
    const strength = { value: 1 }
    s.transition((k) => (strength.value = 1 - k))
    satin.onBeforeCompile = (shader) => {
      shader.uniforms.intensity = strength
      shader.vertexShader =
        'varying vec3 local;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n local=position;')
      shader.fragmentShader =
        'varying vec3 local; uniform float intensity;\n' +
        shader.fragmentShader.replace(
          '#include <output_fragment>',
          `
        vec3 reflection=vec3(.002,.109,.154)*max(0.,1.-local.z*.29)*(.28+.72*(1.-smoothstep(-.14,.17,local.y)))+.12*vec3(.8,0.,.45)*smoothstep(.093,.17,-local.y);
        outgoingLight=mix(outgoingLight,outgoingLight*.15+reflection*max(0.,-normal.x),intensity);
        #include <output_fragment>
      `
        )
    }
    box(spar, satin, 0.327, 0.356, length, 0, 0, length / 2, 0.018)
    for (const side of [-1, 1]) box(spar, steel, 0.352, 0.031, length, 0, side * 0.171, length / 2, 0.008)
    box(spar, steel, 0.349, 0.385, 0.063, 0, 0, length, 0.019)
    cyl(spar, chrome, 0.039, 0.052, 0.032, 0, 0, length + 0.041, 8).rotation.x = Math.PI / 2
    box(spar, steel, 0.15, 0.36, 0.1, 0, -0.34, 0.01, 0.01)
    rod(spar, steel, [0, -0.48, 0.04], [0, -0.178, 0.65], 0.055)
    const edge = s.basic(0x83f6ff, 0x758ac5)
    box(spar, edge, 0.016, 0.015, length - 0.06, -0.176, 0.18, length / 2, 0.004)
    box(spar, s.basic(0xb82b86, 0x6b4656), 0.009, 0.009, length * 0.72, 0.169, -0.183, length * 0.63)
  }
  // A diagonal tie connects the forward beam to the slanted return.
  s.rod(root, steel, [3.83, 5.14, 0.73], [4.98, 5.03, -0.82], 0.052)
}

export function createWindow(s, frame) {
  const { root, group, box, mat } = s
  const steel = mat(0x171e33, 0x343146, { roughness: 0.32, metalness: 0.52 })
  const chrome = mat(0x95a3bc, 0xb9a49b, { roughness: 0.24, metalness: 0.77 })
  const edge = mat(0x2d4568, 0x424363, { roughness: 0.33, metalness: 0.45 })
  const panes = glazing(s)
  for (const [x1, z1, x2, z2, count, u0, u1] of [
    [1.12, -2.4, 3.31, -2.4, 2, 0, 0.4],
    [3.31, -2.4, 5.91, -0.45, 3, 0.4, 1],
  ]) {
    const w = Math.hypot(x2 - x1, z2 - z1)
    const wall = group(root, (x1 + x2) / 2, 0, (z1 + z2) / 2)
    wall.rotation.y = -Math.atan2(z2 - z1, x2 - x1)
    box(wall, frame, w + 0.12, 1.075, 0.33, 0, 0.52, -0.1, 0.038)
    box(wall, frame, w + 0.095, 0.324, 0.41, 0, 5.047, -0.09, 0.039)
    box(wall, steel, w, 0.105, 0.43, 0, 1.06, 0.04, 0.02)
    box(wall, edge, w, 0.032, 0.45, 0, 1.12, 0.044, 0.011)
    box(wall, steel, w, 0.095, 0.278, 0, 0.94, 0.024, 0.012)
    panes(wall, w, u0, u1)
    for (let i = 0; i <= count; i++) {
      const x = w * (i / count - 0.5)
      const width = i === 0 || i === count ? 0.13 : 0.064
      box(wall, steel, width, 3.87, 0.287, x, 3, -0.043, 0.008)
      box(wall, edge, width * 0.83, 3.82, 0.022, x, 3, 0.11, 0.005)
    }
    for (const y of [1.14, 2.35, 3.61, 4.86]) {
      box(wall, steel, w, 0.068, 0.258, 0, y, -0.038, 0.007)
      box(wall, edge, w, 0.032, 0.025, 0, y + 0.018, 0.097, 0.005)
    }
    if (u0 > 0) {
      // Wrap the rightmost post up into the lintel with a rounded outside corner.
      const cap = new T.Shape()
      cap.moveTo(-0.17, 0)
      cap.lineTo(0.21, 0)
      cap.lineTo(0.21, 4.76)
      cap.quadraticCurveTo(0.21, 5.21, -0.23, 5.21)
      cap.lineTo(-0.53, 5.21)
      cap.lineTo(-0.53, 4.884)
      cap.lineTo(-0.375, 4.884)
      cap.quadraticCurveTo(-0.17, 4.884, -0.17, 4.66)
      cap.closePath()
      s.mesh(
        wall,
        new T.ExtrudeGeometry(cap, {
          depth: 0.43,
          bevelThickness: 0.017,
          bevelSize: 0.015,
          bevelSegments: 3,
        }),
        frame,
        w * 0.5,
        0,
        -0.287
      )
    }
  }
  box(root, frame, 2.22, 0.23, 0.41, 2.215, 5.28, -2.484, 0.025)
  canopy(s, steel, chrome)
}
