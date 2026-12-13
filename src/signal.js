import { pointCloud, params } from './tree.js'
// A local serial link. The bit value drives both the ring of lights and receiver.
export function signal(scene, U, sound) {
  const sender = document.querySelector('#sender')
  const input = sender.querySelector('input')
  const banner = document.querySelector('#receiver')
  const bits = banner.querySelector('small'),
    text = banner.querySelector('div')
  const clock = { value: 0 },
    slot = { value: 0.04 }
  const position = [],
    data = []
  for (let i = 0; i < 1024; i++) {
    position.push(0, 0, 0)
    data.push(i, 0)
  }
  const train = pointCloud(
    { position, data },
    { ...U, clock, slot },
    params +
      `
 attribute vec2 data; uniform float clock,slot;
 void main(){
   float t=(clock-data.x*slot)/2.4;
   if(t<0.||t>1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;vColor=vec3(0.);return;}
   float theta=t*18.84956-1.5;
   float r=(1.-t)*4.96;
   vec3 p=vec3(r*cos(theta),.14+7.18*t,-r*sin(theta));
   vec4 mv=modelViewMatrix*vec4(p,1.);
   vColor=mix(vec3(.01,.28,.6),vec3(1.8,.73,.12),data.y);
   gl_PointSize=max(5.,px*(.26+.42*data.y)/-mv.z);
   gl_Position=projectionMatrix*mv;
 }`,
    `varying vec3 vColor;
 void main(){
  float d=length(gl_PointCoord*2.-1.);
  gl_FragColor=vec4(vColor*smoothstep(0.,.48,1.-d)*(.52*exp(-4.*d)+4.*exp(-105.*d*d)),1.);
 }`,
  )
  train.visible = false
  scene.add(train)
  const wire = train.geometry.attributes.data
  let count = 0,
    received = 0,
    decoder,
    message = '',
    active = false
  sender.onsubmit = (e) => {
    e.preventDefault()
    const payload = new TextEncoder().encode(input.value.trim())
    if (!payload.length) {
      input.focus()
      return
    }
    count = payload.length * 8
    for (let i = 0; i < count; i++) wire.setY(i, (payload[i >> 3] >> (7 - (i % 8))) & 1)
    wire.needsUpdate = true
    train.geometry.setDrawRange(0, count)
    clock.value = 0
    slot.value = Math.min(0.085, 6 / count)
    received = 0
    decoder = new TextDecoder()
    message = ''
    active = true
    text.textContent = ''
    bits.textContent = ''
    banner.hidden = false
    train.visible = true
    document.querySelector('#close').click()
    document.querySelector('#reset').click()
    input.blur()
    sound.play(0.12)
  }
  return (dt) => {
    if (!active) return
    clock.value += dt
    const now = clock.value,
      period = slot.value
    const stop = Math.min(count, Math.floor(now / period) + 1)
    if (received < count)
      bits.textContent = Array.from({ length: Math.min(stop, 16) }, (_, i) =>
        wire.getY(stop - Math.min(stop, 16) + i),
      ).join(' ')
    while (received + 8 <= count && now >= 2.4 + (received + 7) * period) {
      let byte = 0
      for (let i = 0; i < 8; i++) byte = byte * 2 + wire.getY(received++)
      const chunk = decoder.decode(Uint8Array.of(byte), { stream: received < count })
      if (chunk) {
        message += chunk
        text.textContent = message
      }
      if (received === count) {
        U.hit.value.set(0, 7.1, 0)
        U.pulse.value = 1
        train.visible = false
        bits.textContent = '✦'
        sound.play(0.94)
      }
    }
    if (now > 6.4 + count * period) {
      active = false
      banner.hidden = true
    }
  }
}
