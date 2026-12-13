import { chapters, num } from './icons.js'
import { MathUtils } from 'three'
const $ = (s) => document.querySelector(s)
const lines = [
  ['雪下了一夜。山那边还亮着灯吗？', '你给山那边的同学写了一句话。', '树梢亮了，信出发了。'],
  ['风声盖过了人声。', '把这句话，换成光的明灭。', '每个字都有了自己的节奏。'],
  ['雪越下越密，光断了。', '一片硅，记住了每一次明灭。', '再亮起时，一个字也没丢。'],
  ['山那边，传来一阵微弱的杂音。', '两个频率，慢慢靠近。', '听，山谷里有了回声。'],
  ['山那边，红灯闪了两下。', '你的话，一层层点亮了树。', '', '“收到。我们也亮着灯。”'],
]
const windowed = (t, a, b) => MathUtils.smoothstep(t, a, a + 1) * (1 - MathUtils.smoothstep(t, b, b + 1))
export function film(U, audio, change, home, train) {
  const caption = $('#captions'),
    title = $('#chapter'),
    words = $('#captions p'),
    pause = $('#pause')
  let time = 0,
    active = false,
    paused = false,
    scene = -1,
    cue = -1,
    finished = false
  function state() {
    caption.hidden = !active
    document.body.classList.toggle('playing', active)
    pause.innerHTML = finished ? '<i></i>重播' : paused ? '<i></i>继续' : '<i class="pause"></i>暂停'
    audio.pause?.(active && paused)
  }
  function skip(index) {
    scene = index
    cue = -1
    time = index * 14
    finished = false
    change(index)
    title.textContent =
      num(index + 1) +
      '  /  ' +
      chapters[index][1] +
      '　' +
      chapters[index][0] +
      ['', '　/　信工', '　/　微电子', '　/　电科', ''][index]
  }
  function start() {
    home()
    train.reset()
    audio.rewind()
    active = true
    paused = false
    skip(0)
    state()
  }
  function stop() {
    U.reel.value = -1
    U.arrival.value = 1
    active = paused = finished = false
    state()
    home()
  }
  function toggle() {
    if (!active || finished) start()
    else {
      paused = !paused
      state()
    }
  }
  $('#play').onclick = start
  $('#leave').onclick = stop
  pause.onclick = toggle
  function advance(dt) {
    if (!active) return { hold: 0, zoom: 1, tilt: 0, shift: 0, track: 0 }
    if (!paused) time = Math.min(time + dt, 70)
    const i = Math.min(4, Math.floor(time / 14))
    if (i !== scene) {
      const exact = time
      skip(i)
      time = exact
    }
    const t = time - 14 * i
    U.reel.value = time
    U.arrival.value = i === 4 ? MathUtils.smoothstep(t, 1.6, 6.15) : 0
    if (i === 2 && t > 3 && t < 11) U.hit.value.set(0, 0.34 + (t - 3) * 0.78, 1)
    const c = i === 4 ? (t < 3 ? 0 : t < 6 ? 1 : t < 11 ? 2 : 3) : t < 4 ? 0 : t < 8 ? 1 : 2
    if (c !== cue) {
      cue = c
      words.textContent = i === 4 && c === 2 ? U.message.value : lines[i][c]
      if (!paused && U.flash.value)
        words.animate(
          [
            { opacity: 0, transform: 'translateY(12px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 630, easing: 'ease-out' },
        )
      if (c !== 0) {
        U.hit.value.set(0, c === 2 ? 4.5 : 2, 1)
        U.pulse.value = 0.94
        audio.play(0.26 + c * 0.19)
      }
    }
    if (time >= 70 && !finished) {
      finished = paused = true
      state()
    }
    document.documentElement.style.setProperty('--progress', t / 14)
    $('#clock').textContent = num(Math.floor(time / 60)) + ':' + num(Math.floor(time) % 60) + ' / 01:10'
    const weight = windowed(t, 4.2, 10.6) * U.flash.value
    const move = Math.sin((Math.PI * t) / 14) ** 2 * U.flash.value
    return {
      track: move * [0.025, 0.015, 0.058, 0.045, 0.005][i],
      hold: [0.74, 1, 0.92, 1, 0.9][i] * weight,
      zoom: 1 + move * [0.16, 0.072, 0.198, 0.144, 0.083][i],
      tilt: move * [0.12, -0.08, 0.54, 0.23, 0.03][i],
      shift: move * [0.25, 0.11, 0.28, 0.25, 0.15][i],
    }
  }
  return {
    start,
    stop,
    toggle,
    advance,
    get active() {
      return active
    },
    get paused() {
      return paused
    },
    go(i) {
      if (!active) {
        change(i)
        return
      }
      const resume = finished
      skip(i)
      if (resume) paused = false
      state()
    },
  }
}
