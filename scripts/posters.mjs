import { mkdir, readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Dumbbell, Heart, Lightbulb, Sparkles } from 'lucide-react'
import { chromium } from 'playwright'
import sharp from 'sharp'

const root = new URL('../public/', import.meta.url)
const read = path => readFile(new URL(path, root))
const font = (await read('fonts/title.ttf')).toString('base64')
const catalog = JSON.parse(await read('exercises.json'))
const moves = Object.entries(catalog).flatMap(([type, parts]) =>
  Object.entries(parts).flatMap(([part, groups]) =>
    Object.entries(groups).flatMap(([equipment, list]) =>
      list.map(move => ({ ...move, type, part, equipment }))
    )
  )
)
const icon = (shape, size, fill='none') =>
  renderToStaticMarkup(createElement(shape, {size, fill, strokeWidth: 2.1}))
const format = n => String(n).padStart(3, '0')
const esc = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const outline = Array.from({length:24}, (_,i) => {
  const angle = i * Math.PI / 12
  return `${Math.cos(angle)*3.5}px ${Math.sin(angle)*3.5}px 0 white`
}).join(',')

const css = `
@font-face {
  font-family: Club;
  font-weight:900;
  src: url('data:font/ttf;base64,${font}') format('truetype');
}
* {box-sizing:border-box; margin:0; padding:0}
body {
  color:#402f2b; background:var(--sky);
  font:500 19px/1.5 'PingFang SC','Noto Sans SC','Microsoft YaHei',sans-serif;
  white-space:nowrap;
}
header {height:493px; padding:19px 27px 0; text-align:center}
nav, nav b, h2, li, .bar, .dose, footer {display:flex; align-items:center}
nav, .bar {justify-content:space-between}
nav b {
  font:900 19px/1.4 Club,'PingFang SC',sans-serif; letter-spacing:1px; gap:8px;
  -webkit-text-stroke:4px #fff; paint-order:stroke fill
}
nav svg {transform:rotate(12deg)}
nav span {font:750 16px ui-rounded,system-ui,sans-serif; letter-spacing:1px}
nav span small {color:#75645f; font-weight:600}
h1 {
  font-size:41px; font-weight:800; line-height:51px; letter-spacing:1.5px;
  margin:9px 0 7px; text-shadow:${outline}; filter:drop-shadow(0 2.5px 0 #613b2a25)
}
.crumb {font-size:17px; font-weight:600; display:flex; justify-content:center; gap:15px}
.crumb span+span::before {content:""; display:inline-block; vertical-align:3px; margin-right:15px;
  width:5px; height:5px; border-radius:50%; background:#926851}
img {display:block; width:438px; height:328.5px; margin:9px auto 0; object-fit:contain}
main {height:467px; background:#fffcf6; border-radius:32px 32px 0 0; padding:25px 28px 0}
h2 {font-size:22px; line-height:1.45; font-weight:750; gap:9px}
h2 span {background:linear-gradient(transparent 65%,#ffdf84 65%,#ffdf84 91%,transparent 91%)}
h2 strong {min-width:0; font-size:17px; font-weight:600; color:#82563b; margin-left:4px}
.cue {margin-top:9px; font-size:21px; line-height:31.5px; font-weight:600}
.bar {gap:12px; margin:21px 0 9px; padding-top:18px; border-top:2px dashed #eadccc}
.bar h2 span {background:linear-gradient(transparent 65%,#ade2ff 65%,#ade2ff 91%,transparent 91%)}
.dose {min-width:0; gap:7px; font-size:16px; color:#67504a}
.dose b {color:#402f2b; font-size:1.125em; font-weight:700}
li {list-style:none; height:46px; gap:12px}
li span {min-width:0}
li b {
  flex:0 0 28px; height:28px; text-align:center; font:750 17px/26px ui-rounded,system-ui,sans-serif;
  border:1.5px solid #402f2b; border-radius:50%; background:#ffdc7a
}
aside {margin-top:16px; background:#ffeae7; padding:11px 16px 12px; border-radius:15px}
aside h2 {font-size:17px; gap:6px; color:#943b3f}
aside p {margin-top:4px; font-size:18px; line-height:27px}
footer {color:#806a61; font-size:14px; justify-content:center; margin-top:19px; gap:6px}
`

