// One bind-space shader for all six surfaces. The first channel selects
// cloth weave (+) or leather grain (-), followed by skin, metal and rim light.
const finish = {
  Cloth:   [1, 0, 0, .048],
  Leather: [-.19, 0, 0, .06],
  Face:    [0, 1, 0, .03],
  Ink:     [0, .24, 0, 0],
  Hair:    [0, 0, 0, .12],
  Metal:   [0, 0, 1, .14],
}

export function travellerMaterial(source) {
  const material = source.clone()
  material.customProgramCacheKey = () => 'mistline-tailoring'
  material.onBeforeCompile = shader => {
    shader.uniforms.uSurface = { value: finish[source.name] }
    shader.vertexShader = 'varying vec3 vThread;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvThread = position;')
    shader.fragmentShader = 'uniform vec4 uSurface;\nvarying vec3 vThread;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      vec3 eye = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
      vec3 n = inverseTransformDirection(normal, viewMatrix);
      float facing = clamp(abs(dot(eye, normal)),0.,1.);
      float rim = pow(1.-facing, 2.65) * uSurface.w;
      vec3 reflection = inverseTransformDirection(reflect(-eye, normal), viewMatrix);
      float key = smoothstep(.08,.23,reflection.y)*(1.-smoothstep(.23,.45,reflection.y));
      float width = max(length(dFdx(vThread)),length(dFdy(vThread)));
      bool leather = uSurface.x < 0.;
      float detail = 1. - (leather ? smoothstep(.00032,.00082,width) : smoothstep(.00054,.00154,width));
      // Skip texture detail when the thread or pore is smaller than a pixel.
      if (detail > 0. && uSurface.x != 0.) {
        float grain;
        if (leather) {
          vec3 g = fract(floor(vThread * 1870.) * vec3(.1031, .1030, .0973));
          g += dot(g, g.yxz + 33.33);
          grain = fract((g.x + g.y) * g.z) - .5;
        } else {
          grain = sin(dot(vThread,vec3(1820.,1330.,-1260.))) *
                  sin(dot(vThread,vec3(-1710.,1820.,1380.))) * .084;
        }
        outgoingLight *= 1. + abs(uSurface.x) * detail * grain;
      }
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(1.,.92,.91), uSurface.y * .36);
      outgoingLight += mix(vec3(.48,.58,.81),vec3(1.,.82,.62),smoothstep(-.08,.68,n.y)) * rim;
      outgoingLight += vec3(.49,.27,.096) * uSurface.z * (key*.88+.14);
      #include <opaque_fragment>`)
  }
  return material
}
