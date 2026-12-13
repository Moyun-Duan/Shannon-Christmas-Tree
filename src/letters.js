import * as T from 'three'
import { seed, TAU, params, pointCloud } from './tree.js'
// Each row has an integral number of cells around its circumference.
export function makeCode(U) {
  const tex = document.createElement('canvas')
  tex.width = 1024
  tex.height = 256
  const ctx = tex.getContext('2d')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 54px Consolas, monospace'
  ctx.fillStyle = 'white'
  const letters = '01:+.<>/{}[]*#=$SHANNON_TREE____MERRY_CHRISTMAS_0111001101100101'
  Array.from(letters).forEach((ch, i) =>
    ctx.fillText(ch === '_' ? ' ' : ch, 32 + (i % 16) * 64, 34 + 64 * Math.floor(i / 16)),
  )
  const atlas = new T.CanvasTexture(tex)
  const position = [],
    cell = [],
    rng = seed(487)
  for (let j = 0; j < 68; j++) {
    const h = j / 68,
      frac = (j % 7) / 7,
      r = (1 - h) ** 0.86 * 4.05 * (1 - 0.22 * frac)
    const count =
      j % 14 === 0
        ? Math.max(16, 16 * Math.round((TAU * r) / (0.097 * 16)))
        : Math.max(6, Math.floor((TAU * r) / 0.097))
    for (let k = 0; k < count; k++) {
      const a = (TAU * k) / count,
        y = 0.29 + h * 6.75 + 0.11 * Math.cos(11 * a + j * 0.09) * (1 - h)
      position.push(r * Math.sin(a), y, r * Math.cos(a))
      cell.push(j, k, rng(), a)
    }
  }
  const group = pointCloud(
    { position, cell },
    { ...U, atlas: { value: atlas } },
    params +
      `
 attribute vec4 cell;
 varying vec2 offset;
 void main(){
   vec3 p=position;float row=cell.x,n=cell.z;
   float phi=cell.w;
   float stream=fract(row/57.+time*.26+sin(floor(phi*29.)*43.14));
   float scan=exp(-stream*11.);
   float wave=exp(-pow(abs(length(p-hit)-6.*(1.-pulse))*1.75,2.))*pulse;
   p.xz*=1.+wave*.22;
   vec4 mv=modelViewMatrix*vec4(p,1.);
   float f=clamp(.5+(mv.z+23.)/(.1+2.*length(p.xz)),0.,1.);
   float lit=smoothstep(.41,.97,f);
   float id=floor(mod(n*884.+floor(time*(.6+2.*n)),16.));
   if(scan>.14)id=floor(mod(n*623.+time*4.,2.));
   bool textLine=mod(row,14.)==0.;
   if(textLine) id=16.+mod(floor(row/14.),2.)*16.+mod(cell.y+floor(time*1.6),16.);
   if(wave>.05)id=48.+mod(cell.y,16.);
   offset=vec2(mod(id,16.),3.-floor(id/16.));
   vec3 tint=mix(vec3(.28,.055,.94),vec3(.15,.96,1.),scan*1.25+n*.38);
   vColor=(textLine?vec3(1.5,.68,.18):tint*(.16+scan*1.55+n*.41))*(.035+.965*lit)+vec3(1.,.43,.1)*wave*3.;
   gl_Position=projectionMatrix*mv;
   gl_PointSize=max(4.,px*.136/-mv.z);
 }`,
    `
 uniform sampler2D atlas;
 varying vec2 offset;varying vec3 vColor;
 void main(){
   vec2 xy=vec2(gl_PointCoord.x,1.-gl_PointCoord.y);
   float a=texture2D(atlas,(offset+xy)/vec2(16.,4.)).a;
   gl_FragColor=vec4(vColor*a,1.);
 }`,
  )
  return { group, update() {} }
}
