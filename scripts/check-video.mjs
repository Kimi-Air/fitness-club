import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile, mkdir } from 'node:fs/promises'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { createPhoneServer } from './phone.mjs'

const root = new URL('../', import.meta.url)
const useMasters = existsSync(new URL('视频教学/视频索引.json', root))
const samples = [
  { id: 'jumping-jack', name: '开合跳', group: '有氧/全身', width: 320, height: 568 },
  { id: 'bench-press', name: '杠铃卧推', group: '无氧/胸部', width: 390, height: 844 },
].map(m => {
  const filename = m.name + '-成年男性3D示范-中文讲解.mp4'
  return { ...m, filename, file: new URL(useMasters ? '视频教学/' + m.group + '/' + filename : 'web-videos/' + m.id + '.mp4', root),
    route: 'videos/' + m.id + '.mp4' }
})

async function checkHttp(url) {
  for (const { file, route } of samples) {
    const bytes = await readFile(file)
    const n = bytes.length
    const head = await fetch(url + route, { method: 'HEAD' })
    assert.equal(head.status, 200)
    assert.equal(head.headers.get('content-type'), 'video/mp4')
    assert.equal(head.headers.get('content-length'), String(n))
    assert.equal(head.headers.get('accept-ranges'), 'bytes')
    assert.equal(head.headers.get('content-encoding'), null)
    assert.equal((await head.arrayBuffer()).byteLength, 0)
    for (const [range, start, end] of [
      ['0-31', 0, 31], ['-12', n - 12, n - 1], [n - 7 + '-', n - 7, n - 1],
      [n - 5 + '-' + (n + 99), n - 5, n - 1],
    ]) {
      const res = await fetch(url + route, { headers: { range: 'bytes=' + range } })
      assert.equal(res.status, 206)
      assert.equal(res.headers.get('content-range'), 'bytes ' + start + '-' + end + '/' + n)
      assert.equal(res.headers.get('content-length'), String(end - start + 1))
      assert.equal(res.headers.get('content-encoding'), null)
      assert.deepEqual(Buffer.from(await res.arrayBuffer()), bytes.subarray(start, end + 1))
    }
    for (const range of [n + '-', '-0', '8-2', '-', '0-1,3-4']) {
      const res = await fetch(url + route, { headers: { range: 'bytes=' + range } })
      assert.equal(res.status, 416)
      assert.equal(res.headers.get('content-range'), 'bytes */' + n)
      await res.arrayBuffer()
    }
  }
  for (const bad of ['unknown.mp4', 'jumping-jack.mp4.bak', '%2e%2e%2findex.html', 'nested/jumping-jack.mp4']) {
    assert.equal((await fetch(url + 'videos/' + bad)).status, 404)
  }
  assert.equal((await fetch(url + samples[0].route, { method: 'POST' })).status, 405)
  console.log('HTTP HEAD, byte ranges, invalid ranges, route and method restrictions passed')
}

async function checkLayout(page) {
  const errors = await page.locator('.mini-player').evaluate(dialog => {
    const errors = []
    if (dialog.scrollWidth > dialog.clientWidth || dialog.scrollHeight > dialog.clientHeight) errors.push('overflow')
    const targets = [...dialog.querySelectorAll('button, a')]
    for (const target of targets) {
      const r = target.getBoundingClientRect()
      if (r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight ||
          r.width < 44 || r.height < 44 || !target.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2))) {
        errors.push(target.outerHTML.slice(0, 120))
      }
    }
    return errors
  })
  assert.deepEqual(errors, [], 'Player controls must fit and receive taps at ' + JSON.stringify(page.viewportSize()))
}

