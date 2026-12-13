import { pointCloud, seed, TAU, params } from './tree.js'
// Fine ice fragments curl with an analytic vortex at the screen-space pointer.
export function weather(U) {
  const rnd = seed(317)
  const position = [],
    grain = []
  for (let i = 0; i < 8900; i++) {
    const a = rnd() * TAU,
      z = rnd(),
      low = i < 3900
    const h = low ? Math.pow(z, 4) * 1.14 : z * 7
    const r = low ? rnd() * 7.4 : (0.4 + 4.15 * (1 - z)) * (0.4 + rnd() * 0.9)
    position.push(Math.cos(a) * r, h, Math.sin(a) * r)
    grain.push(rnd(), rnd(), rnd(), low ? 1 : 0)
  }
  return pointCloud(
    { position, grain },
    U,
    params +
      `
 attribute vec4 grain;uniform vec2 cursor;uniform float wind,mode;
 void main(){
  float seed=grain.y,base=grain.w;
  vec3 p=position;
  p.y+=.07+.06*cos(2.*time+45.*seed)+.18*fract(time*.21+seed);
  p.x+=.125*sin(p.y+time*.7+12.*seed);
  p.z+=.11*cos(p.x-time*.38);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  vec4 clip=projectionMatrix*mv;
  vec2 d=clip.xy/clip.w-cursor;
  float curve=wind*exp(-dot(d,d)*32.);
  clip.xy+=vec2(d.y,-d.x)*curve*.96*clip.w;
  gl_Position=clip;
  float bright=.52+.45*sin(grain.x*75.+time*1.23);
  float power=pow(grain.z,3.);
  gl_PointSize=max(1.,px*(.006+.037*power+.054*curve)/-mv.z);
  vec3 tint=mode==4.?vec3(.43,.7,1.):mix(vec3(1.,.49,.138),vec3(.25,.72,1.),step(.79,seed));
  vColor=tint*(.43+bright)*(.12+grain.z)*(.5+power)*(.24+.47*smoothstep(-3.,2.,mv.z+23.)+curve*2.);
  vColor*=(1.+pulse*2.)*(mode==2.?.24:1.);
 }`,
    `
 varying vec3 vColor;
 void main(){
  float r=length(gl_PointCoord*2.-1.);
  gl_FragColor=vec4(vColor*pow(max(0.,1.-r*r),2.),1.);
 }`,
  )
}
export const meteor = `
 vec3 comet(vec2 uv){
  float cycle=mod(time+3.,12.);
  if(cycle>2.1)return vec3(0.);
  vec2 p=(uv-vec2(.89,.973))*vec2(aspect,1.);
  float dir=mod(floor((time+3.)/12.),2.);
  if(dir>.5)p.x=-(uv.x-.11)*aspect;
  float streak=.38*cycle;
  float y=p.y-.41*p.x;
  float along=p.x+streak;
  float tail=exp(-abs(y)*990.)*exp(-abs(along)*19.)*step(0.,along);
  float head=exp(-length(vec2(along,y))*239.);
  return vec3(.44,.81,1.)*(tail*.52+head)*smoothstep(0.,.5,cycle)*smoothstep(0.,1.1,2.1-cycle);
 }`
