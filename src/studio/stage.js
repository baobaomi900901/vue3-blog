import * as T from 'three'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { groundY, wallFoldX, wallOffset } from './layout'

// The stage is drawn in plan, with +Y pointing toward the rear wall.
const plan = [
  [-6.13, -0.82],
  [-6.13, 2.74 - wallOffset(-6.13)],
  [wallFoldX, 2.74],
  [3.45, 2.74],
  [6.25, 0.59],
  [6.25, -1.28],
  [3.53, -2.81],
  [-1.9, -2.81],
]
function profile(points) {
  return new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
}
function cut(polygon, axis, side, value) {
  const result = []
  polygon.forEach((a, i) => {
    const b = polygon[(i + 1) % polygon.length]
    const u = (a[axis] - value) * side,
      v = (b[axis] - value) * side
    if (u >= 0) result.push(a)
    if (u < 0 !== v < 0) result.push(a.map((x, j) => x + ((b[j] - x) * u) / (u - v)))
  })
  return result
}
// Staggered, beveled oak boards clipped to the chamfered edges of the base.
function boards() {
  const tiles = []
  for (let row = 0; row < 14; row++) {
    const y = -2.81 + row * 0.398
    const strip = cut(cut(plan, 1, 1, y + 0.009), 1, -1, y + 0.389)
    for (let x = -10.3 + ((row * 1.59) % 3.04); x < 6.25; x += 3.59) {
      const part = cut(cut(strip, 0, 1, x + 0.008), 0, -1, x + 3.582)
      if (part.length < 3) continue
      const board = new T.ExtrudeGeometry(profile(part), {
        depth: 0.043,
        bevelThickness: 0.009,
        bevelSize: 0.006,
        bevelSegments: 2,
      })
      board.translate(0, 0, -0.052)
      const pos = board.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const u = (pos.getX(i) - x) / 3.59,
          v = (pos.getY(i) - y) / 0.398
        board.attributes.uv.setXY(i, u, ((row % 7) + v) / 7)
      }
      tiles.push(board)
    }
  }
  return mergeBufferGeometries(tiles)
}
function oak(s) {
  return s.texture(1024, 896, (ctx, w, h) => {
    ctx.fillStyle = '#ac8580'
    ctx.fillRect(0, 0, w, h)
    let seed = 52
    const rand = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
    for (let row = 0; row < 7; row++) {
      const y = row * 128
      ctx.fillStyle = 'rgba(60,27,17,' + rand() * 0.3 + ')'
      ctx.fillRect(0, y, w, 128)
      for (let line = 0; line < 700; line++) {
        const left = rand() * 1250 - 280,
          top = rand() * 128
        const length = 30 + rand() * 370
        ctx.lineWidth = 0.23 + rand() * 0.96
        ctx.strokeStyle = rand() < 0.6 ? '#2009002d' : '#fff8ed2d'
        ctx.beginPath()
        for (let a = 0; a <= 18; a++) {
          const px = left + (length * a) / 18
          ctx.lineTo(px, y + top + Math.sin(px * 0.009 + row) * 3 + Math.sin(px * 0.019 + top * 0.02) * 2)
        }
        ctx.stroke()
      }
    }
  })
}

// Stretch a reflected area light along its incident direction. The streak is
// evaluated in world units so it stays under the fixture as the camera turns.
const varnish = `
  float glint(vec3 reflected,vec3 toLight,vec2 spread){
    float range=length(toLight);
    float forward=dot(reflected.xz,toLight.xz)/max(.001,dot(reflected.xz,reflected.xz));
    float lateral=dot(vec2(-reflected.z,reflected.x),toLight.xz);
    vec2 error=vec2(lateral,toLight.y-reflected.y*forward);
    vec2 d=error/(spread+.026*range);
    float lobe=1./(1.+dot(d,d));
    return smoothstep(-.15,.12,forward)*lobe*lobe/(1.+.052*range*range);
  }
  float satinNoise(vec2 p) {
    vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
  }
`

