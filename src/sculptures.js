import * as T from 'three'

const TAU = 2 * Math.PI
const { sin, cos, pow, min, max } = Math

// Both sculptures work in scene-linear light. Shading stays in view space so
// that a moving camera sees strips of the studio reflected at the right angle.
const studio = `
uniform float t, pulse;
varying vec3 vN, vEye, vP;
varying vec2 st;
float sq(float x) { return x*x; }
float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float line(float x, float width) {
  float a = max(.0002, .55 * fwidth(x));
  return smoothstep(-a,a,x+width) - smoothstep(-a,a,x-width);
}
vec3 room(vec3 r, float yaw) {
  r.xz = mat2(cos(yaw),sin(yaw),-sin(yaw),cos(yaw))*r.xz;
  float h = r.y + .14*r.x;
  vec3 sky = mix(vec3(.012,.03,.065), vec3(.23,.39,.53), smoothstep(.12,.96,h));
  sky += vec3(.52,.77,1.) * exp(-sq(11.*(h-.72)));
  sky += vec3(1.,.76,.59) * (.45 * exp(-sq(8.*(h+.58))) + 1.4 * exp(-sq(100.*(h+.48))));
  float x = dot(r, vec3(.72,.31,.6));
  sky += vec3(.94,.87,.81) * (1.2*exp(-sq(6.*(x-.46))) + 2.*exp(-sq(60.*(x-.62))));
  sky += vec3(.55,.88,1.) * (1.9*exp(-sq(15.*(x+.58)))+.8*exp(-sq(70.*(x+.73))));
  sky += vec3(1.,.52,.24) * 1.7*exp(-sq(36.*(r.x-.75+r.y*.18)));
  sky += vec3(1.,.83,.52)*5.*pow(max(0.,dot(r,normalize(vec3(.4,.83,.37)))),90.);
  return sky;
}
`

// Ribbons are a single continuous parametric surface. The first turn folds
// inside the hem and the last turn narrows into the socket of the star.
function ribbon(n, m, sample) {
  const geo = new T.BufferGeometry(),
    p = [],
    uv = [],
    idx = []
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      const u = i / n,
        v = j / m,
        k = i * (m + 1) + j
      p.push(...sample(u, v))
      uv.push(u, v)
      if (i < n && j < m) idx.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2)
    }
  geo.setIndex(idx)
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return geo
}

const foilVertex = `
uniform float t,pulse;
varying vec3 vN,vEye,vP;
varying vec2 st;
void main() {
  st = uv;
  vec3 p = position, n = normal;
  #ifdef USE_INSTANCING
    p = (instanceMatrix*vec4(p,1.)).xyz;
    n = mat3(instanceMatrix)*n;
  #endif
  // Smooth torsion wave, including its inverse-transpose for the normal.
  float phase = p.y*1.55-t*1.18;
  float angle = (.067+.18*pulse)*sin(phase);
  float slope = (.067+.18*pulse)*1.55*cos(phase);
  mat2 rot = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  n.y -= slope*dot(vec2(-p.z,p.x),n.xz);
  p.xz = rot*p.xz;
  n.xz = rot*n.xz;
  vP = p;
  vN = normalMatrix*n;
  vec4 eye = modelViewMatrix*vec4(p,1.);
  vEye = -eye.xyz;
  gl_Position = projectionMatrix*eye;
}
`

