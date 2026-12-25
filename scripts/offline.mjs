import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Script } from 'node:vm'

const root = fileURLToPath(new URL('../', import.meta.url))
const asset = path => join(root, 'public', path)
const data = (path, mime) => 'data:' + mime + ';base64,' + readFileSync(asset(path), 'base64')
const dist = path => readFileSync(join(root, 'dist', path), 'utf8')

const media = { '/countryside.webp': data('countryside.webp', 'image/webp'), '/hero.webp': data('hero.webp', 'image/webp') }
for (const folder of ['moves', 'posters']) {
  for (const file of readdirSync(asset(folder), { recursive: true }).sort()) {
    if (!/\.webp$/i.test(file)) continue
    const path = folder + '/' + file.replaceAll(sep, '/')
    media['/' + path] = data(path, 'image/webp')
  }
}

// Vite writes one entry script in the head. Run it after #root exists, with
// its own scope and strict mode, so file:// never has to load an ES module.
let html = dist('index.html')
const entry = html.match(/<script\b[^>]*\bsrc="([^"]+)"[^>]*>\s*<\/script>/i)
if (!entry) throw new Error('Missing Vite entry script')
html = html.replace(entry[0], '')
if (/<script\b[^>]*\bsrc=|rel="modulepreload"/i.test(html)) {
  throw new Error('The offline page requires a single bundled JS entry')
}

const license = readFileSync(asset('fonts/OFL.txt'), 'utf8').replaceAll('*/', '* /')
const font = data('fonts/title.ttf', 'font/ttf')
html = html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/gi, (_, href) => {
  const css = dist(href).replace(/url\(\s*(['"]?)([^)"']+)\1\s*\)/gi, (original, quote, url) => {
    if (url.startsWith('data:') || url.startsWith('#')) return original
    if (/^(?:\/|(?:\.{1,2}\/)*)fonts\/title\.ttf$/.test(url)) return 'url("' + font + '")'
    if (url.endsWith("fonts/rounded.ttf")) return 'url("' + data("fonts/rounded.ttf","font/ttf") + '")'
    throw new Error('Unbundled CSS resource: ' + url)
  })
  return '<style>\n' + ('/*!\n' + license + '\n*/\n' + css).replace(/<(?=\/style)/gi, '\\3c ') + '\n</style>'
})

// Escape HTML raw-text delimiters without changing string values in JS.
const images = JSON.stringify(media).replaceAll('<', '\\u003c')
const code = dist(entry[1]).replace(/<(?=\/?script|!--)/gi, '\\x3c')
const main = '(() => {\n"use strict";\n' + code + '\n})();'
new Script(main) // Syntax check only. Unresolved module imports must fail the build.
html = html.replace('</body>', () =>
  '<script>window.__media=' + images + '</script>\n<script>' + main + '</script>\n</body>'
)

writeFileSync(join(root, '健身部.html'), html)
console.log('健身部.html · 已内嵌 ' + Object.keys(media).length + ' 张图片与标题字体')
