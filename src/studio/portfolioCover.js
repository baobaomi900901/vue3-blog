import * as THREE from 'three'

// A single alpha mask keeps the lettering crisp in both lighting modes.
export function createPortfolioCover(s, panel) {
  const { width, height } = panel.geometry.parameters
  const aspect = width / height
  panel.material.map = s.texture(1024, 576, (ctx, w, h) => {
    ctx.font = 'bold 216px Arial, sans-serif'
    ctx.letterSpacing = '-6px'
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    const metrics = ctx.measureText('Portfolio')
    const baseline = (h + metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2
    ctx.fillText('Portfolio', w / 2, baseline, w * 0.82)
  })
  const waves = Array.from({ length: 3 }, () => new THREE.Vector3(0, 0, 1))
  const cover = { value: 1 }
  const reach = { value: 1 }
  const warmth = { value: 0 }
  const darkScreen = { value: false }
  const phase = { value: 0 }
  s.transition((k) => { warmth.value = k })

  panel.material.customProgramCacheKey = () => 'portfolio-cover'
  panel.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      waves: { value: waves },
      aspect: { value: aspect },
      cover,
      reach,
      warmth,
      darkScreen,
      phase,
    })
    shader.fragmentShader = `
      uniform vec3 waves[3];
      uniform float aspect, cover, warmth, reach, phase;
      uniform bool darkScreen;

      // Two folds share a luminous edge, with a wider, softer falloff inside.
      vec3 silk(vec2 uv, float t, vec3 startTint, vec3 endTint, vec3 paper) {
        float x = uv.x;
        float edge = .16 + .105 * cos(5.4 * x + t) + .045 * sin(9. * x - 2. * t);
        float d = uv.y - edge;
        float fold = uv.y - .095 - .102 * sin(6.7 * x + t + .7) - .04 * cos(10. * x - t);
        float hue = .5 + .5 * sin(4.3 * x - t + .8);
        vec3 tint = mix(startTint, endTint, hue);
        vec3 shade = mix(vec3(.13, .035, .84), tint, .48);
        float band = exp(-abs(d) * mix(10., 38., smoothstep(-.01, .01, d)));
        float rim = 1. - smoothstep(.001, .013, abs(d));
        float soft = exp(-14. * abs(fold));
        float sharp = exp(-108. * abs(fold));
        vec3 color;
        if (darkScreen) {
          color = paper + tint * (.58 * band + .38 * rim);
          color += shade * (.64 * soft + .56 * sharp);
          color += vec3(.42, .26, .32) * rim * exp(-22. * abs(fold));
        } else {
          color = mix(paper, tint, .72 * band);
          color = mix(color, shade, .44 * soft + .36 * sharp);
          color = mix(color, vec3(1.), .62 * rim);
        }
        return mix(color, paper, smoothstep(.29, .42, uv.y));
      }

      float sparkle(vec2 delta, float t) {
        vec2 p = abs(delta * vec2(aspect, 1.));
        float size = .036 + .014 * sin(t);
        return 1. - smoothstep(.35 * size, size, p.x + p.y + 190. * p.x * p.y);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `
      vec2 scale = vec2(aspect, 1.);
      vec2 offset = vec2(0.);
      float light = 0.;
      for (int i = 0; i < 3; i++) {
        float age = waves[i].z;
        if (age >= 1.) continue;
        vec2 delta = (vUv - waves[i].xy) * scale;
        float radius = length(delta);
        float d = radius - age * .36 * reach;
        float envelope = exp(-285. * d * d) * (1. - smoothstep(.04, 1., age));
        float slope = sin(d * 78.) * envelope;
        offset += delta / max(radius, .016) * slope * .011 * reach;
        light += cos(d * 78.) * .12 * envelope * (.5 + .5 * reach);
      }
      vec2 st = clamp(vUv + offset / scale, .001, .999);
      vec3 dawn = mix(vec3(.48, .075, 1.), vec3(1., .11, .26), warmth);
      vec3 sky = mix(vec3(.015, .8, 1.), vec3(.055, .33, 1.), warmth);
      vec3 paper = darkScreen
        ? mix(vec3(.007, .016, .088), vec3(.05, .012, .12), st.x)
        : mix(vec3(.87, .95, 1.), vec3(1., .94, .98), st.x);
      paper = silk(st, phase, sky, dawn, paper);
      paper = silk(1. - st, 1.6 - phase, sky, dawn, paper);
      float twinkle = sparkle(st - vec2(.19, .76), phase * 3.)
                    + sparkle(st - vec2(.86, .268), phase * 4. + 2.);
      paper = mix(paper, darkScreen ? vec3(.94, .84, 1.) : vec3(.12, .045, .67), twinkle);

      // The sheen moves through the letter mask without moving the type.
      float u = st.x + .12 * sin(phase * 2. + st.y * 4.);
      float glint = fract(phase / 3.141593) * 1.65 - .32 - st.x - .22 * (st.y - .5);
      float sheen = exp(-85. * glint * glint);
      vec3 ink;
      if (darkScreen) {
        vec3 pearl = mix(vec3(.42, 1., .98), vec3(1., .83, .38), warmth);
        ink = mix(pearl, vec3(1., .56, .89), smoothstep(.05, .55, u));
        ink = mix(ink, vec3(.29, .9, 1.), smoothstep(.52, .96, u));
        ink = mix(ink, vec3(1.2), .94 * sheen);
        paper *= 1. + min(light, 0.) * 2.;
        paper += vec3(.48, .74, 1.) * max(light, 0.);
      } else {
        ink = mix(vec3(.008, .04, .42), vec3(.14, .012, .36), smoothstep(.05, .55, u));
        ink = mix(ink, vec3(.006, .09, .48), smoothstep(.52, .96, u));
        ink = mix(ink, vec3(.19, .36, 1.), .85 * sheen);
        paper += vec3(1.6, 1.3, .8) * light;
      }
      float letters = texture2D(map, st).a * cover;
      diffuseColor.rgb *= mix(paper, ink, letters);
    `)
  }

  let next = 0
  function ripple(uv) {
    const last = waves[(next + waves.length - 1) % waves.length]
    const distance = Math.hypot((uv.x - last.x) * aspect, uv.y - last.y)
    if (last.z < 0.085 || (last.z < 1 && distance < 0.075)) return
    waves[next].set(uv.x, uv.y, 0)
    next = (next + 1) % waves.length
  }
  function update(dt, focused, reduced, dark) {
    darkScreen.value = dark
    if (!focused && !reduced) phase.value = (phase.value + dt * .56) % (2 * Math.PI)
    // Limit the ripple to the pointer's vicinity when reduced motion is enabled.
    reach.value = reduced ? 0.4 : 1
    const fade = reduced ? 1 : dt * 3
    cover.value = THREE.MathUtils.clamp(cover.value + (focused ? -fade : fade), 0, 1)
    for (const wave of waves) wave.z = focused ? 1 : Math.min(1, wave.z + dt / 0.7)
  }
  return { ripple, update, get moving() { return waves.some((wave) => wave.z < 1) } }
}