const foilFragment =
  studio +
  `
void main(){
  vec3 v = normalize(vEye);
  vec3 n = normalize(vN);
  if (dot(n,v)<0.) n = -n;
  float f = 1.-clamp(dot(n,v),0.,1.);
  float y=st.y;
  // Fine fluting modulates the reflected strips, not the surface colour.
  float seam = st.x*1178.097 + y*7.;
  float fluting = sin(seam)*.016 + .007*sin(seam*3.);
  #if !defined(PEARLS) && !defined(THREADS)
    n = normalize(n + vec3(fluting,.039*sin(y*41.+st.x*73.),-.25*fluting));
  #endif
  vec3 r = reflect(-v,n);
  vec3 lights = room(r, .35*sin(.29*t));
  vec3 gold = vec3(1.,.55,.24);
  vec3 color;
  #ifdef PEARLS
    color = lights*gold*1.32 + vec3(.21,.082,.019)*f;
    color += vec3(1.,.76,.39)*pulse;
  #elif defined(THREADS)
    float hot = pow(.5+.5*cos(51.*st.x-2.4*t), 24.);
    color = lights*gold + vec3(1.,.48,.16)*(.32+hot*3.6+pulse);
  #else
    float facing = 1.-abs(dot(v,n));
    float film = facing*7.8 + st.x*41. - .63*t + 3.*sin(5.*y+vP.y);
    vec3 irid = .5+.5*cos(film+vec3(.0,2.1,4.25));
    vec3 alloy = mix(vec3(.57,.76,1.),irid,.32);
    float ao = .02 + .98*smoothstep(.23,.92,y);
    float band = smoothstep(.866,.876,y);
    float fillet = line(y-.979,.009)+line(y-.879,.004)+line(y-.815,.0025);
    float score = line(y-.947,.004)+line(y-.833,.002)+line(y-.791,.004);
    float brush = .97+.06*hash(vec2(floor(2000.*y),floor(st.x*350.)));
    vec3 rose = vec3(1.,.31,.16);
    // Reflection of the dark ceiling louvers and adjacent rim lights.
    float h = r.z + .32*r.x;
    float louvers = smoothstep(.32,.96,sin(h*10.+.3*r.x));
    float small = exp(-sq(62.*(h+.696))) + exp(-sq(74.*(h-.323)));
    lights *= (.068+.68*louvers);
    lights += vec3(1.67,1.88,2.1) * small;
    lights += vec3(1.2,1.3,1.8)*exp(-sq((r.x+.19*r.y-.13)*22.));
    lights += vec3(1.,.57,.31) * exp(-sq(54.*(h+.321)));
    color = lights * mix(alloy,rose,band) * (ao*brush*(1.-.88*score));
    color += vec3(.04,.09,.16) * (pow(f,3.)+.35*irid)*ao;
    float engraving = line(y-.692-.029*cos(seam),.0018)+line(y-.705-.029*cos(seam),.0021);
    color += engraving*gold*.52;
    color += gold * fillet * (.49+1.4*pow(.5+.5*sin(st.x*217.-t*3.),6.));
    color += (1.-smoothstep(.0,.1,abs(y-.91))) * rose * .14;
    float w = exp(-sq((vP.y-7.4*(1.-pulse)) * 4.));
    color += pulse*(w*3.+.2)*ao*vec3(.46,.79,1.);
  #endif
  gl_FragColor = vec4(color,1.);
}
`

export function makeMetal() {
  const group = new T.Group()
  const uniforms = { t: { value: 0 }, pulse: { value: 0 } }
  function material(defines = {}) {
    return new T.ShaderMaterial({
      uniforms,
      defines,
      vertexShader: foilVertex,
      fragmentShader: foilFragment,
      side: T.DoubleSide,
    })
  }
  const sheet = ribbon(1440, 36, (u, v) => {
    const a = TAU * 8.65 * u - 1.3
    const s = max(0, (u - 0.078) / 0.922)
    const close = min(1, u / 0.049),
      taper = min(1, (1 - u) * 8)
    const petal = sin(5.47 * a - 0.3) + 0.38 * sin(2.26 * a) + 0.2 * cos(8.6 * a)
    const fold = sin(4.47 * a + 4 * v)
    const R = 3.74 * pow(1 - s, 0.91) + 0.038
    const r = R * (0.115 + 0.885 * close) * (0.25 + 0.75 * v + 0.063 * v * v * petal + 0.03 * v * fold)
    const y =
      0.42 +
      6.58 * s +
      taper *
        ((1 - v) * (0.98 - 0.16 * v) +
          0.133 * pow(v, 12) +
          close * (0.147 * petal * v * v + 0.09 * sin(1.24 * a) + 0.109 * fold * v))
    const b = a + 0.48 * v
    return [r * cos(b), y, r * sin(b)]
  })
  group.add(new T.Mesh(sheet, material()))
  // A secondary strand, counterwound. Round cross sections preserve a
  // polished highlight even when the main sheet is almost edge-on.
  function orbit(u, lane = 0) {
    const a = -TAU * (3.22 * u + 0.033)
    const width = 0.972 + 0.028 * sin(4.6 * a)
    const r = (0.13 + 4.05 * pow(1 - u, 0.94)) * width * (0.66 + 0.34 * min(1, u / 0.043)) + lane * 0.061
    return new T.Vector3(
      r * cos(a),
      0.54 + 6.4 * u + 0.113 * sin(1.6 * a) + lane * 0.064 * cos(1.31 * a),
      r * sin(a),
    )
  }
  const wire = material({ THREADS: 1 })
  for (let lane = -1; lane <= 1; lane++) {
    const path = new T.CatmullRomCurve3(Array.from({ length: 257 }, (_, i) => orbit(i / 256, lane)))
    group.add(new T.Mesh(new T.TubeGeometry(path, 584, lane === 0 ? 0.021 : 0.007, 8, false), wire))
  }
  const count = 133,
    gems = new T.InstancedMesh(new T.SphereGeometry(1, 16, 10), material({ PEARLS: 1 }), count)
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count,
      p = orbit(u, (i % 3) - 1)
    const r = (i % 8 === 0 ? 0.105 : i % 3 === 0 ? 0.044 : 0.022) * (1 - 0.55 * u)
    gems.setMatrixAt(i, new T.Matrix4().makeScale(r, r, r).setPosition(p))
  }
  group.add(gems)
  return {
    group,
    update(time, pulse = 0) {
      uniforms.t.value = time
      uniforms.pulse.value = pulse
    },
  }
}

