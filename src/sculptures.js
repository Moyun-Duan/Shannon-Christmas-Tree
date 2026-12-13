import * as T from 'three'

const TAU = 2 * Math.PI
const { sin, cos, pow, min, max } = Math

// Both sculptures work in scene-linear light. Shading stays in view space so
// that a moving camera sees strips of the studio reflected at the right angle.
const studio = `
uniform float t, pulse, hold;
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
uniform float t,pulse,hold;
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
  float angle = (.065+.19*pulse+.42*hold)*sin(phase);
  float slope = (.065+.19*pulse+.42*hold)*1.55*cos(phase);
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
  vec3 gold = vec3(1.,.045,.009);
  vec3 color;
  #ifdef PEARLS
    color = lights*gold*1.32 + vec3(.21,.082,.019)*f;
    color += vec3(1.,.76,.39)*pulse;
  #elif defined(THREADS)
    float hot = pow(.5+.5*cos(51.*st.x-2.4*t), 24.);
    color = lights*gold + vec3(1.,.006,.002)*(.32+hot*3.6+pulse);
  #else
    float facing = 1.-abs(dot(v,n));
    float film = facing*7.8 + st.x*41. - .63*t + 3.*sin(5.*y+vP.y);
    vec3 irid = .5+.5*cos(film+vec3(.0,2.1,4.25));
    vec3 alloy = mix(vec3(.75,.8,.85),irid,.07);
    float ao = .02 + .98*smoothstep(.23,.92,y);
    float band = smoothstep(.866,.876,y);
    float fillet = line(y-.979,.009)+line(y-.879,.004)+line(y-.815,.0025);
    float score = line(y-.947,.004)+line(y-.833,.002)+line(y-.791,.004);
    float brush = .97+.06*hash(vec2(floor(2000.*y),floor(st.x*350.)));
    vec3 rose = vec3(.78,.036,.015);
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

  #if !defined(PEARLS) && !defined(THREADS)
    vec2 grid=abs(fract(st*vec2(465.,20.))-.5);
    vec2 dt=fwidth(st*vec2(465.,20.));
    float web=1.-min(smoothstep(.0,dt.x,grid.x),smoothstep(.0,dt.y,grid.y));
    float freq=sin(17.*vP.y+t*4.);
    color=mix(color,.035*color+web*mix(vec3(.93,1.,1.),vec3(2.,.009,.002),.5+.5*freq),hold);
  #endif
  gl_FragColor = vec4(color,1.);

}
`

export function makeMetal(U) {
  const group = new T.Group()
  const uniforms = { hold: U.hold, t: { value: 0 }, pulse: { value: 0 } }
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
