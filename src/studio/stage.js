import * as T from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The stage is drawn in plan, with +Y pointing toward the rear wall.
const plan = [
  [-6.13, -0.82],
  [-6.13, 2.74],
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

// One cached reflection capture serves both the varnished boards and the
// polished surface underneath. The reflection camera clips at board height.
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
  // A compact anisotropic disk prevents the repeated diagonal ghost edges
  // that occur when sampling a mirror along just one line.
  vec3 polishedReflection(sampler2D tex,vec2 uv,vec2 spread,float variation) {
    vec2 axis=vec2(cos(variation),sin(variation));
    vec3 result=vec3(0.);
    for(int i=0;i<16;i++){
      float radius=sqrt((float(i)+.5)/16.);
      vec2 tap=uv+axis*radius*spread;
      vec3 radiance=texture2D(tex,clamp(tap,.001,.999)).rgb;
      result+=radiance/(1.+.41*max(max(radiance.r,radiance.g),radiance.b));
      axis=mat2(-.7374,.6755,-.6755,-.7374)*axis;
    }
    vec2 border=smoothstep(vec2(0.),spread+.001,min(uv,1.-uv));
    return result*(border.x*border.y/16.);
  }
`

function reflection(s, stage) {
  const mirror = new Reflector(new T.PlaneGeometry(33, 14), {
    textureWidth: 1024,
    textureHeight: 576,
    clipBias: 0.001,
  })
  mirror.getRenderTarget().texture.format = T.RGBAFormat
  mirror.rotation.x = -Math.PI / 2
  mirror.renderOrder = -10
  // The plinth is the lowest solid in the room. Let the backdrop gradient
  // continue through its reflection catcher without a hard horizon in depth.
  mirror.material.depthWrite = false
  const mode = { value: 0 }
  mirror.material.uniforms.warmth = mode
  mirror.material.vertexShader = `
    uniform mat4 textureMatrix;
    varying vec4 coords;
    varying vec3 surface;
    void main(){
      vec4 p=vec4(position.xy,-.387,1.);
      surface=(modelMatrix*p).xyz;
      coords=textureMatrix*p;
      gl_Position=projectionMatrix*modelViewMatrix*p;
    }`
  mirror.material.fragmentShader = `
    uniform sampler2D tDiffuse;
    uniform float warmth;
    varying vec4 coords;
    varying vec3 surface;
    ${varnish}
    void main(){
      vec2 uv=coords.xy/coords.w;
      float ripple=satinNoise(floor(surface.xz*vec2(17.,160.)));
      float grain=satinNoise(gl_FragCoord.xy);
      vec3 V=normalize(cameraPosition-surface);
      vec3 ray=reflect(-V,vec3(0.,1.,0.));
      float distanceFromBase=max(length(surface.xz/vec2(5.65,2.22))-1.,0.);
      float haze=1.-smoothstep(.26,1.85,distanceFromBase);
      if(haze<=.001) discard;
      float frost=1.+.57*distanceFromBase;
      vec2 d=vec2(.013,.039)*frost;
      vec3 ambient=polishedReflection(tDiffuse,uv,d,grain*6.28);
      vec3 pink=mix(vec3(1.,.002,.349),vec3(.96,.31,.109),warmth);
      vec3 blue=mix(vec3(.003,.81,1.),vec3(.093,.22,.67),warmth);
      float left=glint(ray,vec3(-4.74,1.04,-.59)-surface,vec2(.27,.29));
      left+=.62*glint(ray,vec3(-5.41,.93,-.47)-surface,vec2(.096,.29));
      left+=.47*glint(ray,vec3(-4.14,1.02,-.72)-surface,vec2(.099,.41));
      float right=glint(ray,vec3(4.53,.47,1.05)-surface,vec2(.4,.225));
      right+=.38*glint(ray,vec3(6.04,.56,-.47)-surface,vec2(.16,.34));
      float lamp=glint(ray,vec3(-2.12,1.26,.12)-surface,vec2(.155,.25));
      float edge=glint(ray,vec3(2.21,.55,1.26)-surface,vec2(.171,.23));
      vec3 spill=1.7*(left*pink+right*blue)+.53*lamp*vec3(1.,.24,.046)+.37*edge*pink;
      vec3 floorColor=mix(vec3(.0004,.00042,.001),vec3(.007,.009,.032),warmth);
      float sheen=(.75+.42*ripple+.13*grain)*mix(1.,.28,warmth);
      vec3 result=mix(vec3(.00091,.00121,.00273),floorColor+ambient*.18+sheen*spill,haze);
      gl_FragColor=vec4(result,1.);
      #include <encodings_fragment>
    }`
  const reflect = mirror.onBeforeRender
  const last = new T.Matrix4(),
    projection = new T.Matrix4()
  let dirty = true,
    lastTime = 0,
    time = 0
  s.transition((k) => {
    mode.value = k
    dirty = true
  })
  s.update((t) => {
    time = t
  })
  mirror.onBeforeRender = function (renderer, scene, camera, ...args) {
    const still = last.elements.every((v, i) => Math.abs(camera.matrixWorld.elements[i] - v) < 0.00003)
    if (!dirty && still && projection.equals(camera.projectionMatrix) && time - lastTime < 0.13) return
    dirty = false
    lastTime = time
    last.copy(camera.matrixWorld)
    projection.copy(camera.projectionMatrix)
    stage.visible = false
    try {
      reflect.call(this, renderer, scene, camera, ...args)
    } finally {
      stage.visible = true
    }
  }
  s.root.add(mirror)
  return mirror
}

export function platform(s) {
  const stage = s.group(s.root)
  stage.rotation.x = -Math.PI / 2
  const mirror = reflection(s, stage)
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
    const uniforms = mirror.material.uniforms
    shader.uniforms.reflection = uniforms.tDiffuse
    shader.uniforms.reflectionMatrix = uniforms.textureMatrix
    shader.uniforms.warmth = uniforms.warmth
    shader.vertexShader =
      'uniform mat4 reflectionMatrix; varying vec4 projected; varying vec3 plank;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      projected=reflectionMatrix*vec4(position.xy,0.,1.);
      plank=position;
    `
      )
    shader.fragmentShader =
      `
      uniform sampler2D reflection;
      uniform float warmth;
      varying vec4 projected;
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
      roughnessFactor=clamp(.32+.065*warmth+.084*board-.18*pores,.205,.51);
    `
        )
        .replace(
          '#include <output_fragment>',
          `
      vec2 uv=projected.xy/projected.w;
      vec3 surface=vec3(plank.x,plank.z,-plank.y);
      vec3 V=normalize(cameraPosition-surface);
      vec3 ray=reflect(-V,vec3(0.,1.,0.));
      float grazing=pow(1.-max(0.,V.y),4.);
      float joint=abs(fract((plank.y+2.81)/.398)-.5);
      float face=(.18+.82*smoothstep(-.009,0.,plank.z))*(1.-.79*smoothstep(.415,.5,joint));
      float cut=1.-smoothstep(.31,.49,joint);
      vec2 grain=vec2(.0014*(board-.5),.008*pores+.003*(1.-cut));
      vec2 spread=vec2(.005,.015)*roughnessFactor*2.42;
      vec3 bounced=polishedReflection(reflection,uv+grain,spread,pores*3.4);
      vec3 center=texture2D(reflection,clamp(uv+grain,.001,.999)).rgb;
      bounced=mix(bounced,center/(1.+center*.54),.27*cut);
      float left=glint(ray,vec3(-4.65,.216,-.52)-surface,vec2(.31,.184));
      left+=.17*glint(ray,vec3(-3.7,.23,.04)-surface,vec2(.331,.192));
      float right=glint(ray,vec3(4.34,.117,1.04)-surface,vec2(.246,.15));
      float windowLight=glint(ray,vec3(3.41,.34,-.43)-surface,vec2(.34,.27));
      float copper=glint(ray,vec3(-2.85,.265,.04)-surface,vec2(.23,.24));
      vec3 spill=vec3(1.,.001,.423)*left+vec3(.002,.84,1.)*(right+.37*windowLight)+vec3(1.,.06,.15)*copper*.34;
      vec3 cozy=vec3(1.,.34,.067)*(left+.56*copper+.51*right)+vec3(.067,.158,.67)*windowLight;
      float coat=face*(.9+.65*pores-.28*board);
      // Keep the directional window light from clipping the whole board at
      // grazing angles. The sharper fixtures live in the clear coat above it.
      float peak=max(totalSpecular.r,max(totalSpecular.g,totalSpecular.b));
      vec3 satin=totalSpecular*.6/(1.+peak*mix(5.,9.,warmth));
      outgoingLight=(totalDiffuse+satin)*(.16+.84*face);
      outgoingLight+=coat*((.27+.84*grazing)*bounced+mix(1.46*spill,.76*cozy,warmth));
      #include <output_fragment>
    `
        )
  }
  s.mesh(stage, boards(), wood)
  s.shadow(s.root, 0, 0.009, -1.12, 12, 4.1, 0.87)
  return mirror
}
