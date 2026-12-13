import { controls, download } from './tools.js'
import { music } from './music.js'
import { weather } from './weather.js'
import { signal } from './signal.js'
import { makeFold } from './fold.js'
import { menu } from './icons.js'
import { makeCode } from './letters.js'
import { snowfall } from './space.js'
import { makeMetal, makeChip } from './sculptures.js'
import { makeFir } from './fir.js'
import { thread, crown } from './light.js'
import { pipeline } from './render.js'
import * as T from 'three'
import { canopy, electrons } from './tree.js'
const $ = (s) => document.querySelector(s),
  canvas = $('#view')
const gl = canvas.getContext('webgl2', {
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
})
if (!gl) {
  $('output').textContent = '请使用支持 WebGL 2 的浏览器，并开启硬件加速。'
  throw new Error('WebGL 2 unavailable')
}
const renderer = new T.WebGLRenderer({ canvas, context: gl })
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(26, 1, 0.1, 110),
  root = new T.Group()
renderer.setClearColor(0, 0)
scene.add(root)
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
const audio = music(),
  opts = { spin: !reduce, tour: false, strength: 1, pace: 1, quality: 0 }
const U = {
  cursor: { value: new T.Vector2() },
  wind: { value: 0 },
  strength: { value: 1 },
  phase: { value: 1 },
  capture: { value: false },
  flash: { value: reduce ? 0 : 1 },
  mode: { value: 0 },
  time: { value: 0 },
  pulse: { value: 0 },
  hit: { value: new T.Vector3() },
  px: { value: 1 },
}
const tree = canopy(),
  models = [electrons(tree, U), makeMetal(), makeCode(U), makeChip(), makeFir()]
models[0].group.add(thread(tree, U))
const star = crown(U),
  fold = makeFold(tree, U)
root.add(fold)
scene.add(star, snowfall(U), weather(U))
const receive = signal(scene, U, audio)
const render = pipeline(renderer, scene, cam, U)
let current = 0,
  viewHeight = 10.65,
  portrait = false
models.forEach((m, i) => {
  if (m) {
    root.add(m.group)
    m.group.visible = i === current
  }
})
let waiting = -1,
  tourTime = 0,
  quality = Math.min(1.65, Math.max(1.3, devicePixelRatio))
const select = menu(switchTo)
select(0)
function switchTo(i) {
  if (!models[i]) return
  tourTime = 0
  if (U.phase.value < 1) {
    waiting = i
    select(i)
    return
  }
  audio.select(i)
  if (current === i) {
    U.pulse.value = 1
    return
  }
  U.phase.value = 0
  U.capture.value = true
  U.pulse.value = 0
  models[current].group.visible = false
  current = i
  select(i)
  U.mode.value = i
  models[i].group.visible = true
}
addEventListener('keydown', (e) => {
  if (e.target.matches('input,select') || e.ctrlKey || e.altKey || e.metaKey) return
  if (/^[1-5]$/.test(e.key)) switchTo(Number(e.key) - 1)
  if (e.key === 'ArrowRight') switchTo((current + 1) % 5)
  if (e.key === 'ArrowLeft') switchTo((current + 4) % 5)
  if (e.key === 'Home') home()
})
function resize() {
  const w = innerWidth,
    h = innerHeight,
    a = w / h
  portrait = a <= 1.1
  viewHeight = portrait ? Math.max(15.7, 9.85 / a) : Math.max(10.65, 11.9 / a)
  const ratio = Math.min(
    opts.quality || quality,
    Math.sqrt((opts.quality ? 8400000 : 5000000) / (w * h)),
    renderer.capabilities.maxTextureSize / Math.max(w, h),
  )
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h, false)
  cam.aspect = a
}
if (navigator.maxTouchPoints) $('#help span').textContent = '拖动旋转 · 双指缩放'
resize()
addEventListener('resize', resize)
let angle = 0.24,
  tilt = 0,
  vel = 0,
  zoom = 1,
  targetZoom = 1,
  focus = 0,
  targetFocus = 0
const pointers = new Map()
let distance = 0,
  moved = false,
  lastTap = -1000
