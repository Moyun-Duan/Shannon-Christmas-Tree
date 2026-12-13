import * as T from 'three'
export const TAU = 2 * Math.PI
export function seed(n) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function pointCloud(data, uniforms, vertexShader, fragmentShader, additive = true) {
  const geo = new T.BufferGeometry()
  for (const [key, arr] of Object.entries(data))
    geo.setAttribute(
      key,
      new T.Float32BufferAttribute(arr, key === 'position' ? 3 : (arr.length * 3) / data.position.length),
    )
  const m = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: additive ? T.AdditiveBlending : T.NormalBlending,
    depthWrite: false,
  })
  const mesh = new T.Points(geo, m)
  mesh.frustumCulled = false
  return mesh
}
export const dotFrag = `
 varying vec3 vColor;
 void main(){vec2 p=gl_PointCoord*2.-1.;float a=max(0.,1.-dot(p,p));gl_FragColor=vec4(vColor*a*a,1.);}
`
export const params = `
 uniform float time,px,pulse;
 uniform vec3 hit;
 varying vec3 vColor;
`
// Hierarchical whorls. Store distance down the branch, needle age and local brightness.
export function canopy() {
  const rnd = seed(2512),
    position = [],
    info = [],
    lights = [],
    veins = [],
    flow = [],
    frost = seed(701)
  const rand = () => rnd() - 0.5
  for (let row = 0; row < 12; row += 0.5) {
    const h = row / 12,
      branches = Math.floor(22 - 10 * h),
      span = 3.91 * Math.pow(1 - h, 0.88)
    for (let b = 0; b < branches; b++) {
      const theta = ((b + rand() * 0.4) * TAU) / branches + row * 2.4,
        c = Math.cos(theta),
        s = Math.sin(theta)
      const fill = row % 1 !== 0
      const radius = span * (fill ? 0.8 : 1) * (0.85 + rnd() * 0.21),
        y0 = 1.01 + 6.05 * h + rand() * 0.24
      const drop = (0.82 + rand() * 0.22) * Math.pow(1 - h, 0.55),
        bend = rand() * 0.23,
        energy = (fill ? 0.36 : 1) * (0.48 + 0.8 * rnd())
      // Continuous core and a comb of side veins, aligned to the same curve as the dust.
      if (!fill) {
        const offset = frost() * 6.28
        function curve(u, w, q, level) {
          const r = u * radius,
            dev = w + bend * u * u
          const y = y0 - drop * (1.13 * u - 0.53 * u ** 6) + q
          veins.push(r * c - dev * s, y, r * s + dev * c)
          flow.push(u, level, offset, energy)
        }
        for (let i = 0; i < 65; i++) {
          const u = 0.29 + (0.74 * i) / 65
          curve(u, 0, 0, 1)
          curve(u + 0.74 / 65, 0, 0, 1)
          for (let side of [-1, 1]) {
            const l = (0.04 + 0.115 * (1 - u)) * (0.45 + 0.55 * frost())
            const dy = (frost() - 0.65) * 0.24 * (1.1 - h) + 0.008
            curve(u, 0, 0, 0.7)
            curve(u + l, l * side * radius * 0.8, dy, 0.12)
          }
        }
      }
      const n = Math.floor(46 - 30 * h)
      for (let j = 0; j < n; j++) {
        const f = 0.12 + (0.88 * j) / n,
          side = j % 2 ? 1 : -1
        const width = radius * (0.043 + 0.185 * Math.pow(1 - f, 0.76)) * (0.65 + 0.6 * rnd())
        const slant = rand() * 0.45,
          length = width * (0.9 + 0.55 * rnd())
        const count = Math.floor(10 + 21 * (1 - h))
        for (let k = 0; k < count; k++) {
          const t = k / count,
            thick = (1 - t * 0.72) * (0.022 + 0.068 * (1 - h))
          const r = radius * f + length * t + (rand() + rand()) * thick
          const w = side * width * t * (1 - 0.45 * t) + bend * f * f + rand() * thick
          const u = r / radius
          const y =
            y0 -
            drop * (1.13 * u - 0.53 * u ** 6) +
            width * t * (slant - 0.08) +
            (0.03 + t * t * 0.055) * t +
            rand() * thick * 1.45
          const x = c * r - w * s,
            z = s * r + c * w
          position.push(x, y, z)
          info.push(u, t, rnd(), energy)
          if (rnd() < 0.0065 && u > 0.45 && !fill) lights.push(x, y, z)
        }
      }
    }
  }
  return { position, info, lights, veins, flow }
}
export function electrons(data, U) {
  const group = new T.Group()
  const trace = new T.BufferGeometry()
  trace.setAttribute('position', new T.Float32BufferAttribute(data.veins, 3))
  trace.setAttribute('aFlow', new T.Float32BufferAttribute(data.flow, 4))
  const material = new T.ShaderMaterial({
    uniforms: U,
    blending: T.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    vertexShader:
      params +
      `
    attribute vec4 aFlow;
    void main(){
      vec4 mv=modelViewMatrix*vec4(position,1.);
      float u=aFlow.x;
      float front=smoothstep(-1.2,.75,mv.z+23.);
      float charge=pow(max(0.,cos(u*13.-time*3.+aFlow.z)),16.);
      float depth=(.12+front)*smoothstep(.24,1.03,u);
      vec3 color=vec3(.68,.76,.87)+vec3(.98)*charge;
      vColor=color*aFlow.y*aFlow.w*depth*(.26+charge*1.14)*min(2.,px/2100.);
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader: `
    varying vec3 vColor;
    void main(){gl_FragColor=vec4(vColor,1.);}`,
  })
  group.add(new T.LineSegments(trace, material))
  group.add(
    pointCloud(
      { position: data.position, info: data.info },
      U,
      params +
        `
 attribute vec4 info; uniform float hold;
 void main(){
  float t=info.y,b=info.z,f=info.x;
  vec3 p=position;
  float d=distance(hit,p);
  float zeta=hold*exp(-d*.43);
  p+=zeta*(hit-p)+vec3(cos(b*17.+time*4.),sin(b*17.+time*4.),sin(b*17.))*zeta*.74;
  float w=pulse*exp(-2.*d)+pulse*2.*exp(-3.*abs(d-7.*(1.-pulse)));
  p+=vec3(sin(b*613.),cos(b*430.),sin(b*289.))*w*.37;
  p+=normalize(p-hit+.0001)*w*.7;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  float light=pow(max(0.,1.+(mv.z+23.)*.27),2.);
  float ray=pow(max(0.,cos(f*9.-time*2.6+position.y*.88)),12.);
  vColor=mix(vec3(.064,.069,.083),vec3(.99,1.03,1.13),smoothstep(.71,1.04,f));
  vColor*=info.w*(.018+.78*t*t)*(.22+1.2*b*b)*(.06+.94*light)*(.8+.7*ray);
  vColor+=vec3(.42,.48,.5)*pow(b,33.)*f*f+vec3(1.,.006,.002)*(w+2.*zeta);
  gl_PointSize=max(1.26,px*(.008+.021*b*b+.005*t)/-mv.z);
  gl_Position=projectionMatrix*mv;
 }`,
      dotFrag,
    ),
  )
  return { group, update() {} }
}
