import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const url=process.env.TEST_URL || pathToFileURL(resolve('健身部.html')).href
const moves=Object.values(JSON.parse(readFileSync('public/exercises.json'))).flatMap(x=>Object.values(x).flatMap(y=>Object.values(y).flat()))
const bench=moves.find(m=>m.id==='bench-press')
for(const engine of [chromium,webkit]){
 const browser=await engine.launch(engine===chromium?{channel:'chrome'}:{})
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,offline:url.startsWith('file:'),reducedMotion:'reduce'})
  const errors=[], requests=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url()); if(r.url().startsWith('http'))requests.push(r.url())})
  p.setDefaultTimeout(6500)
  const click=name=>p.getByRole('button',{name,exact:typeof name==='string'}).click()
  const count=()=>p.locator('.collection:visible .row').count()
  const shot=async name=>{
    if(engine!==chromium)return
    await p.evaluate(async()=>{
      await document.fonts.ready
      for(const img of document.images){
        const r=img.getBoundingClientRect()
        if(r.width&&r.bottom>0&&r.top<innerHeight)await img.decode()
      }
    })
    await p.screenshot({path:'qa/'+name+'.png'})
  }
  await p.goto(url)
  await p.waitForSelector('.today')
  await shot('mobile')
  if(url.startsWith('http')){
    await p.waitForLoadState('networkidle')
    assert.ok(requests.filter(s=>s.includes('/moves/')).length<moves.length/2)
    assert.equal(requests.filter(s=>s.includes('/posters/')).length,0)
    console.log(engine.name(),'first visit downloads',requests.filter(s=>s.includes('/moves/')).length,'illustrations and 0 posters')
  }
  await click('动作库')
  assert.equal(await count(),moves.length)
  await click('筛选')
  await p.locator('.sheet summary').click()
  await shot('specific-equipment')
  const extra=await p.locator('.sheet details button').allTextContents()
  assert.equal(extra.length,9)
  for(const gear of extra){
    await click(gear)
    assert.ok(await p.locator('.sheet .primary').isEnabled(),gear)
  }
  await click('弹力带')
  await p.locator('.sheet .primary').click()
  assert.equal(await count(),moves.filter(m=>m.gear.includes('弹力带')).length)
  await click('筛选');await click('入门')
  await p.locator('.sheet .primary').click()
  assert.equal(await count(),moves.filter(m=>m.gear.includes('弹力带')&&m.level==='入门').length)
  await shot('bands')
  await click('清除弹力带');await click('清除入门')
  for(const query of ['杠铃深蹲','杠铃硬拉','哑铃推肩','倒蹬','箭步蹲','徒手 腹肌','游泳','胸肌','腹部','山羊挺身','哑铃卧推','RDL','杠铃卧推']){
    await p.getByRole('textbox').fill(query)
    assert.ok(await count()>0,query)
    if(query==='徒手 腹肌'){
      assert.ok((await p.locator('.description small').allTextContents()).every(s=>s.includes('无器械')))
      await shot('search')
    }
  }
  assert.equal(await p.locator('.description strong').first().innerText(),bench.name)
  await click('查看杠铃卧推')
  assert.equal(await p.locator('.source-link').getAttribute('href'),bench.source)
  await shot('move')
  await p.locator('.source-link').scrollIntoViewIfNeeded()
  await shot('move-source')
  assert.equal(await p.locator('.details .steps li').count(),3)
  assert.equal(await p.locator('.lesson-note p').innerText(),bench.avoid)
  assert.equal(await p.locator('.details .cue strong').innerText(),bench.muscle)
  await p.locator('.lesson-art img').click()
  assert.equal(await p.locator('dialog[open]').count(),1)
  assert.equal(await p.locator('.details .mini-player video').count(),1)
  assert.equal(requests.filter(s=>s.includes('/posters/')).length,0)
  await click('放大视频')
  await shot('inline-player')
  await click('缩小视频')
  await click('返回')
  await click('清空搜索')
  await click('筛选')
  for(let width=320;width<=451;width+=2){
    await p.setViewportSize({width,height:800})
    const ok=await p.evaluate(()=>{
      const rows=[...document.querySelectorAll('.search,.sheet,.sheet .options')]
      return rows.every(row=>row.scrollWidth<=row.clientWidth+1 && row.getBoundingClientRect().right<=innerWidth+1)
    })
    assert.ok(ok,'filters overflow at '+width)
  }
  assert.deepEqual(errors,[])
  console.log(engine.name(),'9 equipment options, difficulty, 13 queries, source, inline video and filter widths passed')
 }finally{await browser.close()}
}