async function checkPlayback(browser, url) {
  const offline = url.startsWith('file:')
  const mode = offline ? 'file' : 'http'
  const page = await browser.newPage({ isMobile: true, hasTouch: true, offline, acceptDownloads: true,
    viewport: { width: 320, height: 568 } })
  const errors = []
  const button = name => page.getByRole('button', { name, exact: true })
  page.setDefaultTimeout(15000)
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', r => {
    if (offline && /^https?:/.test(r.url())) errors.push('Offline network request ' + r.url())
  })
  try {
    await page.goto(url)
    await button('动作库').tap()
    for (const { id, name, file, filename, route, width, height } of samples) {
      await page.setViewportSize({ width, height })
      await button('查看' + name).tap()
      const video = page.locator('.details .mini-player video')
      await video.waitFor()
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return v.error || (!v.paused && v.currentTime > .55 && v.getVideoPlaybackQuality().totalVideoFrames > 2)
      })
      const state = await video.evaluate(v => ({
        src: v.currentSrc, error: v.error?.message, controls: v.controls, inline: v.playsInline,
        width: v.videoWidth, height: v.videoHeight, duration: v.duration, muted: v.muted,
        audioBytes: v.webkitAudioDecodedByteCount,
      }))
      assert.ok(!state.error, JSON.stringify(state))
      assert.equal(state.src, offline ? file.href : url + route)
      assert.ok(!state.controls && state.inline && state.muted)
      assert.equal(await page.locator('dialog[open]').count(),1)
      assert.equal(await page.locator('.poster,.demo-player,.details img[src*="posters"]').count(),0)
      assert.ok(await video.evaluate(v=>v.loop&&v.clientWidth<innerWidth/2))
      await checkLayout(page)
      await button('暂停示范').tap()
      await page.waitForFunction(()=>document.querySelector('video').paused)
      await button('播放中文示范').tap()
      await page.waitForFunction(()=>!document.querySelector('video').paused)
      await button('从头听中文讲解').tap()
      await page.waitForFunction(()=>{
        const v=document.querySelector('video')
        return !v.paused&&!v.seeking&&!v.muted&&!v.loop&&v.currentTime>.1&&v.currentTime<2
      })
      await button('静音').tap()
      await page.waitForFunction(()=>document.querySelector('video').muted)
      await page.screenshot({path:fileURLToPath(new URL('qa/mini-'+mode+'-'+id+'.png',root))})
      const element = await video.elementHandle()
      await button('放大视频').tap()
      assert.equal(await page.locator('dialog[open]').count(),1)
      assert.ok(await element.evaluate(v=>v.controls && v.isConnected && !v.paused))
      await page.locator('.mini-tools').scrollIntoViewIfNeeded()
      assert.deepEqual([state.width, state.height], [1080, 1920])
      assert.ok(Math.abs(state.duration - 10) < .1)
      if (state.audioBytes !== undefined) assert.ok(state.audioBytes > 0)
      await checkLayout(page)
      await page.screenshot({ path: fileURLToPath(new URL('qa/video-' + mode + '-' + id + '.png', root)) })
      const download = page.getByRole('link', { name: '下载视频' })
      assert.equal(await download.getAttribute('download'), filename)
      assert.equal(await download.evaluate(a => a.href), state.src)
      if (!offline) {
        const [saved] = await Promise.all([page.waitForEvent('download'), download.tap()])
        assert.equal(saved.suggestedFilename(), filename)
        assert.deepEqual(await readFile(await saved.path()), await readFile(file))
        await saved.delete()
      }

      // Seek near the end, then verify a user tap actually restarts decoded playback.
      await video.evaluate(v => { v.pause(); v.currentTime = 8 })
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return !v.seeking && v.currentTime >= 7.9
      })
      await button('缩小视频').tap()
      assert.ok(await element.evaluate(v=>v.isConnected && !v.controls && v.paused && v.currentTime>=7.9))
      await button('从头听中文讲解').tap()
      await page.waitForFunction(() => {
        const v = document.querySelector('video')
        return !v.paused && !v.seeking && v.currentTime > .25 && v.currentTime < 2
      })
      if (width === 320) {
        await page.setViewportSize({ width: height, height: width })
        await page.locator('.mini-player').evaluate(el=>el.scrollIntoView({block:'center'}))
        await checkLayout(page)
        await button('返回').tap()
      } else {
        await page.keyboard.press('Escape')
      }
      await video.waitFor({ state: 'detached' })
      assert.ok(await element.evaluate(v => v.paused))
      await element.dispose()
      await page.locator('.details').waitFor({ state: 'detached' })
      console.log(mode, name, width + '×' + height, 'playback, layout, seek, replay and close passed')
    }
    assert.deepEqual(errors, [])
  } finally {
    await page.close()
  }
}

// Bind only a temporary loopback socket. Leave the phone preview and its QR code alone.
const server = createPhoneServer().listen(0, '127.0.0.1')
await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port + '/'
let browser
try {
  await checkHttp(url)
  await mkdir(new URL('qa/', root), { recursive: true })
  browser = await chromium.launch({ channel: 'chrome' })
  await checkPlayback(browser, url)
  await checkPlayback(browser, new URL('健身部.html', root).href)
} finally {
  await browser?.close()
  server.close()
  server.closeAllConnections()
}
