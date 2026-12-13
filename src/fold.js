import { seed, pointCloud, TAU, params } from './tree.js'
// Clifford torus in R4. Two independent rotations before perspective division.
export function makeFold(data, U) {
  const position = [],
    angles = [],
    random = seed(161803)
  for (let i = 0; i < 46000; i++) {
    let k = 3 * Math.floor((random() * data.position.length) / 3)
    position.push(data.position[k], data.position[k + 1], data.position[k + 2])
    const u = random() * TAU,
      v = (Math.floor(random() * 43) * TAU) / 43
    angles.push(u, v, random())
  }
  const mesh = pointCloud(
    { position, angles },
    U,
    params +
      `
 uniform float phase;attribute vec3 angles;
 mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
   float f=sin(phase*3.14159265),u=angles.x,v=angles.y;
   vec4 t=vec4(cos(u),sin(u),cos(v),sin(v))*.70710678;
   t.xw=rotate(phase*4.+.55)*t.xw;
   t.yz=rotate(phase*3.1)*t.yz;
   t.zw=rotate(phase*1.47)*t.zw;
   vec3 p=4.6*t.xyz/(1.24-.8*t.w);
   p.xy=rotate(phase*2.)*p.xy;
   p.y+=3.2;
   p=mix(position,p,smoothstep(.07,.94,f));
   vec4 mv=modelViewMatrix*vec4(p,1.);
   vColor=mix(vec3(.55,.65,.73),vec3(1.,.009,.002),smoothstep(-.7,.7,sin(3.*v+u+phase*11.)))*f*f*(.15+pow(angles.z,5.));
   gl_Position=projectionMatrix*mv;gl_PointSize=max(1.,px*(.012+.038*angles.z*angles.z)/-mv.z);
 }`,
    `varying vec3 vColor;
 void main(){vec2 p=gl_PointCoord*2.-1.;gl_FragColor=vec4(vColor*max(0.,1.-dot(p,p)),1.);}`,
  )
  mesh.visible = false
  return mesh
}
export const lens = `
uniform float phase,flash;
uniform sampler2D previous,depthTex;
vec3 splitLight(sampler2D buf, vec2 p,vec2 axis){
 return vec3(texture2D(buf,p+axis).r,texture2D(buf,p).g,texture2D(buf,p-axis).b);
}
vec3 optics(vec2 q,float strength){
 float s=0.;
 float x=q.x+.64-1.28*phase;
 for(int i=0;i<5;i++){
  float k=float(i)*.3-1.;
  vec2 g=q+vec2(x,.25)*k;
  float d=length(g);
  s+=.035*exp(-abs(d-.09)*180.)+.102*exp(-d*14.);
 }
 vec2 a=q-vec2(x*.43,.03);
 float line=exp(-abs(a.y)*265.-abs(a.x)*3.6);
 return strength*(vec3(.25,.28,.31)*s*1.3+vec3(1.,.027,.009)*(line+exp(-length(a)*12.)*.96));
}
`
