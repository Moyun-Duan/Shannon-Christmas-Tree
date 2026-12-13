const loops = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const art = [
  loops(3, (i) => `<ellipse cx="32" cy="22" rx="22" ry="8" transform="rotate(${30 + i * 60} 32 22)"/>`) +
    '<circle cx="32" cy="22" r="2.2" fill="currentColor"/>',
  loops(
    15,
    (i) =>
      `<path opacity=".74" stroke-width=".5" d="M32 ${16 + i * 0.85} C${-12 + i * 0.5} ${-17 + i * 2.5} ${-1 - i * 0.5} ${61 - i * 1.2} 32 ${28 - i * 0.85} C${76 - i * 0.5} ${61 - i * 2.5} ${65 + i * 0.5} ${-17 + i * 1.2} 32 ${16 + i * 0.85}Z"/>`,
  ),
  '<rect x="8" y="6" width="48" height="32" rx="3"/><path d="m16 15 9 7-9 7m15 0h11"/>',
  '<rect x="17" y="7" width="30" height="30" rx="4"/><path d="M25 20v-5h5m4 0h5v5m0 4v5h-5m-4 0h-5v-5"/>' +
    loops(4, (i) => `<path d="M${23 + i * 6} 2v5m0 30v5M12 ${13 + i * 6}h5m30 0h5"/>`),
  '<path d="M32 1 20 15h7L16 26h8L13 37h17v6h4v-6h17L40 26h8L37 15h7Z"/>',
]
const icons = {
  mute: '<path d="M3 9v6h4l5 5V4L7 9H3Zm13 0 6 6m0-6-6 6"/>',
  sound: '<path d="M3 9v6h4l5 5V4L7 9H3Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  controls: loops(
    3,
    (i) =>
      `<path d="M2 ${5 + i * 7}h${i === 1 ? 4 : 10}m5 0H22"/><circle cx="${i === 1 ? 8.5 : 14.5}" cy="${5 + i * 7}" r="2.45"/>`,
  ),
  full: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  exit: '<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
  shot: '<path d="M3 6h4l2-3h6l2 3h4q2 0 2 2v11q0 2-2 2H3q-2 0-2-2V8q0-2 2-2Z"/><circle cx="12" cy="13" r="5"/>',
}
export const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`
export const labels = ['电子流', '金属流形', 'ASCII', '硅晶电路', '冬夜松林']
export function menu(onSelect) {
  const nav = document.querySelector('nav')
  const buttons = labels.map((s, i) => {
    const button = document.createElement('button')
    button.innerHTML = `<svg viewBox="0 0 64 44" aria-hidden="true">${art[i]}</svg>${s}`
    button.title =
      ['高能电子流', '金属流形 · 电科', '字符编码 · 信工', '硅晶电路 · 微电子', '冬夜松林'][i] +
      '  [' +
      (i + 1) +
      ']'
    button.onclick = () => onSelect(i)
    nav.append(button)
    return button
  })
  return (active) => buttons.forEach((b, i) => b.setAttribute('aria-pressed', i === active))
}
