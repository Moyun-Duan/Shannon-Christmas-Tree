import { icon, labels, masthead } from './icons.js'
const $ = (s) => document.querySelector(s)
let timeout
function toast(s) {
  $('output').textContent = s
  clearTimeout(timeout)
  timeout = setTimeout(() => ($('output').textContent = ''), 2500)
}
function button(mark, title, handler) {
  const el = document.createElement('button')
  el.innerHTML = mark
  el.title = title
  el.setAttribute('aria-label', title)
  el.onclick = handler
  $('#tools').append(el)
  return el
}
export function controls(opts, audio, onResize, home, save, send, U) {
  $('h1').insertAdjacentHTML('beforeend', masthead())
  const wave = [0.2, 0.45, 0.85, 0.5, 1, 0.56, 0.26, 0.51, 0.22, 0.13]
    .map((v, i) => `<b style="--bar:${v * 100}%;--delay:${-0.17 * i}s"></b>`)
    .join('')
  const sound = button(`<div id="wave">${wave}</div><span>声音 OFF</span>`, '声音', async () => {
    sound.disabled = true
    try {
      const on = await audio.toggle()
      sound.setAttribute('aria-pressed', on)
      sound.querySelector('span').textContent = on ? '声音 ON' : '声音 OFF'
    } catch {
      toast('浏览器未能开启声音')
    } finally {
      sound.disabled = false
    }
  })
  sound.setAttribute('aria-pressed', 'false')
  button(icon('shot'), '保存无界面 PNG', save)
  const panel = $('#panel'),
    write = $('#write'),
    msg = $('#greeting')
  button(icon('controls'), '放映设置', () => panel.showModal())
  const full = button(icon('full'), '全屏', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen()
      else clean()
    } catch {
      toast('无法全屏，按 H 可隐藏界面')
    }
  })
  document.addEventListener(
    'fullscreenchange',
    () => (full.innerHTML = icon(document.fullscreenElement ? 'exit' : 'full')),
  )
  for (const dialog of [panel, write])
    dialog.onclick = (e) => {
      if (e.target !== dialog) return
      const r = dialog.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        dialog.close()
    }
  for (const key of ['spin', 'volume', 'strength', 'pace', 'quality']) {
    const el = $('#' + key),
      check = el.type === 'checkbox'
    if (check) el.checked = opts[key]
    else el.value = opts[key]
    el.oninput = () => {
      opts[key] = check ? el.checked : +el.value
      if (key === 'quality') onResize()
      if (key === 'volume') audio.setVolume(opts.volume)
    }
  }
  function clean() {
    if (document.body.classList.toggle('clean')) toast('双击或轻触两次恢复界面')
  }
  $('#reset').onclick = () => {
    home()
    panel.close()
  }
  $('#hide').onclick = () => {
    panel.close()
    clean()
  }
  $('#compose').onclick = () => {
    msg.value = U.message.value
    write.showModal()
    msg.focus()
    msg.select()
    msg.oninput()
  }
  msg.oninput = () => {
    const data = new TextEncoder().encode(msg.value.trim().replace(/[\r\n]+/g, ' '))
    $('#binary').textContent =
      Array.from(data.slice(0, 3), (v) => v.toString(2).padStart(8, '0')).join(' ') +
      (data.length > 3 ? ' …' : '') +
      '   / ' +
      data.length * 8 +
      ' BIT'
    $('#direct').disabled = $('#sender .primary').disabled = !data.length
  }
  function transmit(tour) {
    if (!msg.value.trim()) return
    U.message.value = msg.value.trim().replace(/[\r\n]+/g, ' ')
    write.close()
    send(tour)
  }
  $('#sender').onsubmit = (e) => {
    e.preventDefault()
    transmit(true)
  }
  $('#direct').onclick = () => transmit(false)
  addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]')) return
    if (e.key === 'Escape') document.body.classList.remove('clean')
    if (!e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'h') clean()
  })
}
export function download(canvas, current) {
  canvas.toBlob((blob) => {
    if (!blob) {
      toast('未能生成图片')
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = '香农之树-' + labels[current] + '.png'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  })
}
