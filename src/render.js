import { transmission } from './link.js'
import alpine from './art/alps.png'
import { lens } from './fold.js'
import { valley } from './space.js'
import * as T from 'three'
const quadVS = `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
const blur = `
 varying vec2 v;
 uniform sampler2D src;
 uniform vec2 offset;
 void main(){
  vec2 a=offset,b=offset*vec2(1.,-1.);
  vec3 col=.25*texture2D(src,v).rgb;
  col+=.125*(texture2D(src,v+a).rgb+texture2D(src,v-a).rgb+texture2D(src,v+b).rgb+texture2D(src,v-b).rgb);
  col+=.0625*(texture2D(src,v+2.*a).rgb+texture2D(src,v-2.*a).rgb+texture2D(src,v+2.*b).rgb+texture2D(src,v-2.*b).rgb);
  gl_FragColor=vec4(col,1.);
 }`
const composite = `
 varying vec2 v;
 uniform sampler2D src,g0,g1,g2,g3,g4;
 uniform vec2 star;
 uniform float aspect,time,pulse,mode,strength,arrival;
 vec3 flare(vec2 p){

   float r=length(p);
   float theta=atan(p.y,p.x);
   float ray=pow(abs(cos(4.*theta)),50.);
   float f=.87*exp(-r*28.)+ray*1.3*exp(-r*33.)+exp(-abs(p.y)*740.-abs(p.x)*10.)*1.8;
   return (mix(vec3(1.,.004,.001),vec3(1.,.38,.074),arrival*step(3.5,mode))*f+vec3(3.8)*exp(-r*140.))*(.98+.11*sin(time*4.)+.82*pulse);
 }
  vec3 glow(vec2 uv){
   return texture2D(g0,uv).rgb*.17+texture2D(g1,uv).rgb*.16+texture2D(g2,uv).rgb*.12+texture2D(g3,uv).rgb*.13+texture2D(g4,uv).rgb*.14;
 }
 ${valley}
 ${lens}
 ${transmission}

 void main(){
   vec2 q=(v-center)*vec2(aspect,1.);
   float d=length(q);
   float k=sin(phase*3.14159265),energy=k*k*flash;

   float batch=floor(time*28.);
   float cut=noise(vec2(floor(v.y*91.),batch));
   float shift=step(.83,cut)*(cut-.89)*(.75*energy+.21*pulse)*flash;
   vec2 uv=v+(v-center)*energy*(.09*sin(d*16.-phase*6.28)+.05);
   uv.x+=shift;

   vec4 layer=texture2D(src,uv);
   vec3 light=glow(uv);
   if(phase>0.&&phase<1.){
     vec2 axis=(v-center)*(.011+.02*d)*energy+vec2(shift*.15,0.);
     vec3 old=splitLight(previous,uv,axis);
     float factor=smoothstep(.12,.85,phase+.15-.46*d);
     layer.rgb=mix(old,splitLight(src,uv,-axis),factor);
     light*=factor;
     layer.rgb+=optics(q,energy);
   }

   float gain=mode==0.?.32:mode==1.?.42:.29;
   float behind=step(.999999,texture2D(depthTex,uv).r);
   vec3 c=relay(v)*behind+layer.rgb+light*gain*strength+lake(v)*behind+
     mountain(v+vec2(shift,0.),energy)*behind+strength*flare((v-star)*vec2(aspect,1.));
   c+=vec3(.98,.008,.001)*exp(-abs(q.x)*16.-abs(v.y-floorY)*136.)*(.94+hold);
   c=1.-exp(-c*1.32*(1.-.67*smoothstep(.31,.77,length(v-.5))));
   vec3 outColor=pow(c,vec3(.48));
   float grain=(noise(gl_FragCoord.xy+batch)-.5)*.025;
   gl_FragColor=vec4(outColor+grain,1.);
 }`
// Nine taps at each of five successive half-resolution scales.
export function pipeline(renderer, scene, cam, U) {
  const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  const buffer = (depthBuffer) => new T.WebGLRenderTarget(1, 1, { type, depthBuffer })
  let target = buffer(true),
    previous = buffer(true)
  for (const rt of [target, previous]) rt.depthTexture = new T.DepthTexture(1, 1)
  const mips = Array.from({ length: 5 }, () => buffer(false))
  const background = new T.TextureLoader().load(alpine)
  const fx = {
    ...U,
    incline: { value: 21 },
    depthTex: { value: target.depthTexture },
    previous: { value: previous.texture },
    alpine: { value: background },
    center: { value: new T.Vector2() },
    floorY: { value: 0.24 },
    src: { value: null },
    offset: { value: new T.Vector2() },
    star: { value: new T.Vector2() },
    aspect: { value: 1 },
  }
  mips.forEach((m, i) => (fx['g' + i] = { value: m.texture }))
  const material = (fragmentShader) =>
    new T.ShaderMaterial({
      uniforms: fx,
      fragmentShader,
      vertexShader: quadVS,
      depthTest: false,
      depthWrite: false,
    })
  const down = material(blur),
    final = material(composite)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), down)
  quad.frustumCulled = false
  const center = new T.Vector3()
  function render() {
    if (U.phase.value === 0 && U.capture.value) {
      U.capture.value = false
      ;[previous, target] = [target, previous]
      fx.previous.value = previous.texture
      fx.depthTex.value = target.depthTexture
    }
    const { width: w, height: h } = renderer.domElement

    if (w !== target.width || h !== target.height || mips[0].width !== w >> 1) {
      target.setSize(w, h)
      mips.forEach((m, i) => m.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))))
      fx.aspect.value = w / h
    }
    renderer.setRenderTarget(target)
    renderer.render(scene, cam)
    center.set(0, 0, 0).project(cam)
    fx.floorY.value = center.y * 0.5 + 0.5
    fx.center.value.set(0.5 * center.x + 0.5, 0.5)
    fx.incline.value = 1 / Math.max(0.048, Math.abs(Math.sin(cam.rotation.x)) * 0.75)
    center.set(0, 7.32, 0).project(cam)
    fx.star.value.set(center.x * 0.5 + 0.5, center.y * 0.5 + 0.5)
    quad.material = down
    let src = target
    for (const m of mips) {
      fx.src.value = src.texture
      fx.offset.value.set(1.13 / src.width, 1.13 / src.height)
      renderer.setRenderTarget(m)
      renderer.render(quad, cam)
      src = m
    }
    fx.src.value = target.texture
    quad.material = final
    renderer.setRenderTarget(null)
    renderer.render(quad, cam)
  }
  return render
}