function span() {
  const [a, b] = pointers.values()
  return Math.hypot(a.x - b.x, a.y - b.y)
}
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  vel = 0
  moved = pointers.size > 1
  if (moved) distance = span()
}
function magnify(ratio, y = 0.5) {
  const old = targetZoom
  targetZoom = T.MathUtils.clamp(targetZoom * ratio, 0.75, 3.5)
  const limit = 3.95 * Math.max(0, 1 - 1 / targetZoom)
  targetFocus = T.MathUtils.clamp(
    targetFocus + (0.5 - y) * viewHeight * (1 / old - 1 / targetZoom),
    -limit,
    limit + limit * 0.55,
  )
}
canvas.onpointermove = (e) => {
  U.cursor.value.set((e.clientX / innerWidth) * 2 - 1, 1 - (2 * e.clientY) / innerHeight)
  U.wind.value = reduce ? 0 : 1
  const old = pointers.get(e.pointerId)
  if (!old) return
  const dx = e.clientX - old.x,
    dy = e.clientY - old.y
  if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return
  moved = true
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (pointers.size > 1) {
    const s = span()
    if (distance > 1) magnify(s / distance)
    distance = s
    return
  }
  if (e.shiftKey && zoom > 1.01) {
    targetFocus = T.MathUtils.clamp(targetFocus + (dy * viewHeight) / innerHeight / zoom, -2.9, 4.2)
    return
  }
  angle += dx * 0.008
  vel = T.MathUtils.clamp(dx * 0.004, -0.045, 0.045)
  tilt = T.MathUtils.clamp(tilt + dy * 0.004, -0.25, 0.76)
}
function excite(e) {
  const v = new T.Vector3((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.4)
    .unproject(cam)
    .sub(cam.position)
    .normalize()
  const p = cam.position.clone().addScaledVector(v, -cam.position.z / v.z)
  // Intersect an approximate outer shell before exciting the nearest whorl.
  const radius = Math.max(0.1, (7 - p.y) * 0.54)
  p.addScaledVector(v, Math.sqrt(Math.max(0, radius * radius - p.x * p.x)) / v.z)
  U.hit.value.copy(root.worldToLocal(p))
  U.pulse.value = 1
  audio.play(1 - e.clientY / innerHeight)
}
canvas.onpointerup = (e) => {
  if (!moved) {
    excite(e)
    if (e.pointerType === 'touch') {
      if (e.timeStamp - lastTap < 350) {
        home()
        document.body.classList.remove('clean')
      }
      lastTap = e.timeStamp
    }
  }
  pointers.delete(e.pointerId)
}
canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
canvas.onwheel = (e) => {
  e.preventDefault()
  magnify(Math.exp(-0.001 * e.deltaY * (e.deltaMode ? 25 : 1)), e.clientY / innerHeight)
}
function home() {
  angle = 0.24
  vel = tilt = targetFocus = 0
  targetZoom = 1
}
canvas.ondblclick = () => {
  if (!document.body.classList.contains('clean')) home()
  document.body.classList.remove('clean')
}
controls(opts, audio, resize, home, () => {
  render()
  download(canvas, current)
})
let last = performance.now(),
  start = last,
  frames = 0,
  streak = 0
function monitor(now) {
  frames++
  if (now - start < 1200) return
  const fps = (frames * 1000) / (now - start)
  $('#performance').textContent = canvas.width + ' × ' + canvas.height + '   /   ' + Math.round(fps) + ' FPS'
  frames = 0
  start = now
  if (!opts.quality && U.phase.value >= 1 && !document.hidden) {
    streak = fps < 43 ? Math.min(-1, streak - 1) : fps > 57 ? Math.max(1, streak + 1) : 0
    if (streak <= -2 || streak >= 5) {
      const next = T.MathUtils.clamp(
        quality * (streak < 0 ? 0.85 : 1.08),
        0.72,
        Math.min(1.65, Math.max(1.3, devicePixelRatio)),
      )
      if (Math.abs(quality - next) > 0.01) {
        quality = next
        resize()
      }
      streak = 0
    }
  }
}
document.addEventListener('visibilitychange', () => {
  last = start = performance.now()
  frames = 0
})
function draw(now) {
  requestAnimationFrame(draw)
  if (document.hidden) return
  monitor(now)
  const dt = Math.min(0.06, (now - last) * 0.001)
  last = now
  if (U.phase.value >= 1 && waiting !== -1) {
    const i = waiting
    waiting = -1
    switchTo(i)
  }
  if (!U.capture.value) U.phase.value = Math.min(1, U.phase.value + dt / (reduce ? 0.4 : 1.6))
  fold.visible = U.phase.value < 1 && !reduce
  if (opts.tour && !pointers.size) {
    tourTime += dt
    if (tourTime > 12) switchTo((current + 1) % 5)
  } else tourTime = 0
  U.wind.value *= Math.exp(-dt * 2.5)
  receive(dt)
  U.strength.value = opts.strength
  U.time.value += dt * opts.pace
  U.pulse.value *= Math.exp(-dt * 1.65)
  if (!pointers.size) {
    angle += dt * ((opts.spin ? 0.067 * opts.pace : 0) + vel * 60)
    vel *= Math.exp(-5 * dt)
  }
  zoom += (targetZoom - zoom) * (1 - Math.exp(-dt * 8))
  $('#intro').style.opacity = zoom > 1.14 ? 0 : 1
  focus += (targetFocus - focus) * (1 - Math.exp(-dt * 8))
  // Keep the nearest bough above navigation even in a steep overhead view.
  const pitch = Math.abs(Math.sin(tilt))
  const center = (portrait ? 3.85 : 2.86) + focus - (portrait ? 0.84 : 1.43) * pitch
  const framed = viewHeight * (1 + (portrait ? 0.08 : 0.27) * pitch)
  root.rotation.y = angle
  cam.position.set(0, center + 23 * Math.sin(tilt), 23 * Math.cos(tilt))
  cam.lookAt(0, center, 0)
  cam.fov = (2 * Math.atan(framed / (46 * zoom)) * 180) / Math.PI
  cam.updateProjectionMatrix()
  U.px.value = (canvas.height * 23 * zoom) / framed
  models[current].update(U.time.value, U.pulse.value)
  star.rotation.x = -tilt * 0.65
  star.rotation.y = 0.23 * Math.sin(U.time.value * 0.7)
  render()
}
draw(last)
