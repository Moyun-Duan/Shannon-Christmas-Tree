import * as T from 'three'

// Eight-unit cap height, clipped corners and open joins. The glyphs below
// are single-stroke plotter paths. A slash lifts the pen.
const plotter = {
  0: '100107184857514010/0751',
  1: '022028/0848',
  A: '080220305258/0555',
  B: '08004051534404/4455574808',
  C: '511001071858',
  D: '08003052563808',
  E: '50000858/0444',
  F: '500008/0444',
  G: '5010010718585424',
  H: '0008/5058/0454',
  I: '0040/2028/0848',
  J: '205056380807',
  K: '0008/500558',
  L: '000858',
  M: '0800235058',
  N: '08005850',
  O: '100107184857514010',
  P: '08004051534404',
  Q: '100107184857514010/3558',
  R: '08004051534404/2458',
  S: '50100103144455574808',
  T: '0050/2028',
  U: '000718485750',
  V: '0004285450',
  W: '00081825485850',
  X: '0058/5008',
  Y: '0003245350/2428',
  Z: '00500858',
}
function plot(ctx, path, x, y) {
  ctx.lineJoin = 'bevel'
  ctx.lineCap = 'square'
  ctx.lineWidth = 6.6
  ctx.strokeStyle = '#fff'
  ctx.beginPath()
  for (const stroke of path.split('/')) {
    for (let k = 0; k < stroke.length; k += 2) {
      const u = x + (Number(stroke[k]) - 2.5) * 5.65
      const v = y + (Number(stroke[k + 1]) - 4) * 5.3
      if (k === 0) ctx.moveTo(u, v)
      else ctx.lineTo(u, v)
    }
  }
  ctx.stroke()
}

// The upper half holds ASCII. The lower half is re-imaged only when the
// payload changes, keeping the original Chinese or emoji graphemes intact.
function glyphPlate() {
  const page = document.createElement('canvas')
  page.width = page.height = 1024
  const ctx = page.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.lineJoin = 'bevel'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 64px Consolas, "Courier New", monospace'
  function print(ch, i) {
    const x = ((i % 16) + 0.5) * 64,
      y = (Math.floor(i / 16) + 0.5) * 64
    if (i < 128 && plotter[ch]) {
      plot(ctx, plotter[ch], x, y)
    } else {
      const { actualBoundingBoxAscent: a, actualBoundingBoxDescent: b } = ctx.measureText(ch)
      ctx.fillText(ch, x, y + (a - b) / 2, 56)
    }
  }
  for (let i = 33; i < 127; i++) print(String.fromCharCode(i), i)
  const tex = new T.CanvasTexture(page)
  const segmenter =
    typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
  function setText(value) {
    ctx.clearRect(0, 512, 1024, 512)
    ctx.font = '600 53px "Microsoft YaHei","PingFang SC",sans-serif'
    const glyphs = (
      segmenter ? Array.from(segmenter.segment(value), (s) => s.segment) : Array.from(value)
    ).slice(0, 96)
    glyphs.forEach((ch, i) => print(ch === '\n' ? ' ' : ch, 128 + i))
    tex.needsUpdate = true
    return glyphs.length
  }
  return { tex, setText }
}

const header = `
  uniform float time, pulse, hold, px;
  uniform vec3 hit;
  uniform sampler2D bits;
  uniform float bitCount;
  varying vec3 ink;
  float packet(float index){
    float i=mod(floor(index),bitCount);
    return texture2D(bits,vec2((i+.5)/1024.,.5)).r;
  }
  float hash(float x){
    x=fract(x*.1031);x*=x+31.17;x*=x+x;return fract(x);
  }
  vec3 silver=vec3(.81,.9,1.);
  vec3 vermilion=vec3(1.,.018,.005);
`

