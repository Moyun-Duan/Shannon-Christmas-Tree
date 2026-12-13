import { pointCloud, seed, params, TAU } from './tree.js'
export function weather(U) {
  const rng = seed(6901),
    position = [],
    flake = []
  for (let i = 0; i < 12500; i++) {
    const kind = i < 7200 ? 0 : i < 11600 ? 1 : 2
    const z = kind === 0 ? -21 + rng() * 34 : 0
    position.push((rng() - 0.5) * (23 - z) * 1.4, rng(), z)
    flake.push(kind, rng(), rng(), rng())
  }
  return pointCloud(
    { position, flake },
    U,
    params +
      `
 attribute vec4 flake;uniform vec2 cursor;uniform float wind,hold,mode;
 varying float shape;
 void main(){
   float n=flake.y,g=flake.z,b=flake.w;
   shape=flake.x;
   vec3 p=position;
   if(shape<.5){
    float span=23.-p.z;
    p.y=3.+(fract(p.y-time*.037*(.38+1.5*n))-.5)*span*.92;
    p.x=(fract(p.x/span*.72-time*.021*(.4+n))-.5)*span*1.4+.34*sin(time*1.1+g*60.);
   }else{
    float h=fract(p.y-time*(.034+.12*n));
    float a=6.283*g+time*(.18+.17*b);
    float r=shape<1.5?(4.4-3.84*h)*(.35+.84*n):sqrt(b)*7.8;
    p=vec3(cos(a)*r,shape<1.5?.1+7.*h:.02+.29*h*h,sin(a)*r);
   }
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   vec2 d=gl_Position.xy/gl_Position.w-cursor;
   float swirl=wind*exp(-dot(d,d)*35.);
   gl_Position.xy+=vec2(d.y,-d.x)*gl_Position.w*swirl*.83;
   float bright=.52+.44*cos(time*2.+g*74.);
   float size=shape<.5?.052+.13*pow(n,6.):.014+.029*g;
   gl_PointSize=clamp(px*size/max(-mv.z,2.),1.5,28.);
   vec3 c=shape>.5&&b<.67?vec3(1.,.009,.002):vec3(.91,.94,1.);
   vColor=c*(.11+b)*bright*(shape<.5?.3:1.37)*(.72+3.*swirl+pulse);
   if(mode==1.&&shape>.5)vColor*=.19;
 }`,
    `
 varying float shape;varying vec3 vColor;
 void main(){
  vec2 p=gl_PointCoord*2.-1.;
  vec2 s=vec2((p.x+p.y)*3.4,(p.x-p.y)*.62);
  float d=shape<.5?dot(s,s):dot(p,p);
  gl_FragColor=vec4(vColor*pow(max(0.,1.-d),2.),1.);
 }`,
  )
}
