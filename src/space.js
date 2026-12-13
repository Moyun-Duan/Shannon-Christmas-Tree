import { seed, pointCloud, params } from './tree.js'
export const sky = `
varying vec2 v;
uniform float aspect;
float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yxz+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 x){
 vec2 k=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(hash(k),hash(k+vec2(1,0)),f.x),mix(hash(k+vec2(0,1)),hash(k+1.),f.x),f.y);
}
float fbm(vec2 uv){
 float s=0.,a=.53;
 for(int i=0;i<8;i++){s+=a*noise(uv);uv=mat2(1.62,1.23,-1.23,1.62)*uv+4.5;a*=.52;}
 return s;
}
void main(){
 vec2 p=(v-.5)*vec2(aspect,1.);
 vec2 q=vec2(p.x,p.y-.55*abs(p.x)+.15+.07*sin(p.x*6.));
 vec2 k=p*4.5+vec2(7.00127,6.9751);
 vec2 warp=vec2(fbm(k),fbm(k+7.2));
 float n=fbm(k+warp*1.55),f=fbm(k*2.6+vec2(n,warp.y)*3.2);
 float d=abs(q.y+.42*(n-.5)+.38*(warp.x-.5));
 float cloud=(exp(-d*35.)*.65+exp(-d*6.)*.35)*pow(max(0.,f*1.4-.19),3.);
 float side=smoothstep(0.,.24,p.x+.24)+.24;
 vec3 col=vec3(.0006,.007,.023)*exp(-dot(p,p)*3.)*(.24+warp.x);
 col+=vec3(.002,.25,.58)*cloud*side;
 float filament=pow(max(0.,1.-abs(f-.56)*4.),5.)*exp(-d*34.);
 col+=vec3(.012,.14,.23)*filament*side*side;
 col+=vec3(.0,.04,.085)*exp(-abs(v.y-.238+n*.09)*13.)*f*f;
 vec2 starPix=v*vec2(aspect,1.)*950.;
 float r=hash(floor(starPix));
 float dust=step(.975,r)*hash(floor(starPix)+vec2(.1,1.))*pow(max(0.,1.-length(fract(starPix)-.5)*1.9),2.);
 col+=vec3(.3,.69,1.)*dust*(cloud*15.+.16);
 gl_FragColor=vec4(col,1.);
}`
export const water = `
uniform sampler2D skyTex;
uniform float floorY,incline;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 lake(vec2 uv){
 float y=floorY-uv.y,x=(uv.x-.5)*aspect;
 float t=time*.62;
 float distort=hash(vec2(floor(x*46.+sin(y*133.)),floor(y*621.)));
 float r=length(vec2(x*1.08,y*incline));
 float wobble=sin(x*72.+t*2.1)+sin(x*165.-t+y*475.);
 float edge=max(.0003,fwidth(r));
 vec3 water=vec3(0.);
 if(r<1.){
   float a=atan(y*incline,x);
   for(int i=0;i<13;i++){
     float id=float(i),radius=.23+.055*id+.016*sin(id*23.+time*.43)+pulse*.125;
     float pxDist=abs(r-radius)/edge;
     float s=.5+.5*cos(a*(5.+id)+t+id*2.3);
     float energy=(exp(-3.6*pxDist)+.036*exp(-.35*pxDist))*(.12+1.4*pow(s,5.));
     water+=mix(vec3(.012,.49,.88),vec3(1.,.57,.17),step(.52,sin(id*4.)))*energy;
   }
 }
 water+=vec3(1.9,.89,.18)*exp(-abs(x)*11.-abs(y)*173.)*(1.+pulse);
 if(y>0.){
   float rip=sin(y*435.+2.*t+sin(x*22.+t))*sin(81.*y-t+x*29.);
   vec2 q=vec2(uv.x+(wobble*.002+(distort-.5)*.029+rip*.017)*(.23+y*5.)/aspect,floorY+y*.82+distort*.024+y*.1*rip);
   vec3 refl=texture2D(src,q).rgb*.68+glow(q)*.99;
   water+=refl*(.4+pow(distort,3.)*1.88)*exp(-y*14.)*(.78+.44*rip);
 }
 return water;
}
`
export function snowfall(U) {
  const rnd = seed(149),
    position = [],
    info = []
  for (let i = 0; i < 4600; i++) {
    const b = i < 3900 ? 0 : i < 4500 ? 1 : 2
    const z = b === 0 ? -22 + rnd() * 15 : b === 1 ? rnd() * 9 : 10 + rnd() * 7
    const x = (rnd() - 0.5) * (23 - z) * 1.15,
      y = rnd()
    position.push(x, y, z)
    info.push(b, rnd(), rnd())
  }
  return pointCloud(
    { position, info },
    U,
    params +
      `
 attribute vec3 info;
 varying float shape;
 void main(){
   float b=info.x,n=info.y,g=info.z;
   vec3 p=position;
   float span=(23.-position.z)*.74;
   p.y=(fract(p.y-time*.0013*(1.+b*3.)*(.4+g)+.024*sin(time*.19+g*80.))-.5)*span+3.;
   p.x+=sin(g*71.+time*.25)*(.1+.07*b);
   vec4 mv=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*mv;
   shape=b>1.5?2.:n>.978?1.:0.;
   float size=b>1.5?.065+.274*n*n:n>.978?.5:.013+.066*n*n;
   gl_PointSize=max(1.5,size*px/max(1.,-mv.z));
   float pulse2=.6+.35*sin(g*95.+time*(.24+1.41*n));
   vColor=mix(vec3(.18,.58,1.),vec3(1.,.58,.21),step(b>.5?.48:.87,g));
   vColor*=pulse2*(.07+n*n*n*.7)*(b>1.5?.28:b>.5?1.4:1.);
   if(b>1.5)vColor*=smoothstep(.3,.78,abs(gl_Position.x/gl_Position.w));
 }`,
    `
 varying vec3 vColor;varying float shape;
 void main(){
   vec2 p=gl_PointCoord*2.-1.;float r=length(p);
   float m=shape>1.5?smoothstep(0.,.47,1.-r)*.7:shape>.5?exp(-r*6.)*.22+exp(-r*34.)*6.+exp(-abs(p.x*p.y)*300.-5.*r)*.53:exp(-r*r*3.)*max(0.,1.-r*r);
   gl_FragColor=vec4(vColor*m,1.);
 }`,
  )
}
