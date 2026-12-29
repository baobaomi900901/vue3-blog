import * as THREE from 'three'

// Mark each surface before batching. All pieces of the cat use the same finish,
// including the parts with a solid vertex colour (ears, muzzle and whiskers).
export const coat = { face: 1, body: 2, leg: 3, tail: 4, short: 5 }

// Three r134 samples the boundary between morph texture rows in WebGL2.
// Centre both axes so the vertices of a tuft never come from another row.
const morphPars = THREE.ShaderChunk.morphtarget_pars_vertex.replace(
  'y / morphTargetsTextureSize.y',
  '(y + 0.5) / morphTargetsTextureSize.y'
)

const pattern = `
  varying vec3 localPos;
  varying vec2 coatUV;
  varying float region;
  varying float underChin;
  uniform float warmth;
  uniform sampler2D hairs;

  float band(float d, float w){
    return 1.-smoothstep(.38*w,w,abs(d));
  }

  vec3 tabby(vec3 p, float fiber){
    vec3 ginger=vec3(1.,.334,.054);
    vec3 caramel=vec3(.535,.078,.008);
    vec3 honey=vec3(1.,.565,.206);
    vec3 milk=vec3(1.,.786,.521);
    float marks=0.;
    vec3 base=ginger;
    if(region<1.5){
      // M on the brow, wrapping into the crown without a UV seam.
      vec3 q=p/vec3(.259,.226,.225);
      float x=abs(q.x+.012*q.y), y=q.y, z=q.z;
      base=mix(honey,ginger,smoothstep(-.64,.16,y));
      float brow=smoothstep(.33,.48,y);
      float inner=band(x-.018-.55*clamp(y-.4,0.,.46),.09)*brow;
      float outer=band(x-.38+.13*y,.075)*smoothstep(.44,.57,y);
      float crown=band(x,.087)*smoothstep(.63,.87,y);
      marks=max(max(inner,outer),crown)*smoothstep(-.5,.22,z);
      float cheek=1.-smoothstep(.52,.81,z);
      float sweep=y+.365*z-.124*z*z;
      float w=.056+.07*cheek;
      marks=max(marks,max(band(sweep-.32,w),band(sweep-.044,w*.85))*
        cheek*smoothstep(-.78,-.24,z)*smoothstep(.41,.72,x));
      // Pale under-eye arcs, cheeks and chin.
      float rim=length((vec2(x,y)-vec2(.402,.056))*vec2(.99,.92));
      base=mix(base,honey,(1.-smoothstep(.21,.335,rim))*smoothstep(.4,.74,z));
      float arch=length(vec2((x-.438)*.52,y-.395+1.7*(x-.437)*(x-.437)));
      base=mix(base,honey,(1.-smoothstep(.025,.079,arch))*smoothstep(.4,.74,z));
      float muzzle=1.-smoothstep(.39,.79,length(vec2(1.28*x,y+.52)));
      base=mix(base,milk,smoothstep(.42,.82,z)*muzzle);
      base*=.84+.16*smoothstep(-.9,-.32,y);
    } else if(region<2.5){
      // Broad stripes at the spine taper toward the flanks.
      float flank=p.z+.36*(p.y-.36)+.018*sin(16.*p.y+8.*p.z);
      float ends=p.y-.56*p.z;
      float width=.013+.042*smoothstep(.23,.58,ends);
      marks=max(band(flank+.31,width),band(flank+.156,width*.94));
      marks=max(marks,max(band(flank-.01,width),band(flank-.156,width*.82)));
      marks*=smoothstep(.204,.321,ends);
      float bib=smoothstep(.122,.328,p.z)*(1.-smoothstep(.084,.202,abs(p.x)));
      base=mix(ginger,honey,clamp(bib+.44*(1.-smoothstep(.04,.18,p.y)),0.,1.));
      // Toe markings stay on the flank as the paw folds underneath.
      float paw=(1.-smoothstep(.085,.127,p.y))*smoothstep(.052,.145,p.z);
      float toes=abs(abs(p.x)-.222);
      base=mix(base,honey,paw);
      float tip=paw*smoothstep(.11,.176,p.z);
      base=mix(base,milk,.27*tip);
      base*=1.-.42*band(toes-.022,.01)*tip;
      marks*=1.-bib;
      base*=1.-.31*smoothstep(.535,.72,p.y);
    } else if(region<3.5){
      float ring=p.y+.24*abs(p.x)-.21*p.z;
      marks=max(band(ring-.188,.022),band(ring-.267,.026))*.83;
      base=mix(honey,ginger,smoothstep(.075,.199,p.y));
    } else {
      float t=coatUV.x+.009*sin(12.566*coatUV.y+16.*coatUV.x)+.008*fiber;
      float rings=abs(fract(5.52*t+.27)-.5);
      marks=max(1.-smoothstep(.12,.236,rings),smoothstep(.866,.905,t));
      base=mix(honey,ginger,.74+.24*sin(14.*t));
      float rootFade=smoothstep(.072,.19,coatUV.x);
      base=mix(ginger,base,rootFade);
      marks*=rootFade;
    }
    return mix(base,caramel,marks);
  }
`

