// An original, slowly repeating music-box score. Audio is never requested at startup.
export function music() {
  let ctx,
    out,
    enabled = false,
    timer,
    beat = 0,
    mode = 0
  const chords = [
    [50, 57, 62, 66, 69, 73, 76],
    [47, 54, 59, 62, 66, 69, 74],
    [43, 50, 55, 59, 62, 66, 69],
    [45, 52, 57, 61, 64, 69, 71],
  ]
  const pattern = [4, 6, 5, 3, 2, 4, 3, 1, 3, 5, 4, 2, 1, 3, 5, 4]
  function note(key, t, vol, decay = 2) {
    if (!enabled) return
    const hz = 440 * Math.pow(2, (key - 69) / 12)
    for (const [partial, a] of [
      [1, 1],
      [2.003, 0.21],
      [3.99, 0.046],
    ]) {
      const gen = ctx.createOscillator(),
        amp = ctx.createGain()
      gen.frequency.value = hz * partial
      amp.gain.setValueAtTime(0, t)
      amp.gain.linearRampToValueAtTime(vol * a, t + 0.018)
      amp.gain.exponentialRampToValueAtTime(0.00001, t + decay / (0.67 + partial * 0.33))
      gen.connect(amp).connect(out)
      gen.start(t)
      gen.stop(t + decay + 0.1)
    }
  }
  function step() {
    const t = ctx.currentTime + 0.04,
      ch = chords[Math.floor(beat / 8) % 4]
    if (!(beat % 8)) {
      note(ch[0], t, 0.074, 4.8)
      note(ch[1], t, 0.032, 4)
    }
    note(ch[pattern[(beat + mode * 2) % 16]] + 12, t, beat % 2 ? 0.023 : 0.046, 2.3)
    beat++
  }
  return {
    async toggle() {
      if (!ctx) {
        ctx = new AudioContext()
        out = ctx.createGain()
        const delay = ctx.createDelay(),
          feedback = ctx.createGain()
        delay.delayTime.value = 0.41
        feedback.gain.value = 0.29
        out.connect(delay).connect(feedback).connect(delay)
        feedback.connect(ctx.destination)
        out.connect(ctx.destination)
      }
      if (!enabled) await ctx.resume()
      enabled = !enabled
      if (enabled) {
        step()
        timer = setInterval(step, 540)
      } else {
        clearInterval(timer)
        await ctx.suspend()
      }
      return enabled
    },
    select(i) {
      mode = i
      if (enabled)
        [0, 2, 4, 6].forEach((k, j) => note(chords[i % 4][k] + 12, ctx.currentTime + 0.11 * j, 0.05))
    },
    play(f) {
      if (enabled)
        note(chords[mode % 4][Math.max(0, Math.min(6, Math.floor(7 * f)))] + 12, ctx.currentTime, 0.09)
    },
  }
}
