import { icon, labels } from './icons.js'
const $ = (s) => document.querySelector(s)
let timeout
function toast(s) {
  $('output').textContent = s
  clearTimeout(timeout)
  timeout = setTimeout(() => ($('output').textContent = ''), 2400)
}
function button(name, title, action, container = $('#tools')) {
  const b = document.createElement('button')
  b.title = title
  b.setAttribute('aria-label', title)
  b.innerHTML = icon(name)
  b.onclick = action
  container.append(b)
  return b
}
export function controls(opts, audio, onResize, home, save) {
  const panel = $('#panel')
  const sound = button('mute', '声音', async () => {
    sound.disabled = true
    try {
      const on = await audio.toggle()
      sound.innerHTML = icon(on ? 'sound' : 'mute')
      sound.setAttribute('aria-pressed', on)
    } catch {
      toast('浏览器未开启音频')
    } finally {
      sound.disabled = false
    }
  })
  sound.setAttribute('aria-pressed', 'false')
  const settings = button('controls', '显示设置', () => toggle(panel.hidden))
  function toggle(open) {
    panel.hidden = !open
    settings.setAttribute('aria-expanded', open)
    if (open) document.body.classList.remove('clean')
  }
  settings.setAttribute('aria-controls', 'panel')
  toggle(false)
  const full = button('full', '全屏', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
      else document.body.classList.toggle('clean')
    } catch {
      toast('当前窗口无法全屏，可按 H 隐藏界面')
    }
  })
  document.addEventListener('fullscreenchange', () => {
    full.innerHTML = icon(document.fullscreenElement ? 'exit' : 'full')
  })
  button('shot', '保存无界面 PNG', save, document.body).className = 'shot'
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !settings.contains(e.target)) toggle(false)
  })
  for (const key of ['spin', 'tour', 'strength', 'pace', 'quality']) {
    const el = $('#' + key),
      check = el.type === 'checkbox'
    if (check) el.checked = opts[key]
    else el.value = opts[key]
    el.oninput = () => {
      opts[key] = check ? el.checked : +el.value
      if (key === 'quality') onResize()
    }
  }
  $('#reset').onclick = () => {
    home()
    toggle(false)
  }
  $('#hide').onclick = () => {
    toggle(false)
    document.body.classList.add('clean')
    toast('双击或轻触两次恢复界面')
  }
  $('#close').onclick = () => {
    toggle(false)
    settings.focus()
  }
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      toggle(false)
      document.body.classList.remove('clean')
    }
    if (!e.target.matches('input,select') && e.key.toLowerCase() === 'h') {
      toggle(false)
      document.body.classList.toggle('clean')
    }
  })
}
export function download(canvas, current) {
  const name = '香农之树-' + labels[current] + '.png'
  canvas.toBlob((blob) => {
    if (!blob) {
      toast('图片生成失败')
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  })
}