// Mipmaps average the short brush strokes to a smooth coat at room scale.
function furTexture(s) {
  const map = s.texture(256, 256, (ctx, w, h) => {
    let seed = 903
    const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 16384; i++) {
      const x = random() * w,
        y = random() * h
      ctx.strokeStyle = random() < 0.5 ? '#0006' : '#fff6'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + random() * 1.8 - 0.9, y + 1 + 5 * random())
      ctx.stroke()
    }
  })
  map.encoding = THREE.LinearEncoding
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return map
}

export function tabbyFur(s, warmth) {
  const map = furTexture(s)
  const jaw = new THREE.Vector3()
  const puff = { value: 0 }
  return {
    base: finish(s, warmth, map, false, jaw, puff),
    strands: finish(s, warmth, map, true, jaw, puff),
    jaw,
    puff,
  }
}

function finish(s, warmth, hairs, strands, jaw, puff) {
  const mat = s.mat(0xfff3ee, 0xffefdf, {
    vertexColors: true,
    roughness: 0.93,
    side: strands ? THREE.DoubleSide : THREE.FrontSide,
  })
  mat.customProgramCacheKey = () => (strands ? 'tabby-strands' : 'tabby-coat')
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.warmth = warmth
    shader.uniforms.jaw = { value: jaw }
    shader.uniforms.tailPuff = puff
    shader.uniforms.hairs = { value: hairs }
    shader.vertexShader =
      `
      attribute float coatPart;
      ${strands ? 'attribute vec3 rootPoint;' : ''}
      varying vec3 localPos;
      varying vec2 coatUV;
      varying float region;
      varying float underChin;
      uniform vec3 jaw;
      uniform float tailPuff;
    ` +
      shader.vertexShader
        .replace('#include <morphtarget_pars_vertex>', morphPars)
        .replace(
          '#include <begin_vertex>',
          `
      #include <begin_vertex>
      localPos=${strands ? 'rootPoint' : 'position'};
      coatUV=uv;
      region=coatPart;
      #ifdef USE_SKINNING
        // Lift the undercoat and fan the tips out before the tail bends.
        float loft = tailPuff * smoothstep(.08,.36,uv.x);
        transformed += normal * loft * .024;
        ${strands ? `
          vec3 strand = position - rootPoint;
          float tip = smoothstep(.004,.016,length(strand));
          transformed += loft * mix(strand * .85, normal * (1.3 * length(strand)), tip);
        ` : ''}
      #endif
    `
        )
        .replace(
          '#include <morphtarget_vertex>',
          `
        #include <morphtarget_vertex>
        // Keep the cushion shadow at the feet as the haunches lift.
        #if defined(USE_MORPHTARGETS) && defined(USE_COLOR)
          vColor.rgb *= .51 + .49 * smoothstep(.003, .079, transformed.y);
        #endif
        // Compress fur beneath the moving jaw in both the surface and
        // strand meshes, after resolving the current body pose.
        underChin=0.;
        if (region>1.5 && region<3.5) {
          vec3 d=(transformed-jaw)*vec3(1.,.86,1.);
          underChin=1.-smoothstep(.065,.213,length(d));
          transformed.y-=.056*underChin;
        }
        `
        )
    shader.fragmentShader =
      pattern +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec2 flow=vec2(localPos.x-.87*localPos.z,localPos.y+.27*localPos.z);
        flow.x+=.06*sin(7.*flow.y+4.*flow.x);
        float fiber=texture2D(hairs,flow*1.53).r-.5;
        if(region>4.5) diffuseColor.rgb*=1.+.38*fiber;
        else if(region>.5) {
          vec3 p=localPos+fiber*vec3(.013,.018,.013);
          diffuseColor.rgb*=tabby(p,fiber)*(1.+.55*fiber);
        }
      `
        )
        .replace(
          '#include <normal_fragment_begin>',
          `
          #include <normal_fragment_begin>
          // Both faces of a strand share the coat normal.
          #ifdef DOUBLE_SIDED
            normal *= faceDirection;
          #endif
        `
        )
        .replace(
          '#include <output_fragment>',
          `
        vec3 eyeDir=normalize(vViewPosition);
        float facing=saturate(dot(normal,eyeDir));
        float side=smoothstep(-.7,.35,normal.x-eyeDir.x*facing+.14*normal.y);
        vec3 left=mix(vec3(1.,.013,.39),vec3(1.,.56,.23),warmth);
        vec3 right=mix(vec3(.012,1.1,1.4),vec3(.42,.59,1.),warmth);
        vec3 edge=mix(left,right,side);
        float roll=.56+.44*smoothstep(-.5,.72,normal.y-normal.x*.56);
        vec3 bounce=mix(vec3(.46,.298,.17),vec3(.176,.14,.096),warmth);
        outgoingLight+=diffuseColor.rgb*(bounce+edge*.07)*roll;
        float sheen=pow(1.-facing,mix(2.64,3.17,warmth))*(1.+.6*fiber);
        outgoingLight+=edge*sheen*mix(1.54,.43,warmth)*${strands ? '.55' : '1.'};
        // Soft reflected light on the jaw under the projecting muzzle.
        if(region<1.5 && localPos.y<0.) {
          float chin=smoothstep(.055,.18,-localPos.y)*smoothstep(.04,.2,localPos.z);
          outgoingLight+=chin*diffuseColor.rgb*vec3(.19,.14,.083);
        }
        outgoingLight*=1.-.38*underChin;
        #include <output_fragment>
      `
        )
  }
  return mat
}