// A soft pool of light under the platform. The highlights track the viewer
// without rendering the room through a second camera.
function ground(s, warmth) {
  const material = new T.ShaderMaterial({
    uniforms: { warmth },
    depthWrite: false,
    vertexShader: `
      varying vec3 surface;
      void main(){
        surface=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
      }`,
    fragmentShader: `
    uniform float warmth;
    varying vec3 surface;
    ${varnish}
    void main(){
      vec3 ray=reflect(normalize(surface-cameraPosition),vec3(0.,1.,0.));
      float haze=1.-smoothstep(1.1,2.65,length(surface.xz/vec2(5.65,3.4)));
      vec3 blue=mix(vec3(.003,.81,1.),vec3(.093,.22,.67),warmth);
      vec3 spill=blue*glint(ray,vec3(4.53,.47,1.05)-surface,vec2(.4,.225));
      vec3 floorColor=mix(vec3(.0003,.00042,.001),vec3(.0022,.003,.008),warmth);
      float sheen=(.46+.09*satinNoise(gl_FragCoord.xy))*mix(1.,.28,warmth);
      vec2 pool=(surface.xz-vec2(3.7,3.3))/vec2(3.9,2.85);
      vec3 bounce=mix(vec3(.001,.01,.018),vec3(.002,.003,.012),warmth)*exp(-dot(pool,pool));
      gl_FragColor=vec4((floorColor+bounce+sheen*spill)*haze,1.);
      #include <encodings_fragment>
    }`,
  })
  const plane = s.mesh(s.root, new T.PlaneGeometry(33, 38), material, 0, groundY, 0)
  plane.rotation.x = -Math.PI / 2
  plane.renderOrder = 10
  plane.castShadow = plane.receiveShadow = false
  plane.raycast = () => {}
}

export function platform(s) {
  const stage = s.group(s.root)
  stage.rotation.x = -Math.PI / 2
  const warmth = { value: 0 }
  s.transition((k) => (warmth.value = k))
  ground(s, warmth)
  const base = new T.ExtrudeGeometry(profile(plan), {
    depth: 0.268,
    bevelThickness: 0.026,
    bevelSize: 0.036,
    bevelSegments: 4,
  })
  s.mesh(stage, base, s.mat(0x30273c, 0x302e4a, { roughness: 0.295, metalness: 0.51 }), 0, 0, -0.356)
  const map = oak(s)
  const wood = s.mat(0x3b3559, 0xcb8256, {
    map,
    bumpMap: map,
    bumpScale: 0.0016,
    roughness: 0.36,
    metalness: 0.13,
  })
  wood.onBeforeCompile = (shader) => {
    shader.uniforms.warmth = warmth
    shader.vertexShader =
      'varying vec3 plank;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      plank=position;
    `
      )
    shader.fragmentShader =
      `
      uniform float warmth;
      varying vec3 plank;
      ${varnish}
    ` +
      shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      float pores=clamp((texture2D(map,vUv).r-.24)*3.1,-.5,.5);
      float board=satinNoise(vec2(floor((plank.y+2.81)/.398),floor(plank.x-3.59*vUv.x)));
      roughnessFactor=clamp(.49+.065*warmth+.084*board-.12*pores,.38,.68);
    `
        )
        .replace(
          '#include <output_fragment>',
          `
      vec3 surface=vec3(plank.x,plank.z,-plank.y);
      vec3 V=normalize(cameraPosition-surface);
      vec3 ray=reflect(-V,vec3(0.,1.,0.));
      float joint=abs(fract((plank.y+2.81)/.398)-.5);
      float face=(.18+.82*smoothstep(-.009,0.,plank.z))*(1.-.79*smoothstep(.415,.5,joint));
      float right=glint(ray,vec3(4.34,.117,1.04)-surface,vec2(.246,.15));
      float windowLight=glint(ray,vec3(3.41,.34,-.43)-surface,vec2(.34,.27));
      float copper=glint(ray,vec3(-2.85,.265,.04)-surface,vec2(.23,.24));
      vec3 spill=vec3(.002,.84,1.)*(right+.37*windowLight)+vec3(1.,.06,.15)*copper*.34;
      vec3 cozy=vec3(1.,.34,.067)*(.56*copper+.51*right)+vec3(.067,.158,.67)*windowLight;
      float coat=face*(.9+.65*pores-.28*board);
      // Keep the directional window light from clipping the whole board at
      // grazing angles. The sharper fixtures live in the clear coat above it.
      float peak=max(totalSpecular.r,max(totalSpecular.g,totalSpecular.b));
      vec3 satin=totalSpecular*.42/(1.+peak*mix(5.,9.,warmth));
      outgoingLight=(totalDiffuse+satin)*(.16+.84*face);
      outgoingLight+=coat*mix(.78*spill,.42*cozy,warmth);
      #include <output_fragment>
    `
        )
  }
  s.mesh(stage, boards(), wood)
  s.shadow(s.root, 0, 0.009, -1.12, 12, 4.1, 0.87)
}
