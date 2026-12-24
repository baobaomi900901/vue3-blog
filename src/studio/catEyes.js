import * as T from 'three'
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export function createEyes(s, head, warmth) {
  const openness = { value: 1 },
    contentment = { value: 0 },
    gaze = { value: new T.Vector2() }
  // Keep each iris in its own frontal coordinates when batching the two eyes.
  const eyes = [-1, 1].map((side) => {
    const eye = new T.SphereGeometry(1, 36, 22)
    const { position, uv } = eye.attributes
    for (let i = 0; i < position.count; i++) {
      uv.setXY(i, position.getX(i), position.getY(i))
    }
    return eye
      .scale(0.054, 0.056, 0.032)
      .rotateY(side * 0.36)
      .translate(side * 0.102, 0, 0.197)
  })
  const amber = new T.ShaderMaterial({
    uniforms: { warmth, openness, gaze, contentment },
    vertexShader: `
      varying vec2 iris;
      varying vec3 eyeNormal, viewDir;
      void main(){
        iris = uv;
        eyeNormal = normalMatrix * normal;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        viewDir = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float warmth, openness, contentment;
      uniform vec2 gaze;
      varying vec2 iris;
      varying vec3 eyeNormal, viewDir;
      void main(){
        vec2 p = iris;
        // Move the lids across the cornea without squashing the iris.
        float crease=mix(-.077+.24*p.x*p.x,.15-.32*p.x*p.x,contentment)*(1.-openness);
        float lid=length(vec2(p.x,(p.y-crease)/openness));
        if(lid>1.) discard;
        float r = length(p);
        float farView = smoothstep(6., 13., viewDir.z);
        float softness = mix(.03, .125, farView);
        float angle = atan(p.y, p.x + .00001);
        float rays = sin(31.*angle + 1.4*sin(9.*angle)) + .6*sin(49.*angle + 5.*r);
        vec3 gold = mix(vec3(1.,.63,.105), vec3(.22,.058,.011), smoothstep(-.8,.51,p.y));
        gold *= 1. + .11*rays*(1.-farView);
        gold *= mix(vec3(.92,.77,.85), vec3(1.,.98,.94), warmth);

        float pupil = length((p-gaze-vec2(0.,.056))/vec2(.59,.744));
        vec3 velvet = vec3(.009,.004,.01) + vec3(.027,.016,.028)*smoothstep(.24,.98,pupil);
        vec3 col = mix(velvet, gold, smoothstep(.97-softness,.99+softness,pupil));
        float outline=smoothstep(.852-softness,.896+softness,lid+.052*p.y);
        col = mix(col, vec3(.029,.007,.005), max(outline,1.-smoothstep(.075,.24,openness)));

        // Catchlights move on the curved surface when the cat turns.
        vec3 n = normalize(eyeNormal);
        vec3 v = normalize(viewDir);
        vec2 q = mix(p, n.xy-v.xy*.5, .39);
        vec3 left = mix(vec3(1.,.15,.59),vec3(1.,.66,.32),warmth);
        vec3 right = mix(vec3(.06,.93,1.),vec3(.46,.69,1.),warmth);
        float edge = pow(1.-clamp(dot(n,v),0.,1.),3.);
        col += .4*edge*mix(left,right,smoothstep(-.65,.65,n.x));
        float key = length((q-vec2(-.254,.328))*vec2(1.,1.13));
        col += (vec3(1.1)+.41*left)*(1.-smoothstep(.112,.191+.31*softness,key));
        col += right*(1.-smoothstep(.042,.105+.2*softness,length(q-vec2(.201,-.204))));
        gl_FragColor = vec4(mix(vec3(.055,.009,.003),col,smoothstep(.095,.26,openness)),1.);
        #include <encodings_fragment>
      }`,
  })
  s.mesh(head, mergeBufferGeometries(eyes), amber, 0, 0.011, 0).castShadow = false
  return { openness, gaze, contentment }
}
