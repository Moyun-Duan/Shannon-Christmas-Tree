import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
const read = (file) => readFileSync(file, 'utf8')
const result = await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  minify: true,
  format: 'iife',
  target: 'es2020',
  loader: { '.png': 'dataurl' },
  legalComments: 'none',
})
const font = (family, name, weight) =>
  `@font-face{font-family:${family};font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync('node_modules/@fontsource/' + name + '/files/' + name + '-latin-' + weight + '-normal.woff2').toString('base64')}) format('woff2')}`
const faces =
  font('IBM', 'ibm-plex-mono', 500) + font('Space', 'space-grotesk', 700) + read('src/art/chinese.css')
const license = [
  'three',
  '@fontsource/ibm-plex-mono',
  '@fontsource/space-grotesk',
  '@fontsource-variable/noto-sans-sc',
]
  .map((name) => read('node_modules/' + name + '/LICENSE'))
  .join('\n')
const html = read('src/page.html')
  .replace('/*STYLE*/', () => faces + read('src/style.css'))
  .replace('/*SCRIPT*/', () => result.outputFiles[0].text.replaceAll('</script', '<\\/script'))
writeFileSync('index.html', html + '\n<!--\n' + license + '\n-->\n')
console.log('index.html', Math.round(html.length / 1024), 'KiB')