// Position is the 3D rest pose. The same deformation for glyph and wire
// passes keeps the scan from sliding across the shell during an orbit.
const deform =
  header +
  `
  attribute vec4 cell; // azimuth, sheet number, distance from lip, normalised depth
  attribute vec4 style; // path coordinate, entropy, energy, orbital flag
  varying float flash;
  varying float red;
  varying float exposed;
  varying float decoded;
  varying float face;
  varying float sweep;
  vec4 warp(){
    float a=cell.x, tier=cell.y, u=cell.z;
    float lane=style.w;
    vec3 p=position;
    float h=p.y/7.;
    float t=time*.89;
    decoded=smoothstep(.07,.92,hold);
    float amp=1.-.78*decoded;
    float phase=t*1.36+2.*a-tier*.57;
    p.y+=amp*(.055*sin(phase)+.038*cos(3.*a-1.9*t+tier)+.015*sin(7.*a+3.*t));
    float rot=amp*.073*sin(phase*.5)+lane*.35*t;
    p.xz=mat2(cos(rot),-sin(rot),sin(rot),cos(rot))*p.xz;
    p.xz*=1.+amp*.022*sin(3.*t+cell.x*3.);
    sweep=exp(-abs(fract(h-t*.212)-.5)*35.);
    float ripple=distance(p,hit)-7.8*(1.-pulse);
    flash=exp(-ripple*ripple*9.)*pulse;
    float wave=fract(.28*t+1.96*h+.15*sin(a+t));
    float slice=floor(15.*p.y),tick=floor(13.*time);
    float interrupt=step(.90,hash(slice*11.7+tick))*(.11+flash+smoothstep(.77,1.,wave));
    float centerDist=abs(p.y-3.35);
    float aperture=smoothstep(.04,.72,centerDist)*(1.-smoothstep(1.3,3.1,centerDist));
    p.y+=sign(p.y-3.35)*aperture*.38*decoded;
    p.xz*=1.+.105*flash+.03*sweep-.075*decoded;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    face=dot(normalize(mat3(modelViewMatrix)*vec3(p.x,0.,p.z)+.0001),normalize(-mv.xyz));
    red=lane+step(.93,style.y);
    exposed=.034+.91*smoothstep(-.12,.53,face);
    float activeBand=abs(mv.y-(modelViewMatrix*vec4(0.,3.35,0.,1.)).y);
    exposed*=mix(1.,.07+.68*smoothstep(.96,2.38,activeBand),decoded);
    mv.x+=amp*(hash(9.31*tick+slice)-.5)*interrupt*.69;
    flash+=interrupt*.63;
    return mv;
  }
`

const wiresVS =
  deform +
  `
  void main(){
    vec4 mv=warp();
    float carrier=pow(max(0.,cos(cell.x*3.+cell.y*2.25+time*1.8)),19.);
    float bright=.46+carrier*.81+sweep+flash;
    ink=mix(silver,vermilion,min(red,1.))*style.z*bright*exposed;
    gl_Position=projectionMatrix*mv;
  }`

const cellsVS =
  deform +
  `
  varying float glyph;
  varying float twist;
  varying float strain;
  void main(){
    vec4 mv=warp();
    float tier=cell.y,a=cell.x,n=style.y,u=cell.z;
    float orbital=style.w;
    float id=style.x+floor(time*(3.+orbital*7.));
    float bit=packet(id);
    float peak=pow(max(0.,cos(4.*a+time*2.9-tier*1.27)),17.);
    float scint=.71+.29*sin(n*73.+time*4.);
    float tag=hash(floor(time*1.64)+n*621.);
    // The ticker is clocked by the actual UTF-8 payload.
    glyph=48.+bit;
    if(orbital<.5 && sweep<.28 && flash<.05){
      if(tag<.24)glyph=65.+floor(n*26.);
      else if(tag<.46)glyph=33.+floor(n*15.);
      else if(tag<.58)glyph=58.+floor(n*7.);
    }
    float lit=(.32+peak*1.24+sweep*1.44+flash*2.3)*style.z*scint;
    red=max(red,step(.925,n)*bit);
    ink=mix(silver,vermilion*2.55,min(red,1.))*lit*exposed;
    if(orbital>.5){
      float sync=exp(-fract(style.x*.009-time*.59)*8.);
      ink=vermilion*(.62+1.8*bit+4.*sync)*exposed;
    }
    // Optically compress on grazing angles. Avoid sideways text at the seam.
    twist=(.16*sin(a*3.+tier*2.4)+.07*cos(a*5.-time))*(1.-orbital)+.107*orbital;
    strain=mix(1.73,1.,smoothstep(.05,.64,face));
    gl_Position=projectionMatrix*mv;
    gl_PointSize=max(3.,px*mix(.14,.186,orbital)/-mv.z);
  }`
