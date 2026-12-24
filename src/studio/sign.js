import * as T from 'three'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { color } from './kit'

// Each path is a bent glass tube. The pale core and colored edge are shaded
// across the cylinder, so the sign also reads in profile from the bookcase.
function tubing(s, parent, paths, radius, cold, warm) {
  const pieces = []
  const contours = []
  for (const path of paths) {
    const curve = new T.CurvePath()
    const p = (x, y) => new T.Vector3(x + 0.145 * y, y, 0)
    let head = p(...path[0])
    for (const segment of path.slice(1)) {
      const end = p(...segment.slice(-2))
      curve.add(
        segment.length === 2
          ? new T.LineCurve3(head, end)
          : new T.CubicBezierCurve3(head, p(segment[0], segment[1]), p(segment[2], segment[3]), end)
      )
      head = end
    }
    pieces.push(new T.TubeGeometry(curve, Math.max(8, Math.ceil(curve.getLength() * 69)), radius, 12))
    contours.push(curve.getPoints(24))
    for (const pt of [curve.getPoint(0), curve.getPoint(1)])
      pieces.push(new T.SphereGeometry(radius, 12, 8).translate(pt.x, pt.y, 0))
  }
  const tint = { value: color(cold) },
    a = color(cold),
    b = color(warm)
  s.transition((k) =>
    tint.value
      .copy(a)
      .lerp(b, k)
      .multiplyScalar(4.4 - 1.38 * k)
  )
  const glass = new T.ShaderMaterial({
    uniforms: { tint },
    vertexShader: `
      varying vec3 viewDir, n;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        viewDir=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec3 viewDir, n;
      uniform vec3 tint;
      void main(){
        float facing=max(0.,dot(normalize(n),normalize(viewDir)));
        gl_FragColor=vec4(tint+vec3(1.35)*smoothstep(.78,.988,facing),1.);
        #include <encodings_fragment>
      }`,
  })
  const tube = mergeBufferGeometries(pieces)
  s.mesh(parent, tube, glass).castShadow = false

  // Project the actual tube paths onto the plaster. This glow stays behind
  // the brackets and wires even when the viewer orbits to the side.
  tube.computeBoundingBox()
  const center = tube.boundingBox.getCenter(new T.Vector3())
  const size = tube.boundingBox.getSize(new T.Vector3()).addScalar(0.64)
  const scale = 176
  const map = s.texture(Math.ceil(size.x * scale), Math.ceil(size.y * scale), (ctx, w, h) => {
    ctx.translate(w / 2 - center.x * scale, h / 2 + center.y * scale)
    ctx.lineCap = ctx.lineJoin = 'round'
    ctx.strokeStyle = ctx.shadowColor = '#fff'
    ctx.lineWidth = scale * radius * 2
    ctx.beginPath()
    for (const contour of contours) {
      ctx.moveTo(contour[0].x * scale, -contour[0].y * scale)
      for (const point of contour) ctx.lineTo(point.x * scale, -point.y * scale)
    }
    for (const blur of [14, 32, 44]) {
      ctx.shadowBlur = blur
      ctx.stroke()
    }
  })
  const halo = s.basic(cold, warm, {
    map,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  s.transition((k) => {
    halo.opacity = 0.32 - 0.16 * k
  })
  const spill = s.mesh(parent, new T.PlaneGeometry(size.x, size.y), halo, center.x, center.y, -0.202)
  spill.raycast = () => {}
}

export function neonLogo(s) {
  const sign = s.group(s.root, -0.68, 5.14, -2.145)
  const metal = s.mat(0x617899, 0x766d77, { roughness: 0.24, metalness: 0.7 })
  const clamp = s.mat(0x2c3b5b, 0x393744, { roughness: 0.32, metalness: 0.48 })
  const wire = new T.CurvePath()
  const v = (x, y) => new T.Vector3(x, y, 0)
  wire.add(new T.LineCurve3(v(-1.51, 0), v(-2.16, 0)))
  wire.add(new T.QuadraticBezierCurve3(v(-2.16, 0), v(-2.32, 0), v(-2.32, -0.16)))
  wire.add(new T.LineCurve3(v(-2.32, -0.16), v(-2.32, -0.39)))
  wire.add(new T.QuadraticBezierCurve3(v(-2.32, -0.39), v(-2.32, -0.545), v(-2.16, -0.545)))
  wire.add(new T.LineCurve3(v(-2.16, -0.545), v(1.11, -0.545)))
  wire.add(new T.QuadraticBezierCurve3(v(1.11, -0.545), v(1.29, -0.545), v(1.29, -0.715)))
  wire.add(new T.LineCurve3(v(1.29, -0.715), v(1.29, -3.51)))
  s.mesh(sign, new T.TubeGeometry(wire, 143, 0.027, 10), metal)
  for (const [x, y, flat] of [
    [-2.05, -0.545, true],
    [-0.46, -0.545, true],
    [1.05, -0.545, true],
    [-2.03, 0, true],
    [1.29, -1.12, false],
  ]) {
    s.box(sign, clamp, 0.056, 0.076, 0.198, x, y, -0.082, 0.009)
    const joint = s.cyl(sign, metal, 0.043, 0.043, 0.061, x, y, 0, 14)
    if (flat) joint.rotation.z = Math.PI / 2
  }
  const oval = (x) => [
    [x, 0.165],
    [x, -0.055, x + 0.325, -0.055, x + 0.325, 0.165],
    [x + 0.325, 0.385, x, 0.385, x, 0.165],
  ]
  const logo = s.group(sign, -1.599, -0.191, 0.051)
  logo.scale.set(0.93, 0.966, 1)
  tubing(
    s,
    logo,
    [
      [
        [0, 0],
        [0, 0.49],
        [0.232, 0.198],
        [0.464, 0.49],
        [0.464, 0],
      ],
      oval(0.57),
      [
        [1.008, 0.514],
        [1.008, 0.018],
      ],
      oval(1.008),
      [
        [1.416, 0.335],
        [1.59, 0.014],
      ],
      [
        [1.768, 0.335],
        [1.538, -0.124],
        [1.499, -0.206, 1.46, -0.204, 1.384, -0.188],
      ],
      [
        [1.81, 0.49],
        [2.238, 0.49],
      ],
      [
        [2.024, 0.49],
        [2.024, 0],
      ],
      oval(2.195),
      [
        [2.521, 0.336],
        [2.521, 0],
      ],
      [
        [2.65, 0],
        [2.65, 0.337],
      ],
      [
        [2.65, 0.18],
        [2.65, 0.378, 2.969, 0.393, 2.969, 0.189],
        [2.969, 0],
      ],
      oval(3.08),
      [
        [3.405, 0.335],
        [3.405, -0.04],
        [3.405, -0.23, 3.179, -0.238, 3.107, -0.153],
      ],
    ],
    0.038,
    0x00eaff,
    0x00dff9
  )
  const ears = s.group(sign, 0.39, 0.328, 0.064)
  tubing(
    s,
    ears,
    [
      [
        [-0.522, 0.004],
        [-0.406, 0.326],
        [-0.393, 0.36, -0.366, 0.37, -0.341, 0.35],
        [-0.117, 0.154],
        [-0.049, 0.169, 0.035, 0.169, 0.111, 0.154],
        [0.308, 0.356],
        [0.332, 0.379, 0.369, 0.371, 0.389, 0.331],
        [0.524, 0.004],
      ],
    ],
    0.041,
    0xff007e,
    0x08ecff
  )
  for (const x of [-1.53, -0.58, 0.3, 1.28]) {
    s.cyl(sign, clamp, 0.018, 0.022, 0.222, x, 0.006, -0.064, 12).rotation.x = Math.PI / 2
  }
  // Localized light spill on the wall behind the tubing.
  s.glow(sign, 0x00dfff, 4.8, 1.48, 0, 0, -0.103, 0.14, 0.084)
  s.glow(sign, 0xff006d, 1.78, 1.19, 0.45, 0.59, -0.107, 0.18, 0)
  const region = s.box(sign, s.basic(0, 0, { visible: false }), 3.35, 1.2, 0.15, 0, 0.17, 0.09)
  s.hit(region, 'reset')
}
