import * as T from 'three'

const TAU = 2 * Math.PI,
  V = T.Vector3
const up = new V(0, 1, 0)
const radial = (a) => new V(Math.cos(a), 0, Math.sin(a))

// RG encodes reflected intensity and snow coverage, B is a local glint mask.
// Each tile represents a spray on a single tertiary branch, never a whole bough.
function needleAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1536
  const c = canvas.getContext('2d')
  const random = sequence(1729)
  const rgb = (v, snow, glitter = 0) =>
    'rgb(' + ((v * 255) | 0) + ',' + ((snow * 255) | 0) + ',' + ((glitter * 255) | 0) + ')'
  c.lineCap = 'round'
  function stroke(x, y, endX, endY, width, color) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x * 0.51 + endX * 0.49, y * 0.59 + endY * 0.41, endX, endY)
    c.stroke()
  }
  for (let i = 0; i < 16; i++) {
    c.save()
    c.translate((i % 4) * 256, (3 - Math.floor(i / 4)) * 384)
    const bend = (random() - 0.5) * 23
    const curve = (t) => 128 + Math.sin(t * 2.9) * bend
    for (let j = 0; j < 18; j++) {
      stroke(curve(j / 18), 379 - j * 17, curve((j + 1) / 18), 362 - j * 17, 11 - j * 0.45, rgb(0.14, 0.02))
    }
    for (let layer = 0; layer < 3; layer++) {
      for (let n = 0; n < 100; n++) {
        const side = n % 2 ? -1 : 1,
          t = (n + random()) / 100
        const x = curve(t) + (random() - 0.5) * 13,
          y = 360 - t * 282 + random() * 11
        const length = (59 + random() * 46) * (1 - layer * 0.18)
        const angle = (0.47 + random() * 0.71) * (1 - t ** 3 * 0.91)
        const nx = x + side * length * Math.sin(angle),
          ny = Math.max(9, y - length * Math.cos(angle))
        const luma = 0.13 + layer * 0.13 + 0.39 * random()
        stroke(x, y, nx, ny, 2.9 + random() * 2.9, rgb(luma, 0))
        stroke(
          x * 0.48 + nx * 0.52,
          y * 0.52 + ny * 0.48,
          nx,
          ny,
          1.9,
          rgb(luma + 0.15, random() ** 7 * 0.54, random() ** 4),
        )
      }
    }
    // Accumulation follows the central vein and spreads unevenly onto the quills.
    const load = Math.floor(i / 4)
    for (let j = 0; j < load * 3; j++) {
      const t = 0.07 + 0.9 * random(),
        y = 339 - t * 276
      const x = curve(t) + (random() - 0.5) * 69 * (1 - t ** 2)
      const spread = (5 + load * 6) * (0.56 + 0.69 * random())
      for (let k = 0; k < 47; k++) {
        const a = random() * TAU,
          f = Math.sqrt(random())
        const px = x + spread * f * Math.cos(a),
          py = y + spread * f * Math.sin(a)
        const r = (0.9 + random() ** 2 * spread * 0.74) * (1 - f * 0.34)
        c.fillStyle = rgb(
          0.44 + 0.36 * random() - ((py - y) / spread) * 0.17,
          0.81 + 0.19 * random(),
          random() ** 6,
        )
        c.beginPath()
        c.arc(px, py, r, 0, TAU)
        c.fill()
      }
    }
    c.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.anisotropy = 4
  return texture
}