const glyphFS = `
  uniform sampler2D atlas;
  varying vec3 ink;
  varying float glyph;
  varying float twist;
  varying float strain;
  void main(){
    vec2 xy=vec2(gl_PointCoord.x,1.-gl_PointCoord.y)-.5;
    xy=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*xy;
    xy.x*=strain;
    // Quantise before taking a row. A one-ulp negative bias at 128 would
    // incorrectly wrap the first grapheme into ASCII row 7.
    float index=floor(glyph+.5);
    vec2 tile=vec2(mod(index,16.),15.-floor(index/16.));
    float a=texture2D(atlas,(tile+.5+xy)/16.).a;
    a*=1.-smoothstep(.447,.495,max(abs(xy.x),abs(xy.y)));
    gl_FragColor=vec4(ink*a,1.);
  }`

const revealVS =
  header +
  `
  attribute vec4 target; // character index, aligned XY, type size
  varying float glyph;
  varying float twist;
  varying float strain;
  uniform float total;
  void main(){
    float no=target.x;
    float k=smoothstep(.18,.76,hold-.16*no/total);
    vec4 base=modelViewMatrix*vec4(position,1.);
    vec4 anchor=modelViewMatrix*vec4(0.,3.35,0.,1.);
    vec4 mv=mix(base,anchor+vec4(target.yz,.27,0.),k);
    float lock=smoothstep(.7,.99,k);
    glyph=k>.86?128.+no:48.+packet(no+time*18.);
    twist=(1.-k)*.36;
    strain=1.;
    ink=mix(vermilion*3.3,silver*1.42,lock)*k;
    gl_PointSize=max(2.,px*target.w*(.25+.75*k)/-mv.z);
    gl_Position=projectionMatrix*mv;
  }`
