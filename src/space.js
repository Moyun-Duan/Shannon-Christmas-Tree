// The environment plate stays fixed. Snow, ridges, atmospheric scattering,
// the signal on the water and all reflections are separate live passes.
export const valley = `
uniform sampler2D alpine;
uniform float floorY,hold,incline;
uniform vec2 center;
float noise(vec2 p){
 vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
}
vec3 mountain(vec2 uv,float transition){
 vec2 st=vec2(.634+(uv.x-center.x)*min(.585*aspect,1.),.22+(uv.y-.22)*min(1.,2.56/aspect));
 st.x=clamp(st.x,.002,.998);
 vec3 photo=texture2D(alpine,st).rgb;
 float dark=1.-smoothstep(.05,.58,abs(uv.x-center.x));
 float v=photo.g;
 float fog=sin(uv.x*13.+uv.y*5.+time*.35)*sin(uv.x*9.+time*.27-uv.y*6.);
 photo*=vec3(.96,.982,1.)*(.88+fog*.16)*(.88+.12*dark);
 // Analytic cross-sections cut through the height field of the ridges.
 float height=uv.y+.029*abs(uv.x-center.x)+.02*sin(uv.x*17.+time*.24)+.014*sin(uv.x*31.);
 float f=height*115.;
 float line=1.-smoothstep(.01,.18,abs(fract(f)-.5));
 float scan=exp(-abs(uv.y-1.45*fract(time*.103))*22.)*.29+transition*1.12+.07*hold;
 float g=exp(-abs(uv.y-.38)*10.)*smoothstep(.03,.36,abs(uv.x-center.x));
 photo+=vec3(.55,.61,.65)*line*g*(.16+scan);
 return pow(max(vec3(0.),photo),vec3(2.1))*.8;
}
vec3 lake(vec2 uv){
 float y=floorY-uv.y,x=(uv.x-center.x)*aspect;
 if(y<-.017)return vec3(0.);
 float t=time*.7;
 float r=noise(vec2(floor(x*49.+sin(y*77.)),floor(y*610.)));
 float line=noise(vec2(floor(x*11.),floor(y*1250.)));
 float A=sin(y*570.+t*3.+x*12.)*.54+sin(y*352.-t*1.8+x*35.)*.32;
 float jitter=(A+.9*r+line-.94)*(.0035+abs(y)*.16);
 vec2 p=vec2(uv.x+jitter/aspect,floorY+abs(y)*.88+line*.042+jitter);
 vec3 reflected=texture2D(src,p).rgb*.71+glow(p)*.92;
 float axis=exp(-abs(x-jitter)*33.);
 float caustic=(.35+pow(r,4.)*4.2+pow(line,8.)*1.9);
 reflected+=vec3(1.,.009,.003)*axis*(.6+.3*sin(t*3.))+.42*exp(-abs(x-jitter)*170.);
 float mask=smoothstep(-.008,.012,y);
 float ring=length(vec2(x,y*incline));
 float ping=exp(-65.*abs(ring-.89*(1.-pulse)))*pulse;
 return reflected*mask*caustic*exp(-y*13.)+vec3(1.,.016,.004)*ping;
}
`
