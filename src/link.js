import * as T from 'three'
// The wire, the exposure mask and the receiver all read the same bit order.
export function channel() {
  const texture = new T.DataTexture(new Uint8Array(1024), 1024, 1, T.RedFormat)
  const link = {
    payload: { value: texture },
    bitLength: { value: 1 },
    arrival: { value: 1 },
    reel: { value: -1 },
  }
  let last
  return {
    link,
    encode(value) {
      if (value === last) return
      last = value
      const data = new TextEncoder().encode(value).subarray(0, 128)
      link.bitLength.value = data.length * 8
      for (let i = 0; i < data.length * 8; i++)
        texture.image.data[i] = 255 * ((data[i >> 3] >> (7 - (i % 8))) & 1)
      texture.needsUpdate = true
    },
  }
}
export const packetGLSL = `
 uniform sampler2D payload;
 uniform float bitLength;
 float bitAt(float i){return texture2D(payload,vec2((mod(floor(i),bitLength)+.5)/1024.,.5)).r;}
`
// During the fourth movement the ridge line becomes a moving oscilloscope.
// The response at the end follows the opposite path.
export const transmission =
  packetGLSL +
  `
 uniform float reel;
 vec3 relay(vec2 uv){
   if(reel<0.)return vec3(0.);
   float t=reel;
   vec3 c=vec3(0.);
   float x=uv.x;
   float y=uv.y;
   if(t>42.&&t<57.){
    float travel=(t-42.)/15.;
    float e=smoothstep(0.,.22,travel)*smoothstep(0.,.15,1.-travel);
    float u=x-.63;
    float carrier=bitAt((u-travel)*bitLength);
    float f=sin(u*38.+t*4.)*cos(u*6.-t*1.7);
    float env=exp(-abs(abs(u)-travel*.58)*7.);
    float dy=y-.63-.072*cos(u*12.)-.045*f*e;
    float a=dy*aspect;
    float band=exp(-abs(a)*20.);
    float path=abs(a-.01*sin(u*450.-t*29.)*(.3+carrier));
    float comb=pow(.5+.5*cos(u*1250.),3.);
    float fiber=exp(-path*530.)+.18*exp(-path*48.);
    float mask=step(.71,fract((u-travel*.4)*70.));
    c+=vec3(1.,.008,.002)*e*env*(.7*band*comb*carrier+fiber);
    c+=vec3(.61,.68,.8)*e*mask*exp(-abs(a-.04)*1070.);
   }
   if(t>56.){
    float beacon=smoothstep(56.,56.5,t);
    vec2 st=vec2(.634+(uv.x-center.x)*min(.585*aspect,1.),.22+(uv.y-.22)*min(1.,2.56/aspect));
    vec2 mount=vec2(min(.884,.634+(.875-center.x)*.585*aspect),.803);
    vec2 d=(st-mount)*vec2(1.78,1.);
    float r=length(d);
    float resp=beacon*(.08+2.8*exp(-pow(abs((t-56.9)*4.),2.))+2.8*exp(-pow(abs((t-57.88)*4.),2.)));
    c+=vec3(1.,.028,.004)*resp*(exp(-r*65.)+exp(-abs(d.y)*970.-abs(d.x)*14.));
    float progress=(t-57.88)*.505;
    float xFlight=(mount.x-st.x)/max(.01,mount.x-.634);
    float tail=progress-xFlight;
    if(xFlight>0.&&xFlight<1.&&tail>0.&&tail<.8){
      float bend=.11*sin(3.14159*xFlight);
      float h=abs(st.y-mix(.803,.22,xFlight)-bend);
      float flight=exp(-tail*5.)*(.65+.65*bitAt(xFlight*bitLength));
      c+=vec3(1.,.12,.02)*flight*(2.1*exp(-h*530.)+.64*exp(-h*53.));
    }
   }
   return c;
 }
`