const chipVertex = `
attribute vec3 layoutData;
uniform float t,pulse;
varying vec3 vN,vEye,vP;
varying vec2 st;
varying vec3 bus;
void main() {
  bus=layoutData;
  st=uv;
  vec3 p=position;
  // All parts of one board share an address and move as a rigid body.
  float level = bus.z;
  float open = pulse * (.26+.19*cos(level*1.33+6.*pulse));
  float a = .024*sin(level*2.3+t*.36)+.21*open;
  mat2 turn=mat2(cos(a),sin(a),-sin(a),cos(a));
  vec3 n=normal;
  if(bus.x<9.5){
    p.xz += vec2(cos(bus.y),sin(bus.y)) * open * (1.-.093*level);
    p.xz=turn*p.xz;
    n.xz=turn*n.xz;
  }
  vP=p;
  vN=normalMatrix*n;
  vec4 eye=modelViewMatrix*vec4(p,1.);
  vEye=-eye.xyz;
  gl_Position=projectionMatrix*eye;
}
`
const chipFragment =
  studio +
  `
varying vec3 bus;
float rectFrame(vec2 p,float h) {
  return line(max(abs(p.x),abs(p.y))-h,.009);
}
float via(vec2 p,float r) {
  float d=length(p)-r;
  float aa=max(.0001,.58*fwidth(d));
  return 1.-smoothstep(-aa,aa,d);
}
void main() {
  vec3 v=normalize(vEye), n=normalize(vN);
  if(dot(n,v)<0.) n=-n;
  vec3 r=reflect(-v,n);
  float type=bus.x;
  float x=st.x, y=st.y;
  float seed=fract(sin(18.74*bus.y+bus.z*.139)*127.17);
  float packet=exp(-sq((vP.y-8.6*fract(.18*t)) * 3.));
  float sync=exp(-sq((vP.y-7.7*(1.-pulse))*3.));
  float ripple=pow(.5+.5*cos(2.*bus.y-.98*bus.z+t*2.7),14.);
  float signal=packet+sync*pulse*6.+.48*ripple;
  float gate=.5+.5*cos(t*2.+seed*37.);
  vec3 spec=room(r,.15*sin(t*.24));
  vec3 cu=vec3(1.,.44,.099);
  vec3 neon=vec3(.017,1.,.44);
  vec3 gold=cu*(.056+spec*.38);
  vec3 board=vec3(.0009,.009,.012)+vec3(.007,.021,.035)*spec;
  vec3 black=vec3(.001,.002,.003)+vec3(.004,.011,.016)*spec;
  vec3 c;
  if(type<.5) {
    // Eight independently routed differential traces, guard rails and vias.
    float ax=abs(x-.5);
    float ay=abs(y-.5);
    float spread=clamp((ay-.163)*.75,.0,.117);
    float d=ax-spread-.025;
    float id=clamp(floor(d/.055+.5),0.,4.);
    float route=d-.055*id;
    float rail=line(route,.0065);
    float socket=via(vec2(route,ay-.408),.021);
    float drill=via(vec2(route,ay-.408),.009);
    float trace=rail*(1.-smoothstep(.396,.41,ay));
    float bit=exp(-sq((fract(.7*t-seed-id*.11)-y)*12.));
    float lane=abs(ax-.437);
    float bars=line(lane,.004)+line(lane-.024,.0035);
    float eye=via(vec2(ax-.403,ay-.398),.022);
    float pads=line(ax-.337,.026)*line(fract(y*14.)-.5,.31);
    c=mix(board,gold*.73,clamp(trace+socket+bars+eye+pads,0.,1.));
    c*=1.-.94*drill;
    c+=neon * (bit*gate+signal+.007) * (trace*1.27+bars*.24);
    c+=neon * (2.5*pow(gate,9.)+signal)*line(ax-.476,.006)*smoothstep(.04,.2,y);
    c+=neon * (eye+.16*pads)*(.23+gate+signal);
    c*=(.24+.76*smoothstep(.22,.33,max(ax,ay)))*(1.-.92*smoothstep(.64,.96,y));
  } else if(type<1.5) {
    c=black+.043*neon;
    float pad=line(fract(x*16.)-.5,.285)*line(y-.5,.36);
    c=mix(c,gold*.72,pad);
    c+=neon*line(y-.85,.065)*(.21+gate+signal*1.8);
  } else if(type<2.5) {
    c=gold*.81;
  } else if(type<3.5) {
    // Lithographic die: nested scribe lines, four quadrants and bond pads.
    vec2 p=st-.5;
    vec2 a=abs(p);
    float frame=rectFrame(p,.435)+rectFrame(p,.372);
    float pad=line(max(a.x,a.y)-.316,.03)*line(fract(12.*min(a.x,a.y))-.5,.22);
    vec2 cell=floor(st*29.);
    float fleck=hash(cell);
    float die=1.-smoothstep(.204,.21,max(a.x,a.y));
    float cut=line(p.x,.007)+line(p.y,.007);
    c=black + frame*cu*.175 + gold*pad;
    c+=die*max(.0,1.-cut)*(.18+fleck*.54) * (neon*(.12+signal*1.4+gate*.65)+vec3(.02,.03,.08)*spec);
    c+=rectFrame(p,.23)*neon*(.45+gate+signal*2.);
    c+=via(st-vec2(.104,.104),.022)*cu*2.;
  } else if(type<4.5) {
    c=mix(black,gold*1.14,line(fract(x*10.)-.5,.33));
  } else if(type<5.5) {
    c=black*.77;
  } else if(type<6.5) {
    c=gold*.82 + cu*(.23+pow(gate,6.)*.7+signal);
  } else if(type<7.5) {
    c=gold+cu*(signal+.055);
  } else if(type<8.5) {
    c=mix(neon,vec3(1.,.5,.09),step(.82,seed)) * (1.45+signal*4.+4.*gate);
  } else {
    float guard=line(fract(y*6.)-.5,.062);
    c=black*.4+cu*guard*.16;
    c+=neon*(.2+signal)*line(fract(x*20.)-.5,.036);
  }
  gl_FragColor=vec4(c*(.97+.05*hash(floor(st*440.))),1.);
}
`