function sheetGeometry(wires) {
  const pos = [],
    cells = [],
    styles = []
  const write = ({ x, y, z, a, t, u, h, id, n, scale, orbit }) => {
    pos.push(x, y, z)
    cells.push(a, t, u, h)
    styles.push(id, n, scale, orbit)
  }
  const segment = (p, q, scale) => {
    write({ ...p, scale })
    write({ ...q, scale })
  }
  let state = 4769
  const rnd = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  const tau = Math.PI * 2
  // Every pleated sheet has its own phase. Narrow gaps between the lip and
  // the next rank make the core visible even close to eye level.
  for (let tier = 0; tier < 12; tier++) {
    const h = tier / 12,
      radius = 3.73 * (1 - h) ** 0.88,
      y = 0.375 + h * 6.59
    const drift = 2.399963 * tier
    function at(a, u) {
      const petal = Math.cos(a * 7 + drift) * 0.5 + 0.5
      const groove = Math.cos(a * 13 - drift * 0.83)
      const envelope = 0.34 * Math.sin(a * 2.0 + drift) + 0.23 * Math.cos(3 * a + 0.7 * drift) + 0.16 * petal
      const edge = 1 - u
      const r = radius * (0.965 + 0.127 * petal + 0.035 * groove) * (1 - u * (0.16 + (0.52 / radius) * 0.42))
      const w = a + u * 0.17 + drift
      return {
        x: Math.sin(w) * r,
        y:
          y +
          0.68 * u +
          (0.22 * edge ** 4 * petal + 0.08 * groove * edge + envelope * 0.57) * (0.97 - 0.47 * h),
        z: Math.cos(w) * r,
        a: w,
        t: tier,
        u,
        h,
        id: 0,
        n: 0,
        scale: 1,
        orbit: 0,
      }
    }
    for (let j = 0; j < 6; j++) {
      const u = j / 6,
        segments = Math.max(wires ? 64 : 12, Math.round((tau * radius * (1 - 0.17 * u)) / 0.098))
      for (let i = 0; i < segments; i++) {
        const p = at((tau * (i + 0.45 * (j % 2))) / segments, u)
        if (!wires) {
          p.id = i + tier * 137 + j * 17
          p.n = rnd()
          p.scale = (j === 0 ? 1.71 : 0.76 + 0.48 * rnd()) * (1 - 0.38 * u)
          if (j === 0 || rnd() > 0.045 + 0.15 * u) write(p)
        } else {
          const angle = (tau * (i + 0.45 * (j % 2))) / segments
          if (j === 0 || j === 2 || j === 5) {
            const lip = j === 0 ? -0.096 : u - 0.045
            segment(at(angle, lip), at(angle + tau / segments, lip), j === 0 ? 0.67 : 0.063)
          }
          if (j === 0 && i % 2 === 0) {
            for (let k = 0; k < 5; k++) {
              const dim = 0.042 + 0.062 * (1 - k / 5)
              segment(at(angle, k / 6), at(angle, (k + 1) / 6), dim)
            }
          }
        }
      }
    }
  }
  // An independent helix exposed just outside the data surface, with parallel
  // hairline traces on the top and bottom of its moving bitstream.
  function helix(z, offset = 0) {
    const a = -tau * 3.21 * z + 1.17,
      r = (1 - z) ** 0.89 * 4.27 + 0.156
    return {
      x: Math.sin(a) * r,
      y: 0.48 + 6.39 * z + 0.112 * Math.cos(a * 2) + offset,
      z: Math.cos(a) * r,
      a,
      t: 13,
      u: 0,
      h: z,
      id: z * 997,
      n: 0.8,
      scale: 1,
      orbit: 1,
    }
  }
  let id = 0
  for (let z = 0; z < 0.98; ) {
    const step = (wires ? 0.021 : 0.121) / Math.hypot(8, 20.2 * (4.27 * (1 - z) ** 0.89 + 0.156))
    if (wires) {
      for (const k of [-0.092, 0.092, 0.11]) {
        if (k === 0.11 && Math.floor(z * 312) % 5 === 0) continue
        segment(helix(z, k), helix(z + step, k), k === 0.11 ? 0.27 : 1.05)
      }
    } else {
      const p = helix(z)
      p.id = id++
      write(p)
    }
    z += step
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('cell', new T.Float32BufferAttribute(cells, 4))
  geometry.setAttribute('style', new T.Float32BufferAttribute(styles, 4))
  return geometry
}

export function makeCode(U) {
  const group = new T.Group()
  const plate = glyphPlate()
  const bits = new T.DataTexture(new Uint8Array(1024), 1024, 1, T.RedFormat)
  const uniforms = {
    time: U.time,
    px: U.px,
    hit: U.hit,
    pulse: U.pulse,
    hold: U.hold || { value: 0 },
    bits: { value: bits },
    bitCount: { value: 1 },
    atlas: { value: plate.tex },
    total: { value: 1 },
  }
  const shader = (vertexShader, fragmentShader) =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  const ribs = new T.LineSegments(
    sheetGeometry(true),
    shader(wiresVS, `varying vec3 ink;void main(){gl_FragColor=vec4(ink,1.);}`),
  )
  const glyphs = new T.Points(sheetGeometry(false), shader(cellsVS, glyphFS))
  const letters = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(96 * 3), 3)
  const target = new T.BufferAttribute(new Float32Array(96 * 4), 4)
  letters.setAttribute('position', pos)
  letters.setAttribute('target', target)
  const cleartext = new T.Points(letters, shader(revealVS, glyphFS))
  cleartext.frustumCulled = false
  group.add(ribs, glyphs, cleartext)
  let previous = ''
  function update() {
    const value = String(U.message?.value || '').trim() || '圣诞快乐，香农班'
    cleartext.visible = uniforms.hold.value > 0.16
    if (value === previous) return
    previous = value
    const packet = new TextEncoder().encode(value).subarray(0, 128)
    uniforms.bitCount.value = packet.length * 8
    for (let i = 0; i < packet.length * 8; i++)
      bits.image.data[i] = 255 * ((packet[i >> 3] >> (7 - (i % 8))) & 1)
    bits.needsUpdate = true
    const count = plate.setText(value)
    const rows = Math.ceil(count / 13),
      columns = Math.ceil(count / rows)
    const advance = Math.min(0.49, 5.22 / columns, 1.86 / rows)
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / columns),
        inRow = Math.min(columns, count - row * columns)
      const x = ((i % columns) - 0.5 * (inRow - 1)) * advance
      const y = (0.5 * (rows - 1) - row) * advance * 1.24
      const a = (i * 6.28) / count
      pos.setXYZ(i, Math.sin(a) * 2.5, 3.35 + 0.21 * Math.cos(a * 3), Math.cos(a) * 2.5)
      target.setXYZW(i, i, x, y, advance * 1.087)
    }
    pos.needsUpdate = target.needsUpdate = true
    uniforms.total.value = count
    letters.setDrawRange(0, count)
  }
  update()
  return { group, update }
}
