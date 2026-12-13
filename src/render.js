import { meteor } from './weather.js'
import { lens } from './fold.js'
import { sky, water } from './space.js'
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
 uniform float aspect,time,pulse,mode,strength;
 vec3 flare(vec2 p){
   float r=length(p);
   float theta=atan(p.y,p.x);
   float rays=pow(abs(sin(5.*theta)),9.)*.25+pow(abs(cos(17.*theta)),26.)*.17;
   float f=(.66+rays)*exp(-r*31.)+exp(-abs(p.y)*740.-abs(p.x)*15.)*.92;
   return vec3(1.,.48,.106)*f*(.94+.1*sin(time*3.)+pulse);
 }
 vec3 glow(vec2 uv){
   return texture2D(g0,uv).rgb*.17+texture2D(g1,uv).rgb*.16+texture2D(g2,uv).rgb*.12+texture2D(g3,uv).rgb*.13+texture2D(g4,uv).rgb*.14;
 }
 ${water}
 ${lens}
 ${meteor}
 void main(){
   vec2 q=(v-.5)*vec2(aspect,1.);
   float d=length(q);
   float k=sin(phase*3.14159265),energy=k*k*flash;
   vec2 uv=v+(v-.5)*energy*(.14*sin(d*16.-phase*6.28)+.05);
   vec4 layer=texture2D(src,uv);
   vec3 light=glow(uv);
   if(phase>0.&&phase<1.){
     vec2 axis=(v-.5)*(.032+.037*d)*energy;
     vec3 old=splitLight(previous,uv,axis);
     float factor=smoothstep(.12,.85,phase+.15-.46*d);
     layer.rgb=mix(old,splitLight(src,uv,-axis),factor);
     light*=factor;
     layer.rgb+=optics(q,energy);
   }
   float gain=mode==0.?.63:mode==2.?.57:.35;
   float behind=step(.999999,texture2D(depthTex,uv).r);
   vec3 skyTint=mode==1.?vec3(2.8,.48,.92):mode==2.?vec3(3.4,.4,1.2):mode==3.?vec3(.48,.96,.5):mode==4.?vec3(1.2,.81,1.1):vec3(1.);
   vec3 c=layer.rgb+comet(v)*behind*flash+light*gain*strength+lake(v)*behind+
     skyTint*texture2D(skyTex,v).rgb*behind*.61*smoothstep(floorY-.13,floorY+.05,v.y)+strength*flare((v-star)*vec2(aspect,1.));
   c=1.-exp(-c*1.38*(1.-.72*smoothstep(.23,.80,length((v-.5)*vec2(1.,1.1)))));
   gl_FragColor=vec4(pow(c,vec3(.48)),1.);
 }`
// Nine taps at each of five successive half-resolution scales.
export function pipeline(renderer, scene, cam, U) {
  const type = renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
  const buffer = (depthBuffer) => new T.WebGLRenderTarget(1, 1, { type, depthBuffer })
  let target = buffer(true),
    previous = buffer(true)
  for (const rt of [target, previous]) rt.depthTexture = new T.DepthTexture(1, 1)
  const mips = Array.from({ length: 5 }, () => buffer(false))
  const background = buffer(false)
  const fx = {
    ...U,
    incline: { value: 21 },
    depthTex: { value: target.depthTexture },
    previous: { value: previous.texture },
    skyTex: { value: background.texture },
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
  const stars = material(sky),
    down = material(blur),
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
    target.setSize(w, h)
    if (w !== background.width || h !== background.height) {
      mips.forEach((m, i) => m.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))))
      fx.aspect.value = w / h
      background.setSize(w, h)
      quad.material = stars
      renderer.setRenderTarget(background)
      renderer.render(quad, cam)
    }
    renderer.setRenderTarget(target)
    renderer.render(scene, cam)
    center.set(0, 0, 0).project(cam)
    fx.floorY.value = center.y * 0.5 + 0.5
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