function sequence(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const wind = /* glsl */ `
  uniform float uTime, uPulse, uAge,arrival;
  float lampPower(vec3 p){return .018+.982*smoothstep(0.,.13,arrival-clamp(p.y/8.5,0.,.86));}
  vec3 bend(vec3 p){
    float a = dot(p,vec3(.58,1.4,.32));
    float r = length(p.xz);
    float gust = .017*sin(a+uTime*1.06)+.011*sin(a*1.97-uTime*.83);
    float wave = sin(uAge*9.-a)*.048*uPulse;
    return p + vec3(gust*.6, gust*.71+wave, gust*.44)*min(1.,r*.72);
  }
  float echo(vec3 p){
    float d = p.y - (uAge*5.-.4);
    return exp(-d*d*1.22);
  }
`

const leavesVS =
  wind +
  /* glsl */ `
  attribute vec4 detail;
  attribute vec3 lamp;
  varying vec2 vUV;
  varying vec3 vData;
  varying vec3 vDelta;
  void main(){
    vec3 p = (instanceMatrix*vec4(position,1.)).xyz;
    vec3 w = bend(p);
    vec3 n = normalize(mat3(modelMatrix)*instanceMatrix[2].xyz);
    vec3 k = normalize(vec3(-.55,.85,.37));
    float key = abs(dot(k,n));
    float back = abs(dot(normalize(vec3(.55,.52,-.82)),n));
    float ao = detail.y * (.41+.49*key+.26*back);
    vUV = (uv + vec2(mod(detail.x,4.),floor(detail.x*.25))) * .25;
    vData = vec3(ao,detail.z,(detail.w+.85*echo(p))*lampPower(p));
    vDelta = p-lamp;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(w,1.);
  }
`

const leavesFS = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform float uTime;
  varying vec2 vUV;
  varying vec3 vData;
  varying vec3 vDelta;
  void main(){
    vec4 t = texture2D(uAtlas,vUV);
    if(t.a < .39) discard;
    float sparkle = t.b*pow(.5+.5*sin(vData.y*35.+uTime*2.3+t.r*20.),9.);
    vec3 needles = mix(vec3(.004,.043,.033),vec3(.028,.164,.092),vData.y);
    vec3 powder = vec3(.62,.79,1.)*(.51+.69*t.r);
    vec3 albedo = mix(needles*(.24+1.75*t.r*t.r),powder,t.g);
    vec3 daylight = albedo*vData.x + sparkle*vec3(.15,.22,.29)*vData.x;
    float ds = dot(vDelta,vDelta);
    float candle = vData.z / (1.+ds*135.);
    vec3 bounce = vec3(1.,.37,.071)*candle*(.45+t.r*t.r+.74*t.g);
    gl_FragColor = vec4(daylight+bounce,1.);
  }
`

// The lacquer, brass and frosted metal share a procedural environment. Keeping
// the reflected direction in world space gives moving highlights during orbit.
const solidVS =
  wind +
  /* glsl */ `
  attribute vec3 finish;
  varying vec3 vNormalW, vEye, vFinish, vObject;
  varying vec2 vUV;
  varying float vEcho;
  void main(){
    vec3 p=(instanceMatrix*vec4(position,1.)).xyz;
    vec3 w=bend(p);
    mat3 m=mat3(instanceMatrix);
    vec3 n=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
    vNormalW=normalize(mat3(modelMatrix)*m*n);
    vEye=cameraPosition-(modelMatrix*vec4(w,1.)).xyz;
    vUV=uv;
    vFinish=finish;
    vObject=p;
    vEcho=echo(p);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);
  }
