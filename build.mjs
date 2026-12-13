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
  legalComments: 'none',
})
const html = read('src/page.html')
  .replace('/*STYLE*/', () => read('src/style.css'))
  .replace('/*SCRIPT*/', () => result.outputFiles[0].text.replaceAll('</script', '<\\/script'))
writeFileSync('index.html', html + '\n<!--\n' + read('node_modules/three/LICENSE') + '\n-->\n')
console.log('index.html', Math.round(html.length / 1024), 'KiB')
