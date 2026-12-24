import * as T from 'three'

// Prefilter the off-camera softboxes once. Their reflections follow surface
// roughness and the viewing angle, while the room itself stays dark.
export function studioReflections(renderer) {
  const rig = new T.Scene()
  const card = new T.PlaneGeometry(1, 1)
  const sources = [
    [-5, 1.6, -3, 0.44, 6, 0xff4f9d, 3.65],
    [5, 1.4, -4, 0.66, 6.2, 0x36ecff, 4.65],
    [1, 5, -2, 5, 0.34, 0xbadfff, 3.55],
    [-3, 4, 4, 2.55, 0.53, 0xffdfbf, 2.05],
    [5, 1.7, 3, 0.24, 3.3, 0xccddff, 2.8],
  ]
  for (const [x, y, z, w, h, tint, intensity] of sources) {
    const lamp = new T.Mesh(card, new T.MeshBasicMaterial({ color: tint }))
    lamp.material.color.convertSRGBToLinear().multiplyScalar(intensity)
    lamp.position.set(x, y, z)
    lamp.scale.set(w, h, 1)
    lamp.lookAt(0, 0, 0)
    rig.add(lamp)
  }
  const generator = new T.PMREMGenerator(renderer)
  const env = generator.fromScene(rig)
  generator.dispose()
  card.dispose()
  rig.children.forEach((lamp) => lamp.material.dispose())
  return env
}

const vertexShader = `
  varying vec2 coord;
  void main(){
    coord=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`

// Use the strongest channel so deeply saturated light still blooms. A soft
// knee suppresses diffuse white paint and retains the sign's colored halo.
const extract = `
  varying vec2 coord;
  uniform sampler2D source;
  uniform vec2 pixel;
  uniform float warmth, hdr;
  vec3 bright(vec2 uv){
    vec3 c=min(texture2D(source,uv).rgb,vec3(7.));
    float peak=max(max(c.r,c.g),c.b);
    float threshold=mix(.55,.76,hdr)+warmth*.19;
    float knee=threshold*.48;
    float roll=clamp(peak-threshold+knee,0.,2.*knee);
    float weight=max(peak-threshold,roll*roll/(4.*knee))/max(.0001,peak);
    return c*weight;
  }
  void main(){
    vec2 d=.5*pixel;
    gl_FragColor=vec4(.25*(bright(coord-d)+bright(coord+d)+
      bright(coord+vec2(d.x,-d.y))+bright(coord+vec2(-d.x,d.y))),1.);
  }
`

// Overlapping taps avoid the cross-shaped halos of a single wide kernel.
const diffuse = `
  varying vec2 coord;
  uniform sampler2D source;
  uniform vec2 pixel;
  void main(){
    vec2 a=vec2(1.,0.)*pixel,b=vec2(0.,1.)*pixel;
    vec3 c=.125*texture2D(source,coord).rgb;
    c+=.125*(texture2D(source,coord+a+b).rgb+texture2D(source,coord-a-b).rgb+
      texture2D(source,coord+a-b).rgb+texture2D(source,coord-a+b).rgb);
    c+=.0625*(texture2D(source,coord+2.*a).rgb+texture2D(source,coord-2.*a).rgb+
      texture2D(source,coord+2.*b).rgb+texture2D(source,coord-2.*b).rgb);
    c+=.03125*(texture2D(source,coord+2.*(a+b)).rgb+texture2D(source,coord-2.*(a+b)).rgb+
      texture2D(source,coord+2.*(a-b)).rgb+texture2D(source,coord-2.*(a-b)).rgb);
    gl_FragColor=vec4(c,1.);
  }
`

