import * as T from 'three'
import { seed, TAU, pointCloud, params } from './tree.js'
const spark = `
varying vec3 vColor;
varying float sharp;
void main(){
 vec2 p=gl_PointCoord*2.-1.;
 float d=length(p);
 float halo=exp(-5.*d)*.19+exp(-13.*d)*.6;
 float star=pow(max(0.,1.-abs(p.x*p.y)*90.),5.)*pow(max(0.,1.-d),3.);
 gl_FragColor=vec4(vColor*(halo+sharp*star*1.4+4.*exp(-d*d*260.))*smoothstep(0.,.22,1.-d),1.);
}`
export function thread(tree, U) {
  const group = new T.Group(),
    rnd = seed(300)
  // Each lane has its own path and the same handedness.
  const position = [],
    info = []
  for (let j = 0; j < 19; j++) {
    const offset = (rnd() - 0.5) * 0.28
    for (let i = 0; i < 3800; i++) {
      const t = (i + rnd()) / 3800
      const a = TAU * (2.98 * t + 0.04),
        scatter = j > 12 ? 0.14 : 0.006
      const r =
        4.62 * Math.pow(1 - t, 0.89) +
        0.19 +
        offset +
        Math.cos(a * 2 + j * 0.29) * 0.06 +
        (rnd() - 0.5) * scatter * 2
      const y =
        0.52 +
        t * 6.48 +
        -0.132 * Math.sin(a - 0.7) +
        offset * 0.72 * Math.cos(a * 1.54 + j * 2) +
        (rnd() - 0.5) * scatter * 2
      position.push(Math.cos(a) * r, y, -Math.sin(a) * r)
      info.push(t, rnd(), j)
    }
  }
  group.add(
    pointCloud(
      { position, info },
      U,
      params +
        `
 attribute vec3 info;
 void main(){
   float t=info.x,b=info.y,lane=info.z;
   vec3 p=position;
   p.y+=.04*sin(time*1.3+p.x*1.4+t*34.+lane*.34);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   float front=smoothstep(-2.,1.,mv.z+23.);
   float trail=pow(.5+.5*cos(36.*t-time*2.3+lane*.12),12.);
   vColor=vec3(1.,.48,.138)*(.1+1.3*front)*(.46+trail*1.85)*(.2+b)*(smoothstep(0.,.032,t))*(1.-smoothstep(.91,1.,t)*.7);
   vColor*=lane<2.?1.75:lane<13.?.27:.21*b*b;
   gl_PointSize=max(1.1,px*(lane<2.?.024:.016)/-mv.z);
   gl_Position=projectionMatrix*mv;
 }`,
      `varying vec3 vColor;void main(){vec2 v=gl_PointCoord*2.-1.;gl_FragColor=vec4(vColor*max(0.,1.-dot(v,v)),1.);}`,
    ),
  )
  const size = []
  for (let i = 0; i < tree.lights.length / 3; i++) size.push(rnd(), rnd(), rnd())
  group.add(
    pointCloud(
      { position: tree.lights, info: size },
      U,
      params +
        `
 attribute vec3 info; varying float sharp;
 void main(){
   vec4 mv=modelViewMatrix*vec4(position,1.);
   float f=info.x,t=info.y*6.28+time*(info.z*2.+1.);
   sharp=smoothstep(.93,1.,f)*(.5+.5*cos(t*1.3));
   vColor=vec3(1.,.337,.035)*(1.31+.86*sin(t)+sharp*1.3)*(.22+smoothstep(-3.,1.8,mv.z+23.))*(1.+pulse*4.);
   gl_PointSize=max(4.,px*(.112+f*f*.225+sharp*.62)/-mv.z);
   gl_Position=projectionMatrix*mv;
 }`,
      spark,
    ),
  )
  return group
}
export function crown(U) {
  const node = new T.Group()
  node.position.y = 7.32
  const p = [],
    coords = []
  const point = (i, r, z) => [Math.sin((i * TAU) / 10) * r, Math.cos((i * TAU) / 10) * r, z]
  for (let i = 0; i < 10; i++) {
    const a = point(i, i % 2 ? 0.216 : 0.5, 0),
      b = point(i + 1, i % 2 ? 0.5 : 0.216, 0)
    for (let s of [1, -1]) {
      p.push(...a, ...b, 0, 0, 0.175 * s)
      coords.push(1, 0, i % 2, 0, 1, i % 2, 0, 0, i % 2)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('bary', new T.Float32BufferAttribute(coords, 3))
  const mat = new T.ShaderMaterial({
    uniforms: U,
    side: T.DoubleSide,
    vertexShader: `
 attribute vec3 bary; varying vec3 uvw;
 void main(){uvw=bary;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec3 uvw;uniform float time;
 void main(){
  vec2 e=uvw.xy;
  float h=1.-e.x-e.y;
  float line=min(min(e.x,e.y),h);
  float grain=fract(sin(dot(floor(gl_FragCoord.xy*.7),vec2(127.1,311.7)))*4375.5);
  float gold=mix(.45,1.75,uvw.z)*(.6+grain*.8)+.8*h;
  vec3 c=vec3(1.,.48,.065)*gold+vec3(3.,2.,.85)*exp(-line*34.)+2.*h*h*h;
  gl_FragColor=vec4(c,1.);
 }`,
  })
  node.add(new T.Mesh(geo, mat))
  return node
}
