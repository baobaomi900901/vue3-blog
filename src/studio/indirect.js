import * as T from 'three'
import { color } from './kit'

// A coarse radiosity model of the room. Sample the actual point lights at
// both ends of the lamp fade. Each patch sends one diffuse bounce back out.
function litSurfaces(sources) {
  const patches = []
  const up = new T.Vector3(0, 1, 0)
  const front = new T.Vector3(0, 0, 1)
  const ray = new T.Vector3()
  function patch(x, y, z, normal, area, night, warm) {
    const center = new T.Vector3(x, y, z)
    const energy = [night, warm].flatMap((tint, i) => {
      const sum = new T.Color(0)
      for (const { lamp, power } of sources) {
        ray.subVectors(lamp.position, center)
        const distance = ray.length()
        if (distance >= lamp.distance || ray.dot(normal) <= 0) continue
        const cosine = ray.dot(normal) / distance
        const falloff = (1 - distance / lamp.distance) ** lamp.decay
        sum.add(power[i].clone().multiplyScalar(cosine * falloff))
      }
      return sum.multiply(color(tint)).toArray()
    })
    patches.push({ center, normal, area, energy })
  }
  // Average reflectance includes varnish, desk accessories and the rug.
  for (const x of [-3.12, -1.76, -0.4, 0.96, 2.32]) {
    for (const z of [-1.26, 0]) patch(x, 1.72, z, up, 1.71, 0xb67c80, 0xd69a61)
  }
  for (const x of [-4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8]) {
    for (const z of [-0.88, 0.78]) patch(x, 0, z, up, 2.6, 0x906988, 0xac785b)
  }
  for (const x of [-2.86, -1.13, 0.6]) {
    patch(x, 3.37, -2.31, front, 3.6, 0x755377, 0xa89493)
    patch(x, 5.18, -2.31, front, 2.8, 0x445071, 0x796888)
  }
  return patches
}

const size = new T.Vector3(36, 20, 18)
const origin = new T.Vector3(-6.5, 0, -3)
const extent = new T.Vector3(13, 6.6, 6.4)

// Pack six RGB channel / mode combinations along Z. Each RGBA texel
// holds the constant and XYZ terms of a first-order cosine lobe.
function bake(patches) {
  const { x: w, y: h, z: d } = size
  const stride = w * h * d * 4
  const data = new Uint16Array(stride * 6)
  const coeff = new Float32Array(24)
  const point = new T.Vector3(),
    ray = new T.Vector3()
  let index = 0
  for (let z = 0; z < d; z++)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        point
          .set(x / (w - 1), y / (h - 1), z / (d - 1))
          .multiply(extent)
          .add(origin)
        coeff.fill(0)
        for (const { center, normal, area, energy } of patches) {
          ray.subVectors(center, point)
          const dist2 = ray.lengthSq()
          if (ray.dot(normal) >= 0) continue
          // Suppress leaks across the largest occluder, the desktop.
          const t = (1.6 - point.y) / ray.y
          if (
            t > 0 &&
            t < 1 &&
            Math.abs(point.x + t * ray.x + 0.4) < 3.4 &&
            Math.abs(point.z + t * ray.z + 0.63) < 1.26
          )
            continue
          ray.normalize()
          const solidAngle = (-ray.dot(normal) * area) / (Math.PI * dist2 + area)
          for (let j = 0; j < 6; j++) {
            const flux = energy[j] * solidAngle
            coeff[j * 4] += 0.25 * flux
            coeff[j * 4 + 1] += 0.5 * flux * ray.x
            coeff[j * 4 + 2] += 0.5 * flux * ray.y
            coeff[j * 4 + 3] += 0.5 * flux * ray.z
          }
        }
        for (let j = 0; j < 6; j++)
          for (let c = 0; c < 4; c++) {
            data[index + j * stride + c] = T.DataUtils.toHalfFloat(coeff[4 * j + c])
          }
        index += 4
      }
  const grid = new T.DataTexture3D(data, w, h, d * 6)
  grid.type = T.HalfFloatType
  grid.format = T.RGBAFormat
  grid.magFilter = grid.minFilter = T.LinearFilter
  grid.needsUpdate = true
  return grid
}

const declarations = `
  uniform highp sampler3D roomGrid;
  uniform vec3 gridOrigin, gridExtent, gridSize;
  uniform float roomWarmth;
  vec3 roomLight(vec3 uvw, vec4 lobe){
    vec3 dz=vec3(0.,0.,1./6.);
    return max(vec3(0.),vec3(
      dot(texture(roomGrid,uvw),lobe),
      dot(texture(roomGrid,uvw+dz),lobe),
      dot(texture(roomGrid,uvw+2.*dz),lobe)
    ));
  }
`
const illumination = `
  #include <lights_fragment_end>
  {
    vec3 worldP=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 worldN=(vec4(normal,0.)*viewMatrix).xyz;
    vec3 uvw=clamp((worldP-gridOrigin)/gridExtent,0.,1.);
    uvw=(.5+uvw*(gridSize-1.))/(gridSize*vec3(1.,1.,6.));
    vec4 lobe=vec4(1.,worldN);
    // Sample both halves of the baked grid only while changing lamp mode.
    vec3 gridLight=vec3(0.);
    if(roomWarmth<1.) gridLight+=(1.-roomWarmth)*roomLight(uvw,lobe);
    if(roomWarmth>0.) gridLight+=roomWarmth*roomLight(uvw+vec3(0.,0.,.5),lobe);
    reflectedLight.indirectDiffuse+=material.diffuseColor*gridLight;

    // Two narrow softboxes reflected in the curved edges of finished surfaces.
    float grazing=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.2);
    float bevel=smoothstep(.012,.24,length(fwidth(normal)));
    float sheen=grazing*(.045+.955*bevel)*(1.-abs(worldN.y)*.86);
    vec3 pink=mix(vec3(1.,.003,.32),vec3(.98,.46,.18),roomWarmth);
    vec3 blue=mix(vec3(.006,.82,1.),vec3(.14,.37,1.),roomWarmth);
    vec3 rimColor=mix(pink,blue,smoothstep(-.5,.5,worldN.x+.1*worldP.x));
    reflectedLight.indirectSpecular+=sheen*rimColor*(1.-.72*material.roughness)*mix(.86,.34,roomWarmth);
  }
`

export function indirectLighting(s, sources) {
  const grid = bake(litSurfaces(sources))
  const uniforms = {
    roomGrid: { value: grid },
    gridSize: { value: size },
    gridOrigin: { value: origin },
    gridExtent: { value: extent },
    roomWarmth: { value: 0 },
  }
  s.transition((k) => {
    uniforms.roomWarmth.value = k
  })
  const finishes = new Set()
  s.root.traverse(({ material }) => {
    if (material?.isMeshStandardMaterial) finishes.add(material)
  })
  for (const mat of finishes) {
    // Preserve the cache keys and shader hooks for wood, cloth and metal.
    const key = mat.customProgramCacheKey()
    const finish = mat.onBeforeCompile
    mat.customProgramCacheKey = () => key + '-room'
    mat.onBeforeCompile = function (shader, renderer) {
      finish.call(this, shader, renderer)
      Object.assign(shader.uniforms, uniforms)
      shader.fragmentShader =
        declarations + shader.fragmentShader.replace('#include <lights_fragment_end>', illumination)
    }
  }
  return grid
}
