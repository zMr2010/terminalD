import { AdditiveBlending, Color, DoubleSide, Matrix4, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'

// A narrow sky reflection reads more like chased metal than a uniformly bright
// albedo. Compute the window band from the reflected view vector, so the same
// highlight slides across all the joined trim when the player orbits.
export function metalFinish(material, brass) {
  material.customProgramCacheKey = () => (brass ? 'station-brass' : 'station-iron')
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 nView = normalize(vViewPosition);
      vec3 mirrorDir = inverseTransformDirection(reflect(-nView, normal), viewMatrix);
      float skyLight = smoothstep(-.04,.18,mirrorDir.y)*(1.-smoothstep(.3,.58,mirrorDir.y));
      float glint = pow(1.-abs(dot(nView,normal)),3.);
      float rib = .67+.33*smoothstep(.1,.15,abs(sin(12.4*mirrorDir.x+8.1*mirrorDir.z)));
      float glimmer = smoothstep(.13,.16,mirrorDir.y)*(1.-smoothstep(.23,.27,mirrorDir.y));
      float reflection = rib*(.58*glimmer+.32*skyLight+.07*smoothstep(.04,.85,mirrorDir.y));
      outgoingLight += ${brass ? 'vec3(.73,.42,.19)' : 'vec3(.078,.107,.162)'} * (reflection + glint*.28);
      #include <opaque_fragment>
    `
    )
  }
}

// The reflector renders below the floor into a small, unmultisampled buffer.
// A stretched roughness kernel breaks up the image along the grain. The base
// floor still receives direct illumination, shadows and its painted joints.
export function polishedFloor(gl, room, tower) {
  if (!gl.extensions.has('EXT_color_buffer_float')) return null
  const shader = {
    uniforms: {
      ...Reflector.ReflectorShader.uniforms,
      uIntensity: { value: tower ? 0.355 : 0.322 },
    },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vProjected;
      varying vec3 vPoint;
      void main(){
        vProjected=textureMatrix*vec4(position,1.);
        vPoint=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec4 vProjected;
      varying vec3 vPoint;
      uniform sampler2D tDiffuse;
      uniform float uIntensity;
      float hash(vec2 p){
        vec3 h=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      void main(){
        float grain=hash(floor(vPoint.xz*vec2(310.,108.)))-.5;
        vec2 st=vProjected.xy/vProjected.w;
        float v=clamp(abs(normalize(vPoint-cameraPosition).y),0.,1.);
        float fresnel=pow(1.-v,2.);
        float edge=smoothstep(.01,.13,v);
        vec2 span=vec2(.0027,.0125)*(.86+.58*fresnel);
        st += vec2(.001*grain, .008*grain);
        vec3 radiance = vec3(0.);
        for(int i=0;i<9;i++) {
          float y=float(i)*.25-1.;
          vec2 offset=vec2(sin(float(i)*3.54),y);
          radiance += texture2D(tDiffuse,st+span*offset).rgb;
        }
        radiance/=9.;
        float opacity = uIntensity*edge*(.14+1.43*fresnel+.11*grain);
        opacity *= .78+smoothstep(.28,1.12,dot(radiance,vec3(.24,.5,.26)));
        gl_FragColor=vec4(radiance,clamp(opacity,0.,.72));
        #include <colorspace_fragment>
      }
    `,
  }
  const surface = new Reflector(new PlaneGeometry(room.extent[0] * 2, room.extent[1] * 2), {
    textureWidth: 576,
    textureHeight: 352,
    multisample: 0,
    clipBias: 0.001,
    shader,
  })
  surface.material.transparent = true
  surface.material.depthWrite = false
  surface.rotation.x = -Math.PI / 2
  surface.position.y = 0.002
  surface.name = 'Floor sheen'
  const render = surface.onBeforeRender
  const previous = new Matrix4(),
    projection = new Matrix4()
  let last = -1000
  surface.onBeforeRender = function (renderer, scene, camera) {
    const now = performance.now()
    if (now - last < 110 && previous.equals(camera.matrixWorld) && projection.equals(camera.projectionMatrix)) return
    last = now
    previous.copy(camera.matrixWorld)
    projection.copy(camera.projectionMatrix)
    render.call(this, renderer, scene, camera)
  }
  return surface
}

// Window shafts are sparse translucent light cards in the room, depth-tested
// against scenery. Their edges dissolve near the camera and parallel views.
export function daylight(k, tower) {
  const sun = new ShaderMaterial({
    uniforms: {
      lightTint: { value: new Color(tower ? '#8abafa' : '#ffe2b6') },
      strength: { value: tower ? 0.052 : 0.066 },
    },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec2 t;
      varying vec3 pos;
      void main() {
        t=uv;
        pos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec2 t;
      varying vec3 pos;
      uniform vec3 lightTint;
      uniform float strength;
      float streak(float x,float center,float w) {
        return 1.-smoothstep(.0,w,abs(x-center));
      }
      void main(){
        vec3 eye=cameraPosition-pos;
        float edgeFade=smoothstep(1.,4.,abs(eye.z))*smoothstep(.04,.34,abs(normalize(eye).z));
        float cone=(t.x-.75*t.y)/(1.-t.y*.43);
        float haze=streak(cone,.195,.29)*.35+streak(cone,.112,.071)*.22+
          streak(cone,.228,.038)*.48+streak(cone,.19,.014)*.46+
          streak(cone,.311,.026)*.72+streak(cone,.45,.091)*.285;
        float feather=smoothstep(.0,.26,t.y)*(1.-smoothstep(.83,1.,t.y));
        feather*=smoothstep(.0,.091,t.x)*(1.-smoothstep(.91,1.,t.x));
        gl_FragColor=vec4(lightTint,edgeFade*strength*haze*feather);
        #include <colorspace_fragment>
      }
    `,
  })
  sun.forceSinglePass = true
  const geometry = new PlaneGeometry(16.1, 7.38)
  for (const [n, z] of [-6.7, -3.41, -1.36, 1.74, 3.84, 6.62].entries()) {
    const mesh = new Mesh(geometry, sun)
    mesh.position.set((5.8 - 0.74 * n) * (tower ? -1 : 1), 3.74, z)
    mesh.rotation.y = tower ? Math.PI : 0
    mesh.renderOrder = 2
    k.group.add(mesh)
  }
}
