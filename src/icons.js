// The two-line masthead is drawn on a shared 180-unit cap grid.
// The diagonal knockout is continuous across disconnected characters.
const glyph = {
  S: 'M18 0H52Q70 0 70 18V62H40V24Q40 19 35 19T30 24V64L64 96Q70 102 70 111V162Q70 180 52 180H18Q0 180 0 162V118H30V156Q30 161 35 161T40 156V116L6 84Q0 78 0 69V18Q0 0 18 0Z',
  I: 'M0 0H30V180H0Z',
  G: 'M18 0H52Q70 0 70 18V62H40V24Q40 19 35 19T30 24V156Q30 161 35 161T40 156V101H35V74H70V162Q70 180 52 180H18Q0 180 0 162V18Q0 0 18 0Z',
  N: 'M0 0H29L45 86L43 0H70V180H42L25 88L27 180H0Z',
  A: 'M0 180L16 0H52L71 180H42L40 142H29L27 180ZM30 117H39L34 50Z',
  L: 'M0 0H30V153H56V180H0Z',
  O: 'M18 0H54Q72 0 72 18V162Q72 180 54 180H18Q0 180 0 162V18Q0 0 18 0ZM31 24V156Q31 161 36 161T41 156V24Q41 19 36 19T31 24Z',
  E: 'M0 15H58V39H29V70H55V97H29V153H58V180H0ZM8 -6H25V8H8ZM32 -6H49V8H32Z',
}
export function masthead() {
  const letters = [
    ['S', 0],
    ['I', 78],
    ['G', 117],
    ['N', 195],
    ['A', 268],
    ['L', 345],
    ['N', 0, 194],
    ['O', 78, 194],
    ['E', 159, 194],
    ['L', 226, 194],
  ]
  const shape = letters
    .map(
      ([c, x, y = 0], i) =>
        `<g transform="translate(${x} ${y})"><path class="letter" style="--i:${i}" d="${glyph[c]}" fill-rule="evenodd"/></g>`,
    )
    .join('')
  return `<svg viewBox="0 0 428 374" aria-hidden="true">
 <defs><mask id="cut"><path fill="white" d="M0 0H428V375H0Z"/><path stroke="black" stroke-width="5" d="M-5 330L80 256M260 136L390 23"/></mask></defs>
 <g fill="currentColor" mask="url(#cut)">${shape}</g>
 <g transform="translate(349 279)"><path class="burst" fill="#ff2415" d="M0 -89L12 -29L57 -58L30 -12L79 0L30 12L57 58L12 29L0 89L-12 29L-57 58L-30 12L-79 0L-30 -12L-57 -58L-12 -29Z"/></g></svg>`
}
const art = {
  shot: '<path d="M1 6H6L9 3H15L18 6H23V21H1Z"/><circle cx="12" cy="13" r="5"/>',
  controls:
    '<path d="M1 5H13M17 5H23M1 12H6M10 12H23M1 19H13M17 19H23"/><circle cx="15" cy="5" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="15" cy="19" r="2"/>',
  full: '<path d="M1 8V1H8M16 1H23V8M23 16V23H16M8 23H1V16"/>',
  exit: '<path d="M8 1V8H1M23 8H16V1M16 23V16H23M1 16H8V23"/>',
}
export const icon = (key) => `<svg viewBox="0 0 24 24" aria-hidden="true">${art[key]}</svg>`
export const chapters = [
  ['起振', 'PULSE', '一束微光，穿过寂静的雪夜。', '牵引电子'],
  ['编码', 'CODE', '你的话，藏进一连串明灭。', '解开字符'],
  ['光刻', 'SILICON', '光把字句，刻进一片硅。', '分离晶圆'],
  ['共振', 'RESONANCE', '两座山之间，响起同一个频率。', '显现波面'],
  ['回响', 'ECHO', '山的另一边，有人点亮了树。', '唤醒灯火'],
]
export const labels = chapters.map((x) => x[0])
export const num = (i) => String(i).padStart(2, '0')
export function menu(go) {
  const nav = document.querySelector('nav'),
    scale = document.querySelector('#scale')
  const buttons = chapters.map(([cn, en], i) => {
    const el = document.createElement('button')
    el.innerHTML = `<b>${num(i + 1)}</b><strong>${cn}</strong><small>${en}</small>`
    el.onclick = () => go(i)
    el.title = `${cn} · 按住${chapters[i][3]}  [${i + 1}]`
    nav.append(el)
    const tick = document.createElement('button')
    tick.setAttribute('aria-label', cn)
    tick.onclick = el.onclick
    scale.append(tick)
    return el
  })
  return (i) => {
    document.querySelector('#line').textContent = chapters[i][2]
    document.querySelector('#touchHint').textContent = '长按' + chapters[i][3] + '　/　拖动旋转'
    document.querySelector('#count').textContent = num(i + 1) + ' / 05'
    buttons.forEach((b, j) => {
      b.setAttribute('aria-pressed', i === j)
      scale.children[j].setAttribute('aria-pressed', i === j)
    })
    document.body.dataset.mode = i
  }
}
