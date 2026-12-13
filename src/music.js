// SIGNAL NOËL • Four bars per scene. A D–A–F♯–E call is passed from an
// isolated oscillator to the decoder, scanner, resonator and finally the bells.
const tick = 14 / 32
const hz = (note) => 440 * 2 ** ((note - 69) / 12)
const unit = (n) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0)
const chords = [
  [38, 45, 54, 57, 62, 64], // Dadd9
  [37, 45, 52, 57, 59, 64], // A/C♯
  [35, 42, 50, 54, 57, 62], // Bm7
  [31, 43, 50, 54, 59, 62], // Gmaj7
  [33, 45, 52, 57, 59, 62], // Asus
  [38, 45, 52, 54, 57, 62], // home
]
const harmony = [
  [0, 0, 2, 3],
  [3, 0, 2, 4],
  [2, 3, 0, 1],
  [3, 2, 0, 4],
  [0, 3, 4, 5],
]
// Each pair is an eighth-note offset and a pitch. Rest lengths carry as much
// information as pitch here. More of the missing notes arrive in each scene.
const voice = [
  [
    [0, 74],
    [6, 81],
    [10, 78],
    [13, 76],
    [20, 71],
    [25, 74],
    [28, 69],
  ],
  [
    [0, 74],
    [3, 81],
    [6, 78],
    [7, 76],
    [10, 74],
    [14, 78],
    [16, 71],
    [19, 78],
    [22, 81],
    [24, 76],
    [27, 73],
    [30, 69],
  ],
  [
    [0, 71],
    [2, 74],
    [4, 78],
    [7, 81],
    [10, 83],
    [12, 81],
    [14, 78],
    [16, 74],
    [20, 81],
    [22, 78],
    [23, 76],
    [26, 73],
    [29, 76],
  ],
  [
    [0, 79],
    [4, 83],
    [6, 81],
    [8, 78],
    [11, 74],
    [14, 71],
    [16, 74],
    [19, 81],
    [22, 78],
    [23, 76],
    [24, 76],
    [29, 81],
  ],
  [
    [0, 74],
    [3, 81],
    [5, 78],
    [6, 76],
    [8, 74],
    [10, 79],
    [12, 83],
    [15, 81],
    [16, 76],
    [19, 81],
    [20, 85],
    [22, 83],
    [23, 81],
    [24, 86],
    [28, 81],
    [30, 78],
  ],
].map((events) => new Map(events))
const scales = [
  [50, 57, 62, 66, 69, 74, 81, 86],
  [57, 62, 66, 69, 71, 74, 78, 81],
  [47, 54, 59, 62, 66, 71, 74, 78],
  [43, 50, 55, 62, 67, 71, 74, 81],
  [50, 57, 62, 66, 69, 74, 78, 86],
]
// Frequency ratio, amplitude and decay multiplier. The metal scene's
// inharmonic modes resolve to just octaves and fifths in the last scene.
const spectra = [
  [
    [1, 1, 1],
    [2.002, 0.13, 0.25],
  ],
  [
    [1, 1, 1],
    [2, 0.25, 0.4],
    [3, 0.075, 0.35],
  ],
  [
    [1, 1, 1],
    [2.01, 0.22, 0.33],
    [4.02, 0.08, 0.14],
  ],
  [
    [1, 1, 1],
    [2.008, 0.32, 0.61],
    [2.713, 0.17, 0.28],
    [4.127, 0.08, 0.23],
    [5.43, 0.045, 0.17],
  ],
  [
    [1, 1, 1],
    [1.997, 0.3, 0.56],
    [3.001, 0.14, 0.33],
    [4.018, 0.09, 0.2],
  ],
]