const compose = `
  varying vec2 coord;
  uniform sampler2D source, glow0, glow1, glow2, glow3, glow4, zMap;
  uniform vec2 pixel, clip;
  uniform float warmth, focal, hdr;
  float depthAt(vec2 uv) {
    float d=texture2D(zMap,uv).x;
    return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
  }
  float horizon(float z,vec2 d,float r){
    float diff=z-depthAt(coord+d);
    return diff*inversesqrt(diff*diff+r*r)*(1.-smoothstep(.12,.59,abs(diff)));
  }
  // Opposite taps cancel on flat or sloping surfaces, but darken intersections.
  float contact(float z) {
    float occlusion=0.;
    vec2 dir=vec2(.8,.6);
    for(int i=0;i<7;i++){
      float r=.026+.0061*float(i*i);
      vec2 delta=dir*pixel*clamp(focal*r/z,1.,37.);
      occlusion+=max(0.,horizon(z,delta,r)+horizon(z,-delta,r)-.045);
      dir=mat2(.362,.932,-.932,.362)*dir;
    }
    return clamp(1.-.142*occlusion,.26,1.);
  }
  vec3 upsample(sampler2D tex,vec2 r) {
    return .25*(texture2D(tex,coord+r).rgb+texture2D(tex,coord-r).rgb
      +texture2D(tex,coord+vec2(r.x,-r.y)).rgb+texture2D(tex,coord+vec2(-r.x,r.y)).rgb);
  }
  vec3 shoulder(vec3 c){
    // Leave the midtones intact and roll the top stops into white.
    vec3 excess=max(c-.68,0.);
    return min(c,vec3(.68))+.32*(1.-exp(-excess/.32));
  }
  void main(){
    vec3 rgb=texture2D(source,coord).rgb;
    float z=depthAt(coord);
    if(z<clip.y-.1) {
      rgb*=contact(z);
    } else {
      float radial=1.-smoothstep(.02,.78,distance(coord,vec2(.49,.42)));
      rgb+=vec3(.00095,.0052,.036)*warmth*(.25+.75*radial);
    }
    vec3 bloom=.15*upsample(glow0,1.36*pixel)+.21*upsample(glow1,2.15*pixel)
      +.24*upsample(glow2,4.3*pixel)+.24*upsample(glow3,8.6*pixel)+.16*upsample(glow4,17.2*pixel);
    rgb+=bloom*mix(.94,.28,hdr)*mix(1.,.49,warmth);
    rgb=LinearTosRGB(vec4(shoulder(max(vec3(0.),rgb)),1.)).rgb;
    float luma=dot(rgb,vec3(.2126,.7152,.0722));
    rgb=mix(vec3(luma),rgb,mix(1.068,1.015,warmth));
    rgb=pow(max(vec3(0.),rgb),vec3(mix(1.13,1.075,warmth)))*1.025;
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5;
    rgb+=grain*.018*smoothstep(.017,.16,luma);
    gl_FragColor=vec4(rgb,1.);
  }
`

export function createLightingPass(renderer, camera) {
  if (!renderer.capabilities.isWebGL2) return null
  const gl = renderer.getContext()
  const samplesFor = (format) =>
    Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) || [])
  const depthSamples = samplesFor(gl.DEPTH_COMPONENT24)
  const useHdr = renderer.extensions.has('EXT_color_buffer_float')
  const compatible = samplesFor(useHdr ? gl.RGBA16F : gl.SRGB8_ALPHA8).filter((n) => depthSamples.includes(n))
  const Target = compatible.length ? T.WebGLMultisampleRenderTarget : T.WebGLRenderTarget
  const type = useHdr ? T.HalfFloatType : T.UnsignedByteType
  const colorTarget = new Target(1, 1, { type })
  colorTarget.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
  // Reflector inherits renderer.outputEncoding in r134. Match both cameras
  // so a program compiled during a mirrored render can be reused safely.
  renderer.outputEncoding = useHdr ? T.LinearEncoding : T.sRGBEncoding
  colorTarget.texture.encoding = renderer.outputEncoding
  const bloom = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false }))
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const warmth = { value: 0 }
  const pass = (fragmentShader, uniforms = {}) =>
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        source: { value: null },
        pixel: { value: new T.Vector2() },
        warmth,
        hdr: { value: +useHdr },
        ...uniforms,
      },
    })
  const first = pass(extract),
    blur = pass(diffuse)
  const combine = pass(compose, {
    zMap: { value: colorTarget.depthTexture },
    clip: { value: new T.Vector2(camera.near, camera.far) },
    ...Object.fromEntries(bloom.map((target, i) => ['glow' + i, { value: target.texture }])),
    focal: { value: 1 },
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), first)
  quad.frustumCulled = false
  function draw(material, source, destination) {
    quad.material = material
    material.uniforms.source.value = source.texture
    material.uniforms.pixel.value.set(1 / source.width, 1 / source.height)
    renderer.setRenderTarget(destination)
    renderer.render(quad, screen)
  }
  return {
    type,
    resize() {
      const { width, height } = renderer.domElement
      const limit = width * height > 1900000 ? 2 : 4
      if (compatible.length)
        colorTarget.samples = compatible.find((n) => n <= limit) ?? Math.min(...compatible)
      colorTarget.setSize(width, height)
      combine.uniforms.focal.value = height / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2)))
      bloom.forEach((target, i) =>
        target.setSize(Math.max(1, width >> (i + 1)), Math.max(1, height >> (i + 1)))
      )
    },
    render(scene, k) {
      warmth.value = k
      renderer.setRenderTarget(colorTarget)
      renderer.render(scene, camera)
      draw(first, colorTarget, bloom[0])
      for (let i = 1; i < bloom.length; i++) draw(blur, bloom[i - 1], bloom[i])
      draw(combine, colorTarget, null)
    },
    dispose() {
      for (const item of [colorTarget, ...bloom, first, blur, combine, quad.geometry]) item.dispose()
    },
  }
}
