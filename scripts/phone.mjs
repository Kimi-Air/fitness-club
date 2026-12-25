import { createServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { constants, existsSync, readFileSync } from 'node:fs'
import { open, realpath } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import { createGzip } from 'node:zlib'
import QRCode from 'qrcode'

const privateLan = ip => /^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(ip)
const lan = Object.entries(networkInterfaces())
  .filter(([name])=>/^(en\d+|eth\d+|wl.*|Wi-Fi|Ethernet)$/.test(name))
  .flatMap(([,list])=>list).find(x=>x.family==='IPv4'&&!x.internal&&privateLan(x.address))
const port = Number(process.env.PORT||4198)
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const videoRoot = fileURLToPath(new URL('../视频教学/', import.meta.url))
// The request only selects an existing catalog key. Never join a URL to the video directory.
const useMasters = existsSync(join(videoRoot, '视频索引.json'))
const videos = new Map()
const catalog = JSON.parse(readFileSync(join(dist, 'exercises.json'), 'utf8'))
for (const [type, groups] of Object.entries(catalog)) {
  for (const [body, equipment] of Object.entries(groups)) {
    for (const { id, name } of Object.values(equipment).flat()) {
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) continue
      if ([type, body, name].some(s => !s || s === '.' || s === '..' || /[\/\\\0]/.test(s))) continue
      const video = useMasters
        ? join(videoRoot, type, body, name + '-成年男性3D示范-中文讲解.mp4')
        : join(dist, 'videos', id + '.mp4')
      videos.set('/videos/' + id + '.mp4', video)
    }
  }
}
const staticFiles = new Set([
  '/index.html', '/exercises.json', '/hero.webp', '/countryside.webp',
  '/fonts/title.ttf', '/fonts/rounded.ttf', '/fonts/OFL.txt',
])
const bundle = /^\/assets\/[\w-]+-[\w-]{8}\.(?:js|css)$/
const artwork = /^\/(?:moves|posters)\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.ttf': 'font/ttf',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
}

function byteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(value)
  if (!match || (!match[1] && !match[2])) return null
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
  const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
  return start <= end ? { start, end } : null
}

async function handle(req, res) {
  const ip = req.socket.remoteAddress
  if (ip !== '127.0.0.1' && !privateLan(ip)) return res.writeHead(403).end()
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
  }

  // Check the original request path before any decoding or dot-segment folding.
  const raw = req.url.split('?', 1)[0]
  const route = raw === '/' ? '/index.html' : raw
  const hashed = bundle.test(route)
  const video = videos.get(route)
  if (!video && !hashed && !staticFiles.has(route) && !artwork.test(route)) return res.writeHead(404).end()

  let file
  try {
    const path = video || join(dist, route)
    if (await realpath(path) !== path) return res.writeHead(404).end()
    file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW)
    const stat = await file.stat()
    if (!stat.isFile()) return res.writeHead(404).end()

    // Only Vite bundles have content hashes. Revalidate other URLs after a rebuild.
    const tag = 'W/"' + [stat.ino, stat.size, stat.mtimeMs].join('-') + '"'
    const headers = {
      'Content-Type': types[extname(path)],
      'Cache-Control': hashed ? 'private, max-age=31536000, immutable' : 'private, no-cache',
      'ETag': tag,
      'Vary': 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    }
    if (video) headers['Accept-Ranges'] = 'bytes'
    const cached = req.headers['if-none-match']?.split(',').some(t => t.trim() === tag || t.trim() === '*')
    if (cached) return res.writeHead(304, headers).end()

    // A weak validator cannot satisfy If-Range. In that case send the entire representation.
    let range
    if (video && req.headers.range !== undefined && !req.headers['if-range']) {
      range = byteRange(req.headers.range, stat.size)
      if (!range) return res.writeHead(416, { ...headers, 'Content-Range': 'bytes */' + stat.size }).end()
      headers['Content-Range'] = 'bytes ' + range.start + '-' + range.end + '/' + stat.size
    }
    const gzip = !video && stat.size > 1024 && !route.endsWith('.webp')
      && req.headers['accept-encoding']?.split(',').some(t => t.trim() === 'gzip')
    if (gzip) headers['Content-Encoding'] = 'gzip'
    else headers['Content-Length'] = range ? range.end - range.start + 1 : stat.size
    res.writeHead(range ? 206 : 200, headers)
    if (req.method === 'HEAD') return res.end()
    const stream = file.createReadStream(range)
    if (gzip) await pipeline(stream, createGzip(), res)
    else await pipeline(stream, res)
  } catch {
    if (!res.headersSent) res.writeHead(404, { 'Cache-Control': 'no-store' }).end()
    else res.destroy()
  } finally {
    await file?.close()
  }
}

export function createPhoneServer() {
  return createServer(handle)
}

function serve(address) {
  const server=createPhoneServer()
  server.listen(port,address,async()=>{
    const url='http://'+address+':'+port+'/'
    console.log(url)
    if(address!=='127.0.0.1')await QRCode.toFile('手机预览.png',url,{width:340,margin:3,color:{dark:'#402f2b',light:'#ffffff'}})
  })
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  serve('127.0.0.1')
  if (lan) serve(lan.address)
}