export function music() {
  let ctx, hiss, room, master, session, timer, suspendTimer
  let suspended = false,
    enabled = false,
    mode = 0,
    volume = 0.6,
    step = 0,
    next = 0,
    lastTap = -1,
    serial = 0
  const gain = (dest, level = 1) => {
    const node = ctx.createGain()
    node.gain.value = level
    node.connect(dest)
    return node
  }
  function initialise() {
    ctx = new AudioContext()
    const sr = ctx.sampleRate
    master = gain(ctx.destination, volume)
    // A repeatable stereo impulse: discrete early reflections, then a dense,
    // progressively darker tail. Generated once, only after opting into sound.
    room = ctx.createBuffer(2, Math.floor(sr * 2.6), sr)
    hiss = ctx.createBuffer(1, Math.ceil(sr * 1.8), sr)
    let seed = 0x120025
    const noise = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648 - 1
    const air = hiss.getChannelData(0)
    for (let i = 0; i < air.length; i++) air[i] = noise()
    for (let ch = 0; ch < 2; ch++) {
      const data = room.getChannelData(ch)
      let low = 0
      for (let i = Math.round(sr * 0.024); i < data.length; i++) {
        const t = i / sr
        low += (noise() - low) * (0.08 + 0.55 * Math.exp(-t * 4))
        data[i] = low * Math.exp(-t * 3.4)
      }
      for (const t of [0.035, 0.059, 0.101, 0.143]) data[Math.floor(sr * (t + ch * 0.004))] += 0.48
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop()
      else if (enabled && !suspended)
        start().catch(() => {
          /* The next gesture can resume audio. */
        })
    })
  }
  function openRoom() {
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.knee.value = 9
    limiter.ratio.value = 5
    limiter.attack.value = 0.004
    limiter.release.value = 0.22
    const exit = gain(master)
    limiter.connect(exit)
    const dry = gain(limiter)
    const verb = ctx.createConvolver()
    verb.buffer = room
    dry.connect(verb).connect(gain(limiter, 0.37))
    const echo = ctx.createDelay()
    echo.delayTime.value = tick * 0.75
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 2650
    dry.connect(echo).connect(filter)
    filter.connect(gain(echo, 0.21))
    filter.connect(gain(limiter, 0.17))
    return { dry, exit, echo }
  }
  function pan(dest, side = 0) {
    if (!side) return dest
    const p = ctx.createStereoPanner()
    p.pan.value = side
    p.connect(dest)
    return p
  }
  function envelope(dest, t, level, rise, duration) {
    const a = gain(dest, 0)
    a.gain.setValueAtTime(0, t)
    a.gain.linearRampToValueAtTime(level, t + rise)
    a.gain.exponentialRampToValueAtTime(0.00001, t + rise + duration)
    a.gain.linearRampToValueAtTime(0, t + rise + duration + 0.01)
    return a
  }
  function tone(dest, t, f, level, rise, tail, initial = f) {
    const o = ctx.createOscillator()
    o.frequency.setValueAtTime(initial, t)
    if (initial !== f) o.frequency.exponentialRampToValueAtTime(f, t + Math.min(0.24, tail * 0.52))
    o.connect(envelope(dest, t, level, rise, tail))
    o.start(t)
    o.stop(t + rise + tail + 0.02)
  }
  function chime(t, n, v, tail, side = 0, kind = mode) {
    const dest = pan(session.bus, side)
    for (const [ratio, level, decay] of spectra[kind]) {
      tone(dest, t, hz(n) * ratio, v * level, 0.007 + ratio * 0.001, tail * decay)
    }
  }
  function whisper(t, startHz, endHz, v, rise, tail, side = 0) {
    const src = ctx.createBufferSource()
    src.buffer = hiss
    const band = ctx.createBiquadFilter()
    band.type = 'bandpass'
    band.Q.value = 2
    band.frequency.setValueAtTime(startHz, t)
    band.frequency.exponentialRampToValueAtTime(endHz, t + rise + tail)
    src.connect(band).connect(envelope(pan(session.bus, side), t, v, rise, tail))
    src.start(t)
    src.stop(t + rise + tail + 0.02)
  }
  function pad(t, chord) {
    const width = mode === 4 ? 6 : mode === 0 ? 3 : 5
    for (let j = 0; j < width; j++) {
      const side = j === 0 ? 0 : j % 2 ? -0.54 : 0.54
      const f = hz(chord[j])
      const dest = pan(session.bus, side)
      tone(dest, t + j * 0.026, f, j === 0 ? 0.105 : 0.036, 0.29 + j * 0.09, 6.4)
      if (j >= 2) {
        tone(dest, t + 0.07, f * 1.003, 0.019, 0.58, 6.7)
        if (mode === 4) tone(dest, t + 0.11, f * 2, 0.014, 0.69, 5.5)
      }
    }
  }
  function schedule(t, i) {
    const bar = i >> 3,
      sub = i % 8
    const chord = chords[harmony[mode][bar]]
    if (sub === 0) pad(t, chord)
    const note = voice[mode].get(i)
    if (note)
      chime(
        t,
        note,
        [0.068, 0.065, 0.058, 0.072, 0.088][mode],
        [2.2, 0.9, 1.65, 3.85, 3.2][mode],
        0.26 * Math.sin(i * 0.91),
      )
    if (mode === 0) {
      if (sub === 0 || sub === 5) tone(session.bus, t, 57, 0.088, 0.012, 0.7, 128)
      if (sub === 2 || sub === 6) chime(t + 0.014, sub === 2 ? 86 : 81, 0.017, 0.38, sub === 2 ? -0.6 : 0.6)
    } else if (mode === 1) {
      // The short/long carrier gates are the actual bits of ASCII "NOEL".
      const high = ('NOEL'.charCodeAt(bar) >> (7 - sub)) & 1
      tone(
        pan(session.bus, sub % 2 ? 0.38 : -0.38),
        t,
        hz(chord[high ? 4 : 2] + 12),
        high ? 0.042 : 0.02,
        0.006,
        high ? 0.39 : 0.14,
      )
      if (high) whisper(t, 4300, 2100, 0.043, 0.004, 0.11)
    } else if (mode === 2) {
      if (sub % 2 === 0) tone(session.bus, t, hz(chord[0]), 0.085, 0.006, 0.61, hz(chord[0]) * 2)
      if (sub === 0 || sub === 4)
        whisper(t, sub ? 4100 : 510, sub ? 730 : 5200, 0.046, 0.44, 0.9, sub ? 0.53 : -0.53)
      if (sub % 2) whisper(t, 6700, 2800, 0.036, 0.003, 0.16, sub % 4 === 1 ? -0.34 : 0.34)
    } else if (mode === 3) {
      if (sub === 2 || sub === 6)
        chime(t, chord[sub === 2 ? 2 : 4] + 12, 0.045, 3.2, sub === 2 ? -0.69 : 0.69)
      if (sub === 0) whisper(t, 340, 1980, 0.045, 0.76, 0.95)
    } else {
      if (i < 25) chime(t + 0.064, chord[[2, 3, 4, 5, 4, 3, 5, 4][sub]], 0.033, 2.35, sub < 4 ? -0.43 : 0.43)
      if (sub === 2 || sub === 6) whisper(t, 8700, 4900, 0.052, 0.015, 0.24, sub === 2 ? -0.24 : 0.24)
      if (i === 24) chime(t, 62, 0.063, 4.3)
    }
  }
  function pump() {
    if (!session || !enabled || document.hidden) return
    const t = ctx.currentTime
    // A stalled UI must not replay the entire unplayed phrase as a chord.
    if (next < t - 0.04) next = t + 0.018
    while (next < t + 0.135) {
      schedule(next, step)
      step = (step + 1) % 32
      next += tick
    }
  }
  function releaseScene() {
    if (!session?.bus) return
    const { bus, drone } = session
    const now = ctx.currentTime
    bus.gain.setTargetAtTime(0, now, 0.035)
    for (const osc of drone) osc.stop(now + 0.2)
    setTimeout(() => bus.disconnect(), 260)
  }
  function beginScene(transition) {
    releaseScene()
    session.bus = gain(session.dry)
    session.hold = gain(session.bus, 0)
    session.pressure = 0
    session.drone = [1, 1.5, 2.004].map((ratio, j) => {
      const osc = ctx.createOscillator()
      osc.frequency.value = hz(chords[harmony[mode][0]][0] + 12) * ratio
      osc.connect(gain(session.hold, [0.079, 0.041, 0.025][j]))
      osc.start()
      return osc
    })
    const t = ctx.currentTime + 0.025
    if (transition) {
      whisper(t, 260, 6200, 0.117, 0.35, 1.24)
      tone(session.bus, t + 0.21, 61, 0.098, 0.013, 0.85, 202)
      chime(t + 0.28, mode === 4 ? 86 : 81, 0.043, 1.9, 0.46)
    }
    step = 0
    next = t
    pump()
  }
  async function start() {
    const id = ++serial
    clearTimeout(suspendTimer)
    await ctx.resume()
    if (id !== serial || !enabled || document.hidden || session) return
    session = openRoom()
    beginScene(false)
    timer = setInterval(pump, 45)
  }
  function stop() {
    const id = ++serial
    clearInterval(timer)
    if (session) {
      const old = session
      releaseScene()
      session = null
      old.dry.gain.setTargetAtTime(0, ctx.currentTime, 0.012)
      // Mute the wet return in the same fade as the dry voices.
      old.exit.gain.setTargetAtTime(0, ctx.currentTime, 0.014)
      setTimeout(() => {
        old.echo.disconnect()
        old.exit.disconnect()
      }, 110)
    }
    suspendTimer = setTimeout(() => {
      if (id === serial) ctx.suspend().catch(() => {})
    }, 120)
  }
  return {
    rewind() {
      if (session && mode === 0) beginScene(false)
    },
    pause(paused) {
      suspended = paused
      if (!ctx || !enabled) return
      if (paused) stop()
      else if (!document.hidden) start().catch(() => {})
    },
    async toggle() {
      if (!ctx) initialise()
      enabled = !enabled
      if (!enabled) stop()
      else if (!document.hidden && !suspended) {
        try {
          await start()
        } catch (err) {
          enabled = false
          stop()
          throw err
        }
      }
      return enabled
    },
    select(index) {
      if (!Number.isInteger(index) || index < 0 || index > 4 || index === mode) return
      mode = index
      if (session) beginScene(true)
    },
    play(amount) {
      if (!session || ctx.currentTime - lastTap < 0.055) return
      lastTap = ctx.currentTime
      const p = unit(amount)
      chime(lastTap + 0.009, scales[mode][Math.min(7, Math.floor(p * 8))], 0.104, 2.3, (p - 0.5) * 1.25)
    },
    touch(amount) {
      if (!session) return
      const pressure = unit(amount)
      if (Math.abs(session.pressure - pressure) < 0.003 && !(pressure === 0 && session.pressure)) return
      session.pressure = pressure
      session.hold.gain.setTargetAtTime(pressure, ctx.currentTime, 0.055)
    },
    setVolume(amount) {
      volume = unit(amount)
      if (master) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.024)
    },
  }
}
