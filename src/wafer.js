import { packetGLSL } from './link.js'
import * as T from 'three'

const tau = Math.PI * 2
const { sin, cos } = Math

// All sectors and their bevels are one indexed mesh. The same coordinates
// describe a suspended photomask, so the registration survives disassembly.
function cutWafers() {
  const pos = [],
    uv = [],
    address = [],
    indices = [],
    maskIndices = []
  let seed = 0x51a3c87
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const tiers = 11
  for (let j = 0; j < tiers; j++) {
    const h = j / tiers
    const radius = 3.94 * (1 - h) ** 0.92
    const y = 0.235 + 6.55 * h
    const blades = 10 - Math.floor(h * 6.6)
    for (let b = 0; b < blades; b++) {
      const bearing = (tau * b) / blades + 2.39996323 * j
      const half = (Math.PI / blades) * (0.931 + 0.045 * random())
      const serial = random()
      const reach = radius * (0.876 + 0.12 * random())
      const twist = 0.36 + 0.2 * random() + 0.17 * h
      const lift = (0.31 + random() * 0.17) * (1 - 0.51 * h)
      const deck = y + (0.13 + 0.135 * sin(bearing * 3.11 + j * 0.8)) * (1 - h)
      const thickness = 0.075 * (1 - 0.55 * h)
      const height = 0.83 - 0.25 * h
      const depth = 0.148 - 0.072 * h
      // Crown and the edges of the plate fold independently of the main slope.
      function vertex(u, v, inset, dy, face) {
        const s = u * 2 - 1,
          w = v * v
        const a = bearing + s * (half * (0.68 + 0.32 * w) - inset * 0.02) + twist * (v - 0.54)
        const r =
          reach *
          ((depth + (1 - depth) * v) * (1 + 0.07 * w * (s - 0.22 * s * s) - 0.032 * w * Math.sin(3 * u)) -
            inset * 0.003)
        const tip = 0.098 + lift * (0.91 * s + 0.09 * s * s) + 0.072 * cos(5 * u + j)
        const elevation =
          deck + height * (1 - v) ** 1.52 + tip * w + dy * thickness + 0.052 * w * sin(3.8 * v + b)
        const x = r * cos(a),
          z = r * sin(a)
        pos.push(x, elevation, z)
        uv.push(u, v)
        address.push(j, bearing, serial, face)
      }
      function grid(n, m, point, flip = false) {
        const offset = pos.length / 3
        for (let a = 0; a <= n; a++) {
          for (let c = 0; c <= m; c++) {
            point(a / n, c / m)
            if (a < n && c < m) {
              const v = offset + a * (m + 1) + c
              const p = v + 1,
                q = v + m + 1
              if (flip) indices.push(v, p, q, q, p, q + 1)
              else indices.push(v, q, p, q, q + 1, p)
            }
          }
        }
      }
      const n = 28,
        m = 20
      const start = indices.length
      grid(n, m, (u, v) => vertex(u, v, 1, 0, 0))
      for (let f = start; f < indices.length; f++) maskIndices.push(indices[f])
      grid(n, m, (u, v) => vertex(u, v, 1, -1, 1), true)
      // Separate bevel normals prevent the mirror reflection being smeared.
      for (const end of [0, 1]) {
        for (const tip of [0, 1]) {
          const sample = (x, inset, y, face) =>
            tip ? vertex(x, end, inset, y, face) : vertex(end, x, inset, y, face)
          const steps = tip ? n : m
          grid(steps, 1, (x, j) => sample(x, 1 - j, -0.2 * j, 2))
          grid(steps, 1, (x, j) => sample(x, 0, -0.2 - 0.67 * j, 3))
          grid(steps, 1, (x, j) => sample(x, j, -0.87 - 0.13 * j, 4))
        }
      }
    }
  }
  // Optical axis with a laser core, concentric encoder collars and tall
  // tapers. The collars are non-uniformly spaced along the rise of the tree.
  function sleeve(low, high, r0, r1, kind, tier) {
    const N = 72,
      from = pos.length / 3
    for (let i = 0; i <= N; i++) {
      const a = (tau * i) / N
      for (let j = 0; j < 2; j++) {
        const r = j ? r1 : r0
        pos.push(r * cos(a), j ? high : low, r * sin(a))
        uv.push(i / N, j)
        address.push(tier, 0, 0, kind)
      }
      const k = from + i * 2
      if (i < N) indices.push(k, k + 1, k + 2, k + 1, k + 2, k + 3)
    }
  }
  sleeve(0.08, 7.09, 0.026, 0.018, 5, 0)
  for (let j = 0; j < tiers; j++) {
    const y = 0.48 + (6.55 * j) / tiers
    const r = 0.262 - 0.015 * j
    sleeve(y - 0.053, y + 0.036, r, r, 6, j)
    sleeve(y + 0.036, y + 0.058, r, r * 0.87, 6, j)
    sleeve(y + 0.058, y + 0.06, r * 0.87, 0.026, 6, j)
    sleeve(y - 0.053, y - 0.068, r, r * 0.69, 6, j)
    sleeve(y - 0.068, y - 0.071, r * 0.69, 0.026, 6, j)
  }
  // Sparse vertical light pipes fill the piercings of the inner crown.
  sleeve(0.12, 6.96, 0.69, 0.045, 7, 0)
  // The projector's scanning head is a physical band, not a screen-space
  // circle: its back half disappears correctly behind the cut surfaces.
  const band = pos.length / 3
  const segments = 360
  for (let i = 0; i <= segments; i++) {
    const a = (tau * i) / segments
    for (const b of [0, 1]) {
      pos.push(cos(a), 0, sin(a))
      uv.push(i / segments, b)
      address.push(0, 0, 0, 8)
    }
    if (i < segments) {
      const k = band + 2 * i
      maskIndices.push(k, k + 1, k + 2, k + 1, k + 2, k + 3)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(indices)
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('sector', new T.Float32BufferAttribute(address, 4))
  geo.computeVertexNormals()
  const mask = new T.BufferGeometry()
  for (const [name, attr] of Object.entries(geo.attributes)) mask.setAttribute(name, attr)
  mask.setIndex(maskIndices)
  return { geo, mask }
}

const header = /* glsl */ `
uniform float t,pulse,hold,wind;
uniform vec3 hit;
uniform vec2 cursor;
varying vec3 eye,N,P;
varying vec4 sectorID;
varying vec2 localUV,dieUV;
varying float echo,openAmount;
mat2 rot(float r){return mat2(cos(r),sin(r),-sin(r),cos(r));}
float sq(float v){return v*v;}
`

const waferVS =
  header +
  /* glsl */ `
attribute vec4 sector;
void main(){
  localUV=uv;
  sectorID=sector;
  float tier=sector.x, bearing=sector.y, h=tier/11., id=sector.z;
  vec3 p=position, n=normal;
  // Sectors separate in their own radial frames, with a release wave
  // transported from the picked point rather than a uniform scale.
  dieUV=rot(.235*tier)*position.xz*2.0;
  float d=length(position-hit);
  float wave=exp(-3.*abs(7.8*(1.-pulse)-d))*pulse;
  echo=wave;
  float o=smoothstep(0.,1.,hold);
  float fan=o*(.46+.54*id)*(1.-.38*h);
  openAmount=o;
  vec2 axis=vec2(cos(bearing),sin(bearing));
  float tilt=fan*(.21+.184*id);
  p.xz=rot(-bearing)*p.xz;
  n.xz=rot(-bearing)*n.xz;
  float hinge=.525+6.55*h;
  p.y-=hinge;
  p.zy=rot(tilt)*p.zy;
  p.y+=hinge;
  n.zy=rot(tilt)*n.zy;
  p.xz=rot(bearing)*p.xz;
  n.xz=rot(bearing)*n.xz;
  float shiver=sin(t*.97+tier*1.266+id)*.022;
  p.xz+=axis*((fan*.99+wave*.18+shiver)*(1.-.65*h));
  p.y+=shiver+.038*sin(t*.73+tier*1.86)+.15*wave+o*(.32*(id-.32)+.06*h);
  #ifdef MASK
    p.y+=.092+.18*o;
    p.xz+=axis*(.052+.12*o);
  #endif
  float phase=tier*.98+t*.56;
  float spin=.072*cos(phase)+.016*sin(t*.39+bearing)+o*(tier-5.)*.166;
  spin+=wind*cursor.x*.085*sin(phase);
  p.xz=rot(spin)*p.xz;
  n.xz=rot(spin)*n.xz;
  if(sector.w>4.5){p=position;n=normal;}
  #ifdef MASK
  if(sector.w>7.5){
    float az=6.2831853*uv.x;
    float probe=mix(3.43+3.27*sin(t*.75-1.15),clamp(hit.y,.18,6.84),o*.95);
    p.y=probe+.17*sin(az*3.+.7*t)+(uv.y-.5)*.139;
    p.xz=position.xz*(.19+4.04*pow(max(0.,1.-probe/7.),.87)+.68*o);
    n=vec3(0,1,0);
  }
  #endif
  P=p;
  N=normalMatrix*n;
  vec4 view=modelViewMatrix*vec4(p,1.);
  eye=-view.xyz;
  gl_Position=projectionMatrix*view;
}
`

const waferFS =
  header +
  packetGLSL +
  /* glsl */ `
const vec3 red=vec3(1.,.014,.004);
const vec3 nickel=vec3(.74,.84,.96);
float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float line(float x,float w){
  float a=max(.0001,fwidth(x)*.57);
  return smoothstep(-a,a,x+w)-smoothstep(-a,a,x-w);
}
float rail(float x,float w){
  float a=max(.001,fwidth(x)*.52);
  float d=abs(fract(x)-.5);
  return mix(smoothstep(-a,a,d+w)-smoothstep(-a,a,d-w),w*2.,smoothstep(.22,.54,a));
}
vec3 studio(vec3 r) {
  float h=r.y-.14*r.z;
  float bar=r.x+.38*r.y;
  float stage=r.x*.49-r.y*.79-.36*r.z;
  vec3 c=.013*nickel*(.55+.45*r.y);
  c+=nickel*(.7*exp(-sq(5.2*(bar+.35)))+2.8*exp(-sq(28.*(bar+.52))));
  c+=vec3(.8,.86,.92)*(.86*exp(-sq(6.*(h-.69)))+1.88*exp(-sq(57.*(h-.858))));
  c+=vec3(.8,.91,1.)*(.16*exp(-sq(3.*(stage-.13)))+3.1*exp(-sq(35.*(stage-.34))));
  c+=nickel*(1.3*exp(-sq(23.*(bar-.73)))+.34*exp(-sq(6.*(bar-.8))));
  c+=red*(.4*exp(-sq(7.*(r.z+.4)))+2.*exp(-sq(70.*(r.z+.32))));
  c+=nickel*.156*exp(-sq(6.*(h+.3)));
  return c;
}

// Scribe lanes, staggered reticle blocks, buried bus paths and a pad ring.
// Derivative-aware masks collapse to area coverage in the distant view.
vec3 reticle(vec2 q){
  vec2 id=floor(q), p=abs(fract(q)-.5);
  float r=hash(id);
  if(r>.53)p=p.yx;
  float edge=max(p.x,p.y);
  float pitch=length(fwidth(q));
  float closeup=1.-smoothstep(.1,.42,pitch);
  float frame=line(edge-.472,.009)+.43*line(edge-.426,.006);
  float pad=line(edge-.374,.032)*rail(min(p.x,p.y)*21.,.33);
  float core=1.-smoothstep(.124,.14,max(abs(p.x-.146),abs(p.y-.15)*.93));
  float blocks=hash(floor(q*4.));
  float etched=mix(.6,rail((p.x+.36*p.y)*50.,.26),closeup);
  float diagonal=p.y-clamp((p.x-.069)*.83,.0,.162);
  float route=rail(diagonal*20.,.124)*(1.-smoothstep(.31,.4,edge));
  float via=rail(p.x*9.,.109)*line(p.y-.325,.016);
  float dark=.012+.93*r*r*r;
  float chip=dark*(.16+1.*blocks+.44*etched*core)+.21*(pad+via)+.154*route;
  return vec3(chip,frame,route+pad*.32+via);
}
void main(){
  vec3 n=normalize(N),v=normalize(eye);
  if(dot(n,v)<0.)n=-n;
  float tier=sectorID.x, id=sectorID.z, face=sectorID.w;
  float u=localUV.x, b=localUV.y;
  float az=atan(P.z,P.x);
  float arg=P.y-.17*sin(az*3.+.7*t);
  float probe=3.43+3.27*sin(t*.75-1.15);
  probe=mix(probe,clamp(hit.y,.18,6.84),openAmount*.95);
  float expose=exp(-abs(arg-probe)*5.);
  float beam=exp(-abs(arg-probe)*52.);
  float bright=pow(.5+.5*sin(az*2.-t*1.75+tier*.61),8.);
  float edge=min(min(u,1.-u),min(b,1.-b));
  vec3 plate=reticle(dieUV);
  float outRim=line(b-.986,.006);
  float cut=line(edge-.011,.005);
  #ifdef MASK
    if(face>7.5){
      float head=pow(.5+.5*cos(az*2.-2.15*t),10.);
      float laser=line(b-.5,.039);
      float tails=exp(-abs(b-.5)*8.)*.117;
      float indexBar=rail(u*128.,.08)*line(b-.76,.1);
      float activeArc=smoothstep(.05,.25,sin(az*5.+t));
      vec3 col=red*((laser+tails)*(.092+head*2.2)+indexBar*activeArc*.4*openAmount);
      col+=nickel*laser*pow(head,5.)*.8;
      gl_FragColor=vec4(col,1.);
      return;
    }
    float front=abs(dot(n,v));
    float visible=.065+openAmount*.83+.32*expose+echo;
    float grid=rail(u*14.,.019)+rail(b*10.,.018);
    vec3 c=nickel*(cut+outRim)+red*(grid*(.18+.62*openAmount)+plate.y*expose);
    c+=red*(1.+bright)*outRim;
    gl_FragColor=vec4(c*visible*(.42+.58*front),1.);
  #else
    float fres=pow(1.-clamp(dot(v,n),0.,1.),3.);
    vec3 r=reflect(-v,n);
    vec3 spec=studio(r);
    float opacity=.21+.79*smoothstep(.28,.97,b);
    float angle=(1.-abs(dot(v,n)))*10.9+4.5*r.y+3.*id+1.2*plate.x;
    vec3 spectral=.5+.5*cos(angle+vec3(.0,2.12,4.25));
    vec3 coating=mix(nickel,spectral,.45);
    float charge=pow(.5+.5*sin(t*1.76-4.4*az-9.*b+.15*tier),22.);
    float trace=line(b-.943,.005)+.35*line(b-.925,.002);
    float address=floor(u*32.)+tier*32.+id*8.;
    float cursorBar=rail(u*32.,.18)*(.14+bitAt(address));
    float cascade=pow(.5+.5*cos(az+t*1.23+tier*.32),6.);
    vec3 c;
    if(face>6.5){
      float radial=az/6.2831853;
      float strand=rail(radial*16.,.046);
      float sync=rail(radial*8.-.85,.012);
      float seed=hash(vec2(floor(radial*16.),14.45));
      if(strand+sync<.014||fract(P.y*.375+t*.134+seed)<.11)discard;
      float q=fract(P.y*.208+seed-t*.31);
      c=red*(.63*strand+2.5*sync)*(.32+expose+3.*exp(-q*15.));
      c+=nickel*.41*strand*exp(-q*47.);
    } else if(face>5.5){
      c=nickel*(.018+.28*spec+rail(u*82.,.2)*.08);
      c+=red*(.08+.74*line(b-.35,.067))*(1.+bright+expose*3.);
    } else if(face>4.5){
      c=red*(3.+bright+expose+openAmount)+nickel*(.32+expose*.5);
    } else if(face<1.5){
      float polished=face<.5?1.:.42;
      c=coating*(.012+spec*(.038+.64*plate.x+.096*fres)*polished);
      c+=nickel*(.11+.093*bright)*plate.y;
      c+=(cut+outRim)*nickel*(.15+.34*spec);
      c+=red*(charge*.38+expose+echo*2.+openAmount*.47)*plate.z;
      c+=nickel*cursorBar*line(b-.964,.009)*(.83+1.22*cascade);
      c+=trace*red*(.8+bright*2.4);
      c+=red*line(u-.046,.0035)*(.38+charge);
      c*=opacity;
      c+=red*(expose*.18+beam*1.68+echo*.82);
      c+=nickel*beam*beam*1.22;

      // Anisotropic paths break into orthogonal 45-degree fanouts.
      float lid=floor(u*7.);
      float radial=(u-.42)*6.+sign(u-.42)*clamp(.94-b,0.,.068)*5.;
      float route=(rail(radial*1.3,.019)+.42*rail(radial*1.3+.12,.009))*smoothstep(.46,.76,b)*step(b,.955);
      float bank=(.34+.66*sin(9.*lid+tier*.7+t));
      c+=route*(red*(bank*bank+.35*expose)+nickel*.065);
    } else if(face<2.5||face>3.5){
      c=nickel*(.15+spec*.8+fres*.4);
      c+=red*(.05+.75*cascade+echo+expose*2.);
    } else {
      c=nickel*(.01+.09*spec);
      c+=vec3(1.,.94,.89)*cursorBar*(.023+.095*bright);
      c+=red*(.028+.34*bright+.88*expose+echo);
    }
    gl_FragColor=vec4(c,1.);
  #endif
}
`

export function makeWafer(U = {}) {
  const group = new T.Group()
  const uniforms = {
    payload: U.payload,
    bitLength: U.bitLength,
    t: { value: 0 },
    pulse: { value: 0 },
    cursor: U.cursor || { value: new T.Vector2() },
    hold: U.hold || { value: 0 },
    hit: U.hit || { value: new T.Vector3() },
    wind: U.wind || { value: 0 },
  }
  const geometry = cutWafers()
  for (const mask of [false, true]) {
    const material = new T.ShaderMaterial({
      uniforms,
      vertexShader: waferVS,
      fragmentShader: waferFS,
      defines: mask ? { MASK: 1 } : {},
      transparent: mask,
      depthWrite: !mask,
      side: T.DoubleSide,
      blending: mask ? T.AdditiveBlending : T.NormalBlending,
    })
    material.forceSinglePass = true
    const shell = new T.Mesh(mask ? geometry.mask : geometry.geo, material)
    shell.frustumCulled = false
    group.add(shell)
  }
  return {
    group,
    update(time, pulse = 0) {
      uniforms.t.value = time
      uniforms.pulse.value = pulse
    },
  }
}