`
const solidFS = /* glsl */ `
  varying vec3 vNormalW, vEye, vFinish, vObject;
  varying vec2 vUV;
  varying float vEcho;
  uniform float uTime,arrival;
  const vec3 gold = vec3(1.,.55,.127);
  float lineAA(float x, float r){
    float w=max(fwidth(x)*.52,.001);
    return 1.-smoothstep(max(0.,r-w),r+w,abs(x));
  }
  void main(){
    vec3 n=normalize(vNormalW), v=normalize(vEye), r=reflect(-v,n);
    float face=max(0.,dot(v,n));
    float key=max(0.,dot(n,normalize(vec3(-.45,.77,.52))));
    float h=clamp(.5+r.y*.5,0.,1.);
    float kind=vFinish.x, seed=vFinish.y;
    if(kind<.5){
      float bark=.8+.2*sin(vUV.x*123.+sin(vUV.y*7.));
      gl_FragColor=vec4(vec3(.068,.031,.015)*(.3+key)*bark,1.);
      return;
    }
    if(kind>3.5){
      float flicker = 1.1+.37*sin(seed*62.+uTime*2.14)+.24*sin(seed*16.-uTime*3.2);
      gl_FragColor=vec4((gold+vec3(.21,.25,.26)*face)*((3.1*flicker+vEcho*5.)*(.006+.994*smoothstep(0.,.13,arrival-clamp(vObject.y/8.5,0.,.86)))),1.);
      return;
    }
    // Dark evergreen horizon, bright strips of sky, and nearby fairy lights.
    float angle=atan(r.z,r.x);
    float horizon=.12*sin(11.*angle+seed*9.)+.075*sin(29.*angle)+.03*cos(47.*angle);
    float sky=smoothstep(horizon-.04,horizon+.16,r.y);
    vec3 env=mix(vec3(.041,.055,.044),vec3(.23,.34,.52)*(.58+h),sky);
    env+=vec3(.79,.92,1.)*exp(-abs(r.y+.5)*13.)*.33;
    float keyDot=max(0.,dot(r,normalize(vec3(-.7,.84,.45))));
    float rimDot=max(0.,dot(r,normalize(vec3(.7,.54,-.64))));
    float spot=2.*pow(keyDot,48.)+5.*pow(keyDot,331.)+2.1*pow(rimDot,71.);
    float beads=max(0.,cos(13.*angle+seed*26.))*exp(-abs(r.y-horizon*.49-.23)*12.);
    env+=gold*(.51*beads+3.2*pow(beads,4.));
    vec3 base = kind<1.5 ? vec3(.46,.0008,.003) : gold;
    float enamel = kind<1.5 ? 1. : .12;
    if(kind<2.5 && vFinish.z>.29){
      // Twin fine borders and a chased, repeating scallop around the equator.
      float d=vUV.y-.5;
      float wave=abs(cos(37.6991*vUV.x))*.063;
      float ink=max(lineAA(abs(d)-.094,.008),lineAA(abs(d)-wave,.006));
      float medallion=length(vec2(fract(vUV.x*12.+.5)-.5,d*6.));
      ink=max(ink,1.-smoothstep(.04,.12,medallion));
      base=mix(base,gold,ink);
      enamel*=1.-ink;
    }
    float fres=pow(1.-face,3.);
    vec3 light=base*(.083+.61*key+.09*h+vEcho*.56);
    light+=env*mix(base*1.04,vec3(.21,.053,.047),enamel)+fres*vec3(.23,.21,.23);
    light+=mix(gold,vec3(1.,.94,.92),enamel)*spot;
    gl_FragColor=vec4(light,1.);
  }
`

const pointsVS =
  wind +
  /* glsl */ `
  varying float vGlow;
  attribute vec3 params;
  uniform float uHeight;
  void main(){
    vec3 p=bend(position);
    float size;
    #ifdef POWDER
      float age=uAge-position.y*.15-params.x*.21;
      float f=max(0.,age);
      vec2 outward=normalize(position.xz+vec2(.001));
      p.xz+=outward*sqrt(f)*(.25+params.y*.56)+.085*sin(vec2(6.,4.)*f+params.z*26.);
      p.y+=.17*sin(3.4*f)-f*(.42+params.x*.97);
      vGlow=step(0.,age)*(1.-smoothstep(.41,2.1,age))*smoothstep(-.05,.32,p.y);
      size=.013+params.z*.044;
    #else
      float flicker=sin(params.x*32.+uTime*1.82);
      size=.24+.19*params.y+.08*flicker;
      vGlow=(.78+.34*flicker+echo(position)*1.8)*lampPower(position);
    #endif
    vec4 mv=modelViewMatrix*vec4(p,1.);
    mv.z+=.043;
    gl_PointSize=clamp(size*uHeight*.5*projectionMatrix[1].y/(-mv.z),1.,148.);
    gl_Position=projectionMatrix*mv;
  }
`

const pointsFS = /* glsl */ `
  varying float vGlow;
  void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float r=dot(q,q);
    if(r>1.) discard;
    #ifdef POWDER
      gl_FragColor=vec4(vec3(.61,.79,1.),vGlow*exp(-3.5*r));
    #else
      float halo=exp(-r*4.)*.19+exp(-r*29.)*.78;
      float ray=exp(-abs(q.x*q.y)*73.-3.8*r)*.16;
      gl_FragColor=vec4(1.,.45,.096,vGlow*(halo+ray));
    #endif
  }
