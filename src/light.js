import { packetGLSL } from './link.js'
import * as T from 'three'
import { seed, TAU, pointCloud, params } from './tree.js'
// Multiple counter-phased current paths, with discrete fast packets riding the core.
export function thread(tree, U) {
  const group = new T.Group(),
    rng = seed(6403)
  const position = [],
    meta = []
  for (let lane = 0; lane < 10; lane++) {
    for (let i = 0; i < 6600; i++) {
      let f = (i + rng()) / 6600
      const a = (f * 3.03 + 0.026) * TAU
      const dl = lane === 0 ? 0 : 0.064 * Math.sin(lane * 17 + f * 26)
      const r = (0.095 + 4.43 * (1 - f) ** 0.93 + dl) * (0.89 + 0.11 * Math.min(1, f * 17))
      position.push(r * Math.cos(a), 0.22 + f * 6.92 + 0.16 * Math.cos(a) + dl, -r * Math.sin(a))
      meta.push(f, lane, rng())
    }
  }
  group.add(
    pointCloud(
      { position, meta },
      U,
      params +
        packetGLSL +
        `
 attribute vec3 meta;
 uniform float hold;
 void main(){
   float f=meta.x,l=meta.y;vec3 p=position;
   float arc=time*.28+f*24.;
   p.xz*=1.+hold*.11*sin(arc+l*.3);
   p.y+=.055*sin(arc+time)+.35*hold*cos(arc*2.+l);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   float head=pow(.5+.5*cos(28.*f-time*4.+.04*l),32.);
   float front=smoothstep(-1.6,.2,mv.z+23.);
   vColor=vec3(1.,.008,.002)*(.12+front)*(.47+2.3*head)*smoothstep(.0,.05,f)*(1.-smoothstep(.87,1.,f));
   float code=bitAt((f-time*.13)*bitLength);
   vColor*=(l==0.?3.4:.24*meta.z)*(.46+code*1.08);
   vColor+=vec3(.64,.19,.16)*head*code*front;
   if(l==0.)vColor+=vec3(.17)*front*(.2+head);
   gl_PointSize=max(1.12,px*(l==0.?.022:.013)/-mv.z);
   gl_Position=projectionMatrix*mv;
 }`,
      `varying vec3 vColor;void main(){vec2 p=gl_PointCoord*2.-1.;gl_FragColor=vec4(vColor*max(0.,1.-dot(p,p)),1.);}`,
    ),
  )
  const drips = [],
    flow = [],
    tips = [],
    info = []
  // Attach each strand to a sampled branch tip. A traveling peak runs down every fiber.
  for (let i = 0; i < tree.position.length; i += 3) {
    if (rng() > 0.074 || tree.info[(i / 3) * 4] < 0.73 || tree.info[(i / 3) * 4 + 1] < 0.5) continue
    const [x, y, z] = tree.position.slice(i, i + 3)
    const len = Math.min(y - 0.023, (0.15 + 1.22 * rng() ** 2) * (0.98 - y * 0.08)),
      ph = rng(),
      e = rng() ** 3
    drips.push(x, y, z, x + 0.023, y - len, z)
    flow.push(0, ph, e, 1, ph, e)
    tips.push(x + 0.023, y - len, z)
    info.push(len, ph, e)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(drips, 3))
  g.setAttribute('info', new T.Float32BufferAttribute(flow, 3))
  const vs =
    params +
    `
 attribute vec3 info;uniform float hold;
 varying float along,travel;
 void main(){
  float phi=info.y*6.283;
  travel=fract(time*(.46+info.z*.7)+info.y);
  along=info.x;
  vec3 p=position;
  #ifdef TIP
    p.y+=info.x*(1.-travel);
    along=travel;
  #endif
  float wave=hold*exp(-.52*distance(p,hit));
  p+=wave*(hit-p)*.94;
  p.x+=along*.06*sin(phi+time*2.);
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float face=.12+.88*smoothstep(-1.,1.,mv.z+23.);
  vColor=vec3(.81,.89,1.)*face*(.11+info.z)*(.77+.22*sin(phi+time));
  #ifdef TIP
    gl_PointSize=clamp(px*(.012+.044*info.z)/-mv.z,1.3,14.);
    vColor*=4.*sin(travel*3.14159);
  #endif
  gl_Position=projectionMatrix*mv;
 }`
  const mat = {
    uniforms: U,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: vs,
  }
  group.add(
    new T.LineSegments(
      g,
      new T.ShaderMaterial({
        ...mat,
        fragmentShader: `
 varying vec3 vColor; varying float along,travel;
 void main(){float pulse=exp(-abs(travel-along)*21.);
 gl_FragColor=vec4(vColor*(.125+.81*pulse+.68*pow(1.-along,3.)),1.);}`,
      }),
    ),
  )
  group.add(
    pointCloud(
      { position: tips, info },
      U,
      '#define TIP\n' + vs,
      `
 varying vec3 vColor;void main(){vec2 p=gl_PointCoord*2.-1.;gl_FragColor=vec4(vColor*max(0.,1.-dot(p,p)),1.);}`,
    ),
  )
  return group
}
export function crown(U) {
  const p = [],
    a = []
  for (let i = 0; i < 16; i++) {
    const point = (k) => {
      const r = k % 2 ? 0.081 : k % 4 ? 0.4 : 0.62
      return [Math.cos((k * TAU) / 16) * r, Math.sin((k * TAU) / 16) * r, 0]
    }
    for (let side of [1, -1]) {
      p.push(...point(i), ...point(i + 1), 0, 0, side * 0.15)
      a.push(0, 0, 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('core', new T.Float32BufferAttribute(a, 1))
  const star = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms: U,
      side: T.DoubleSide,
      vertexShader: `
 attribute float core;varying float d;void main(){d=core;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
 varying float d;uniform float time;void main(){gl_FragColor=vec4(vec3(2.,.018,.004)+vec3(3.5)*d*d,1.);}`,
    }),
  )
  star.position.y = 7.32
  return star
}