// Build bevelled boards, chips and wire bonds directly into one indexed
// geometry. This keeps fine physical relief at grazing angles in one draw.
export function makeChip() {
  const group = new T.Group()
  const geo = new T.BufferGeometry(),
    pos = [],
    uv = [],
    data = [],
    idx = []
  const V = T.Vector3
  let address = 0,
    level = 0
  function face(a, b, c, d, type, tex = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const k = pos.length / 3
    for (const p of [a, b, c, d]) {
      pos.push(p.x, p.y, p.z)
      data.push(type, address, level)
    }
    uv.push(...tex)
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  const levels = 9
  for (let i = 0; i < levels; i++) {
    const s = i / levels,
      y = 0.33 + 6.57 * (1 - pow(1 - s, 1.09))
    const R = 3.94 * pow(1 - s, 0.936)
    const count = Math.round(24 - 18 * s)
    const half = Math.PI / count
    const h = i === levels - 1 ? 6.99 - y : 1.05 - 0.31 * s
    const span = min(R - 0.046, 1.026 - 0.502 * s)
    const length = Math.hypot(span, h)
    const u = h / length,
      v = span / length
    level = i
    for (let j = 0; j < count; j++) {
      const a = (j * TAU) / count + i * 1.9
      address = a
      const X = new V(-sin(a), 0, cos(a))
      const Y = new V(-v * cos(a), u, -v * sin(a))
      const Z = new V(u * cos(a), v, u * sin(a))
      const ext = (0.05 * cos(a * 4 + 0.8 * i) + 0.062 * (j % 2)) * (1 - s)
      const org = new V((R + ext) * cos(a), y + 0.035 * cos(a * 4 + i), (R + ext) * sin(a))
      const w = 2 * Math.tan(half) * 0.936
      const width = (dy) => w * (R - dy * v)
      function local(x, dy, z) {
        return org.clone().addScaledVector(X, x).addScaledVector(Y, dy).addScaledVector(Z, z)
      }
      function card(scale, dy, front, back, edge, top, side, bevel) {
        const shape = [
          [0.084, 0],
          [0.916, 0],
          [1, 0.064],
          [1, 0.936],
          [0.916, 1],
          [0.084, 1],
          [0, 0.936],
          [0, 0.064],
        ]
        function slice(z, inset) {
          return shape.map(([x, y]) => {
            const cy = dy + (y - 0.5) * (scale - 2 * inset)
            const cx = (x - 0.5) * ((top === 0 ? width(cy) : scale) - 2 * inset)
            return local(cx, cy, z)
          })
        }
        const f = slice(front, edge),
          q = slice(front - edge, 0),
          b = slice(back, 0)
        for (let k = 0; k < 8; k++) {
          const l = (k + 1) % 8
          face(f[k], f[l], q[l], q[k], bevel)
          face(q[k], q[l], b[l], b[k], side)
        }
        for (let k = 1; k < 7; k += 2) {
          const m = [0, k, k + 1, k + 2]
          face(
            ...m.map((n) => f[n]),
            top,
            m.flatMap((n) => shape[n]),
          )
          face(...m.map((n) => b[n]), 5)
        }
      }
      const S = min(width(length * 0.69) * 0.56, length * 0.382)
      const center = length * 0.47
      card(length, length * 0.5, 0, -0.089, 0.014, 0, 1, 2)
      card(S, center, S * 0.16, 0.005, S * 0.046, 3, 5, 2)
      for (const d of [-1, 1]) {
        // Raised gull-wing pin banks and luminous edge bars.
        const x0 = -S * 0.416,
          x1 = -x0
        const a = center + S * 0.467 * d,
          b = center + S * 0.644 * d
        face(local(x0, a, 0.082 * S), local(x1, a, 0.082 * S), local(x1, b, 0.005), local(x0, b, 0.005), 4)
        const x = d * S * 0.471,
          xb = d * S * 0.609
        face(
          local(x, center + x0, 0.11 * S),
          local(x, center + x1, 0.11 * S),
          local(xb, center + x1, 0.004),
          local(xb, center + x0, 0.004),
          4,
        )
        const led = d * 0.29 * width(0.025)
        const w = width(0.025) * 0.106
        face(
          local(led - w, 0.036, 0.004),
          local(led + w, 0.036, 0.004),
          local(led + w, 0.058, 0.004),
          local(led - w, 0.058, 0.004),
          8,
        )
        // Arched copper wire bonds between controller and substrate.
        const start = d * S * 0.36,
          end = d * 0.32 * width(0.1 * length)
        let prior
        for (let k = 0; k <= 10; k++) {
          const f = k / 10
          const p = local(
            start + (end - start) * f,
            center - S * 0.23 + f * (0.1 * length - center + S * 0.23),
            S * (0.16 * (1 - f) + 0.34 * sin(Math.PI * f)) + 0.009,
          )
          const ring = Array.from({ length: 5 }, (_, l) => {
            const theta = (TAU * l) / 5
            return p
              .clone()
              .addScaledVector(X, 0.008 * cos(theta))
              .addScaledVector(Z, 0.008 * sin(theta))
          })
          if (prior)
            for (let l = 0; l < 5; l++) {
              const n = (l + 1) % 5
              face(prior[l], ring[l], ring[n], prior[n], 7)
            }
          prior = ring
        }
      }
    }
  }
  // Continuous inner backplane and thermal fins behind each slot.
  for (let j = 0; j < 96; j++) {
    const p = (a, r, y) => new V(r * cos(a), y, r * sin(a))
    const a = (j * TAU) / 96,
      b = ((j + 1) * TAU) / 96
    face(p(a, 2.98, 0.32), p(b, 2.98, 0.32), p(b, 0.025, 6.96), p(a, 0.025, 6.96), 10, [
      j / 96,
      0,
      (j + 1) / 96,
      0,
      (j + 1) / 96,
      1,
      j / 96,
      1,
    ])
    face(p(a, 2.98, 0.32), p(b, 2.98, 0.32), p(b, 1.68, 0.17), p(a, 1.68, 0.17), 10)
  }
  geo.setIndex(idx)
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('layoutData', new T.Float32BufferAttribute(data, 3))
  geo.computeVertexNormals()
  const uniforms = { t: { value: 0 }, pulse: { value: 0 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: chipVertex,
    fragmentShader: chipFragment,
    side: T.DoubleSide,
  })
  group.add(new T.Mesh(geo, mat))
  return {
    group,
    update(time, pulse = 0) {
      uniforms.t.value = time
      uniforms.pulse.value = pulse
    },
  }
}