async function layout(m, index, art) {
  // Continue the pastel illustration background behind the title.
  const rgb = await sharp(art).extract({left:0,top:0,width:10,height:10})
    .resize(1,1).removeAlpha().raw().toBuffer()
  const gear = m.gear === '徒手' || m.gear === m.name ? '' : ` · ${esc(m.gear)}`
  const dose = m.dose.replace(/^每侧 (.+)$/, '$1/侧')
  return `<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><style>${css}</style>
    <body style="--sky:rgb(${[...rgb]})">
      <header>
        <nav>
          <b>${icon(Dumbbell, 24, '#ffda70')}吉伊卡哇健身部</b>
          <span>${format(index+1)} <small>/ ${format(moves.length)}</small></span>
        </nav>
        <h1>${esc(m.name)}</h1>
        <div class="crumb"><span>${esc(m.type)}</span><span>${esc(m.part)}</span><span>${esc(m.equipment)}</span></div>
        <img src="data:image/webp;base64,${art.toString('base64')}" />
      </header>
      <main>
        <h2>${icon(Sparkles,24,'#ffda70')}<span>发力重点</span><strong>${esc(m.muscle)}</strong></h2>
        <p class="cue">${esc(m.cue)}</p>
        <div class="bar">
          <h2><span>动作分解</span></h2>
          <div class="dose">${esc(m.level)}${gear} · 每组 <b>${esc(dose)}</b></div>
        </div>
        <ol>${m.steps.map((step,i)=>`<li><b>${i+1}</b><span>${esc(step)}</span></li>`).join('')}</ol>
        <aside><h2>${icon(Lightbulb,20,'#ffd6a5')}易错提醒</h2><p>${esc(m.avoid)}</p></aside>
        <footer>${icon(Heart,15,'#ff929a')}${esc(m.character)}的动作仅作示意，练习时请量力而行</footer>
      </main>
    </body></html>`
}

// Measure in Chrome after fonts load. The fixed line boxes keep the artwork,
// section headings and list markers aligned even on the longest cards.
async function fitPoster() {
  await Promise.all([document.fonts.ready, document.images[0].decode()])
  const limits = {
    h1: 26, 'h2 strong': 13, '.dose': 12, '.cue': 15, 'li span': 15, 'aside p': 14,
  }
  for (const [selector, min] of Object.entries(limits)) {
    for (const el of document.querySelectorAll(selector)) {
      let size = parseFloat(getComputedStyle(el).fontSize)
      while (el.scrollWidth > el.clientWidth && size > min) {
        size = Math.max(min, size - 0.5)
        el.style.fontSize = size + 'px'
      }
      if (el.scrollWidth > el.clientWidth) return 'Text too long: ' + el.textContent
    }
  }
  if (document.body.scrollWidth > innerWidth) return 'Horizontal overflow'
  if (document.images[0].getBoundingClientRect().bottom > document.querySelector('main').offsetTop)
    return 'Artwork overlaps text'
  if (document.querySelector('footer').getBoundingClientRect().bottom > innerHeight - 10)
    return 'Footer outside safe area'
}

// npm run posters                      -> regenerate the whole catalogue
// npm run posters -- plank bench-press -> re-render just those IDs, retaining their catalogue numbers
const ids = new Set(process.argv.slice(2).flatMap(arg => arg.split(',')).filter(Boolean))
const tasks = [...moves.entries()].filter(([,m]) => !ids.size || ids.has(m.id))
const unknown = [...ids].filter(id => !moves.some(m => m.id === id))
if (unknown.length) throw new Error('Unknown exercise IDs: ' + unknown.join(', '))
const dir = new URL('posters/', root)
await mkdir(dir, { recursive:true })
const missing = []
const failed = []
let exported = 0
const queue = tasks.values()
const browser = await chromium.launch({channel:'chrome'})
async function renderBatch() {
  const page = await browser.newPage({viewport:{width:540,height:960},deviceScaleFactor:2})
  for (const [i, m] of queue) {
    try {
      const art = await read(m.image.slice(1)).catch(error => {
        if (error.code !== 'ENOENT') throw error
      })
      if (!art) {
        missing.push(m.id)
        continue
      }
      await page.setContent(await layout(m, i, art))
      const error = await page.evaluate(fitPoster)
      if (error) throw new Error(error)
      await sharp(await page.screenshot()).webp({quality:80,smartSubsample:true})
        .toFile(fileURLToPath(new URL(`${m.id}.webp`,dir)))
      exported++
      if (exported % 32 === 0) console.log(`Rendered ${exported}/${tasks.length}…`)
    } catch (error) {
      failed.push(m.id)
      console.error(`${m.id}: ${error.message}`)
    }
  }
}
try {
  await Promise.all(Array.from({length: Math.min(3, tasks.length)}, renderBatch))
} finally {
  await browser.close()
}
console.log(`Exported ${exported}/${tasks.length} teaching posters (1080 × 1920).`)
if (missing.length) console.warn(`Missing illustrations (${missing.length}):`, missing.join(', '))
if (failed.length) console.error('Failed posters:', failed.join(', '))
if (missing.length || failed.length) process.exitCode = 1