`

function specks(group, uniforms, points, powder) {
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points.xyz, 3))
  geometry.setAttribute('params', new T.Float32BufferAttribute(points.data, 3))
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: pointsVS,
    fragmentShader: pointsFS,
    defines: powder ? { POWDER: 1 } : {},
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const viewport = new T.Vector4()
  const obj = new T.Points(geometry, material)
  obj.onBeforeRender = (renderer) => {
    uniforms.uHeight.value = renderer.getCurrentViewport(viewport).w
  }
  obj.frustumCulled = false
  group.add(obj)
  return obj
}

function batch(group, geometry, material, source, attributes) {
  const count = source.length / 16
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.instanceMatrix.array.set(source)
  for (const [name, data] of Object.entries(attributes)) {
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(data), data.length / count))
  }
  mesh.frustumCulled = false
  group.add(mesh)
}

// CPU-side spatial bins avoid a per-fragment loop over hundreds of lights.
function lightingGrid() {
  const cells = new Map()
  const key = (x, y, z) => x + 64 * y + 4096 * z
  const add = (p) => {
    const idx = key(Math.floor(p.x * 2), Math.floor(p.y * 2), Math.floor(p.z * 2))
    if (!cells.has(idx)) cells.set(idx, [])
    cells.get(idx).push(p)
  }
  const far = new V(99, 99, 99)
  function closest(p) {
    const idx = key(Math.floor(p.x * 2), Math.floor(p.y * 2), Math.floor(p.z * 2))
    let match = far,
      min = 0.25
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (let c = -1; c <= 1; c++) {
          const entries = cells.get(idx + key(a, b, c))
          if (!entries) continue
          for (const lamp of entries) {
            const d = lamp.distanceToSquared(p)
            if (d < min) {
              min = d
              match = lamp
            }
          }
        }
    return match
  }
  return { add, closest }
}

export function makeFir(U) {
  const group = new T.Group()
  const random = sequence(25122026)
  const vary = (min, max) => min + (max - min) * random()
  const uniforms = {
    arrival: U.arrival,
    uAtlas: { value: needleAtlas() },
    uAge: { value: 100 },
    uTime: { value: 0 },
    uPulse: { value: 0 },
    uHeight: { value: 1 },
  }
  const solid = new T.ShaderMaterial({ uniforms, vertexShader: solidVS, fragmentShader: solidFS })
  const foliage = new T.ShaderMaterial({
    uniforms,
    vertexShader: leavesVS,
    fragmentShader: leavesFS,
    side: T.DoubleSide,
  })
  const grid = lightingGrid()
  const glow = { xyz: [], data: [] },
    powder = { xyz: [], data: [] }
  const leaves = [],
    detail = [],
    lights = []
  const matrix = new T.Matrix4(),
    q = new T.Quaternion()
  const point = new V(),
    dir = new V(),
    scale = new V(),
    across = new V(),
    normal = new V()
  const part = () => ({ transforms: [], finish: [] })
  const wood = part(),
    wires = part(),
    caps = part(),
    eyes = part()
  const globes = part(),
    bulbs = part()
  function segment(set, from, to, radius, finish) {
    dir.subVectors(to, from)
    const length = dir.length()
    point.lerpVectors(from, to, 0.5)
    q.setFromUnitVectors(up, dir.normalize())
    matrix.compose(point, q, scale.set(radius, length, radius))
    matrix.toArray(set.transforms, set.transforms.length)
    set.finish.push(finish, random(), 0)
  }
  function ornament(set, p, radius, finish) {
    q.setFromAxisAngle(up, random() * TAU)
    matrix.compose(p, q, scale.setScalar(radius))
    matrix.toArray(set.transforms, set.transforms.length)
    set.finish.push(finish, random(), random())
  }
  function lamp(p) {
    ornament(bulbs, p, vary(0.016, 0.031), 4)
    grid.add(p)
    glow.xyz.push(p.x, p.y, p.z)
    glow.data.push(random(), random(), random())
  }
  function bauble(hook, radius, kind) {
    const neck = hook.clone().addScaledVector(up, -vary(0.061, 0.154))
    const rim = neck.clone().addScaledVector(up, -0.32 * radius)
    segment(wires, hook, neck, 0.0046, 3)
    ornament(eyes, neck, 0.136 * radius, 3)
    segment(caps, neck, rim, 0.224 * radius, 3)
    ornament(globes, rim.addScaledVector(up, -0.96 * radius), radius, kind)
  }
  function spray(origin, tip, breadth, exposure, roll, load) {
    dir.subVectors(tip, origin)
    across.crossVectors(dir, up).normalize()
    normal.crossVectors(across, dir).normalize()
    across.multiplyScalar(Math.cos(roll)).addScaledVector(normal, Math.sin(roll)).normalize()
    normal.crossVectors(across, dir).normalize()
    matrix.makeBasis(across.multiplyScalar(breadth), dir, normal).setPosition(origin)
    matrix.toArray(leaves, leaves.length)
    detail.push(4 * load + Math.floor(random() * 4), exposure, vary(0.04, 0.96), vary(0.37, 0.81))
    if (load >= 2 && exposure > 0.5 && random() < 0.59) {
      powder.xyz.push(tip.x, tip.y, tip.z)
      powder.data.push(random(), random(), random())
    }
  }
  segment(wood, new V(0, 0.04, 0), new V(0, 3.25, 0), 0.157, 0)
  segment(wood, new V(0, 3.24, 0), new V(0, 5.75, 0), 0.083, 0)
  segment(wood, new V(0, 5.74, 0), new V(0, 7.01, 0), 0.044, 0)
  // A whorl is a ring of primary branches. The staggered phyllotaxis and
  // changes of length, pitch and sag prevent identical stacked silhouettes.
  for (let level = 0; level < 15; level++) {
    const fraction = level / 14
    const y = 0.71 + fraction * 5.69
    const radius = 3.49 * (1 - fraction) ** 1.07 + 0.245
    const count = Math.round(8 + (1 - fraction) * 10)
    const tips = []
    for (let j = 0; j < count; j++) {
      const angle = level * 2.39996 + ((j + vary(-0.18, 0.18)) * TAU) / count
      const outward = radial(angle),
        sideways = radial(angle + Math.PI * 0.5)
      const len = radius * vary(0.78, 1.018)
      const y0 = y + vary(-0.126, 0.126) + len * 0.129
      const droop = len * vary(0.125, 0.183)
      const bend = vary(-0.078, 0.078) * len
      function bough(t) {
        const p = new V(0, y0 - droop * Math.sin(1.89 * t) + (0.09 + 0.14 * fraction) * t ** 5, 0)
        return p.addScaledVector(outward, len * t).addScaledVector(sideways, bend * t * t)
      }
      let previous = bough(0)
      const base = vary(0.74, 1)
      const levelSnow = vary(-0.46, 0.82)
      const steps = Math.ceil(3.5 + len * 1.94)
      for (let k = 1; k <= steps; k++) {
        const t = k / steps
        const p = bough(t)
        segment(wood, previous, p, (0.009 + 0.009 * len) * (1.11 - t * 0.83), 0)
        const outer = base * (0.19 + 0.81 * t * t)
        const d = 0.13 + Math.min(0.32, len * 0.23)
        spray(previous, p.clone().addScaledVector(up, d * 0.54), d * 0.74, outer, 0.81, 1)
        if (t > 0.52 && random() < 0.18) lamp(p.clone().addScaledVector(up, d * 0.43))
        for (let side of [-1, 1]) {
          const origin = bough(t - (random() * 0.44) / steps)
          const a = angle + side * vary(0.72, 1.23)
          const axis = radial(a)
          const spread = vary(0.71, 1.12) * (0.08 + len * 0.24) * (1 - 0.76 * t ** 3)
          const end = origin.clone().addScaledVector(axis, spread)
          end.y += vary(-0.27, 0.31) * spread + 0.049
          segment(wood, origin, end, 0.006 + spread * 0.013, 0)
          const exposure = outer + 0.079
          const frost = Math.floor(T.MathUtils.clamp(levelSnow + t * 1.36 + vary(-0.75, 1.65), 0, 3))
          const sprays = Math.ceil(1 + spread * 3.34)
          const leafSize = Math.min(0.45, 0.145 + 0.17 * len)
          for (let m = 0; m < sprays; m++) {
            const progress = (m + 0.32) / sprays
            const start = origin.clone().lerp(end, progress)
            start.y -= Math.sin(progress * Math.PI) * spread * 0.073
            for (let sign of [-1, 1]) {
              const s = leafSize * vary(0.61, 1)
              const direction = radial(a + sign * vary(0.43, 0.97))
              const bud = start.clone().addScaledVector(direction, s)
              bud.y += s * vary(-0.48, 0.63) + 0.03
              spray(
                start,
                bud,
                s * vary(0.52, 0.81),
                exposure * vary(0.64, 1.09),
                sign * vary(-0.33, 1.1),
                random() < 0.52 ? frost : 0,
              )
            }
          }
          const terminal = end.clone().addScaledVector(axis, leafSize * 0.54)
          terminal.y += leafSize * vary(0.14, 0.57)
          spray(origin.clone().lerp(end, 0.58), terminal, leafSize * 0.63, exposure, vary(-0.51, 0.51), frost)
          spray(origin.clone().lerp(end, 0.33), terminal, leafSize * 0.51, exposure * 0.71, 1.51, 0)
        }
        previous = p
      }
      const anchor = bough(1.035)
      tips.push(anchor)
      if (j % 2 === level % 2 && level < 14) {
        const size = vary(0.086, 0.16) * Math.min(1, 0.42 + len * 0.46)
        bauble(anchor, size, random() > 0.42 ? 1 : 2)
      }
      const tip = anchor.clone().addScaledVector(up, vary(0.15, 0.29))
      tip.addScaledVector(outward, 0.095)
      spray(bough(0.89), tip, 0.22, 1, 0.28, 2)
      spray(bough(0.84), tip, 0.18, 0.91, 1.36, 1)
      lamp(tip.clone().addScaledVector(up, -0.07))
    }
    // Curved strings are physically attached to branch tips.
    if (level % 2 === 1)
      for (let j = 0; j < count; j++) {
        const from = tips[j],
          to = tips[(j + 1) % count]
        const sag = Math.min(0.31, from.distanceTo(to) * 0.23)
        let previous = from
        const n = Math.max(6, Math.ceil(from.distanceTo(to) / 0.074))
        for (let k = 1; k <= n; k++) {
          const t = k / n
          const p = from.clone().lerp(to, t)
          p.y -= sag * 4 * t * (1 - t)
          segment(wires, previous, p, 0.0054, 3)
          if (k % 4 === 2) lamp(p)
          else ornament(bulbs, p, 0.012, 3)
          previous = p
        }
      }
  }
  for (let k = 0; k < 22; k++) {
    const bottom = new V(0, 6.38 + k * 0.018, 0)
    const tip = radial(k * 2.4).multiplyScalar(0.18 - k * 0.006)
    tip.y = 6.72 + 0.015 * k
    spray(bottom, tip, 0.13, 0.84, 0, k % 4)
  }
  for (let i = 0; i < leaves.length; i += 16) {
    point.set(
      leaves[i + 12] + leaves[i + 4] * 0.64,
      leaves[i + 13] + leaves[i + 5] * 0.64,
      leaves[i + 14] + leaves[i + 6] * 0.64,
    )
    const nearest = grid.closest(point)
    lights.push(nearest.x, nearest.y, nearest.z)
  }
  batch(group, new T.PlaneGeometry().translate(0, 0.5, 0), foliage, leaves, { detail, lamp: lights })
  for (const [set, geometry] of [
    [wood, new T.CylinderGeometry(0.52, 1, 1, 6, 1, true)],
    [wires, new T.CylinderGeometry(1, 1, 1, 5, 1, true)],
    [globes, new T.SphereGeometry(1, 28, 18)],
    [eyes, new T.TorusGeometry(1, 0.19, 6, 15)],
    [caps, new T.CylinderGeometry(0.83, 1, 1, 17, 1)],
    [bulbs, new T.SphereGeometry(1, 14, 9)],
  ])
    batch(group, geometry, solid, set.transforms, { finish: set.finish })
  specks(group, uniforms, glow, false)
  const snow = specks(group, uniforms, powder, true)
  let onset = -100
  return {
    group,
    update(time, pulse) {
      if (pulse > uniforms.uPulse.value + 0.005) onset = time
      uniforms.uTime.value = time
      uniforms.uPulse.value = pulse
      uniforms.uAge.value = time - onset
      snow.visible = time - onset < 3.34
    },
  }
}
