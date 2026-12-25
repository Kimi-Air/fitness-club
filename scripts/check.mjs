import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import sharp from 'sharp'
const url=process.env.TEST_URL||pathToFileURL(resolve('健身部.html')).href
const catalog=JSON.parse(readFileSync('public/exercises.json','utf8'))
const moves=Object.entries(catalog).flatMap(([type,groups])=>Object.entries(groups).flatMap(([body,g])=>
  Object.entries(g).flatMap(([gear,x])=>x.map(m=>({...m,type,body,equipment:gear})))))
assert.ok(moves.length>=250,`Expected at least 250 exercises, found ${moves.length}`)
for(const key of ['id','name']){
  const values=moves.map(m=>m[key]?.trim())
  assert.ok(values.every(Boolean),'Empty exercise '+key)
  assert.equal(new Set(values).size,moves.length,'Duplicate exercise '+key)
}
const samples=new Map()
for (const m of moves) {
  const source=new URL(m.source)
  assert.ok(['http:','https:'].includes(source.protocol)&&source.hostname,m.name+' source')
  assert.equal(m.steps.length,3,m.name)
  assert.ok(m.cue&&m.muscle&&m.avoid&&m.seconds>0,m.name)
  const poster='/posters/'+m.id+'.webp'
  assert.equal(m.image,'/moves/'+m.id+'.webp',m.name)
  // Read headers one file at a time, without decoding a gallery of full-size images.
  const art=await sharp('public'+m.image).metadata()
  assert.ok(art.width>0&&art.height>0,m.name+' illustration')
  const meta=await sharp('public'+poster).metadata()
  assert.deepEqual([meta.width,meta.height],[1080,1920],m.name+' poster')
  // Exercise every occupied filter combination, prioritizing long labels on narrow screens.
  const key=[m.type,m.body,m.equipment].join('/')
  const score=m.name.length*2+m.gear.length+m.muscle.length
  if(!samples.has(key)||samples.get(key).score<score)samples.set(key,{score,move:m})
}
const aerobic=moves.filter(m=>m.type==='有氧')
const strength=moves.filter(m=>m.type==='无氧')
const chest=strength.filter(m=>m.body==='胸部')
const dumbbellChest=chest.filter(m=>m.equipment==='仅有哑铃')
const biceps=moves.filter(m=>m.muscle.includes('肱二头肌'))
console.log(moves.length,'unique exercises, source URLs, illustrations and posters checked')
mkdirSync('qa',{recursive:true})
async function check(engine){
  const safari=engine===webkit
  const browser=await engine.launch(safari?{}:{channel:'chrome'})
  const prefix=safari?'webkit-':''
  const errors=[]
  try {
    const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
      offline:url.startsWith('file:'),reducedMotion:safari?'reduce':'no-preference'})
    p.setDefaultTimeout(10000)
    p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
    p.on('requestfailed',r=>{if(!r.url().startsWith('data:'))errors.push('Request failed: '+r.url())})
    const button=name=>p.getByRole('button',{name,exact:typeof name==='string'})
    const click=name=>button(name).click()
    const visible=sel=>p.locator(sel).waitFor({state:'visible'})
    const snap=async name=>{
      await p.evaluate(async()=>{
        // Let the browser choose the matching <picture> source after resizing.
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        await document.fonts.ready
        await Promise.all([...document.images].filter(i=>{
          const r=i.getBoundingClientRect()
          return r.width&&r.top<innerHeight&&r.bottom>0
        }).map(i=>i.decode()))
        await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})))
      })
      await p.screenshot({path:'qa/'+prefix+name+'.png'})
    }
    const checkWidth=async selector=>{
      const overflow=await p.locator(selector).evaluateAll(nodes=>nodes.filter(el=>{
        const r=el.getBoundingClientRect()
        return r.width&&(r.x<-.5||r.right>innerWidth+.5||el.scrollWidth>el.clientWidth+1)
      }).map(n=>n.className+' '+n.textContent.slice(0,30)))
      assert.deepEqual(overflow,[],selector)
    }
    const targets=async (selector,min=44)=>{
      const issues=await p.locator(selector).evaluateAll((items,min)=>items.filter(el=>{
        const r=el.getBoundingClientRect()
        return r.width&&(r.width<min||r.height<min||r.top<0||r.bottom>innerHeight+.5||
          !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
      }).map(n=>n.getAttribute('aria-label')||n.textContent),min)
      assert.deepEqual(issues,[],selector)
    }
    const count=async n=>assert.equal(await p.locator('.collection:visible .row').count(),n)
    const close=async()=>{await click('返回');await p.locator('.details').waitFor({state:'detached'})}
    const sheetApply=()=>p.locator('.sheet .primary').click()
    await p.goto(url)
    await visible('.today')
    for(const [width,height] of [[320,568],[375,812],[430,932],[635,850],[768,1024],[912,760],[1440,940],[390,844]]){
      await p.setViewportSize({width,height})
      await snap('home-'+width)
      await checkWidth('body,.wrap,.row,.dock,.summary')
      await targets('.heading button,.summary button,.dock button')
      if(width===390||width===430)assert.ok(await p.evaluate(()=>
        document.querySelector('.rows').getBoundingClientRect().bottom<document.querySelector('nav').getBoundingClientRect().top))
      if(width===1440){
        await click('查看原地踏步');await snap('detail-1440');await close()
      }
    }
    for(const text of ['轻松有氧','核心练习','臀腿训练','全身唤醒']){
      await click('换一组')
      assert.equal((await p.locator('.routine h2').innerText()).trim(),text)
    }
    await click('开始训练')
    await visible('.workout')
    await snap('training')
    await click('暂停')
    const time=()=>p.locator('.workout time').innerText()
    const t=await time()
    await click('返回并暂停')
    await click('继续训练')
    assert.equal(await time(),t)
    await click('播放中文示范')
    await visible('.demo-screen video')
    await p.waitForFunction(()=>{
      const v=document.querySelector('.demo-screen video')
      return v&&!v.error&&!v.paused&&v.currentTime>.65&&v.readyState>=3
    })
    await click('关闭视频')
    await button('继续').waitFor()
    const frozen=await time()
    await p.waitForTimeout(1080)
    assert.equal(await time(),frozen)
    await click('调整计时')
    await snap('duration')
    await p.getByLabel('分钟',{exact:true}).fill('0')
    await p.getByLabel('秒钟',{exact:true}).fill('1')
    await click('开始计时')
    await button('重新计时').waitFor()
    assert.equal(await time(),'00:00')
    await click('完成，下一项')
    await visible('.reps')
    await snap('reps')
    await click('改用计时')
    await click('30 秒');await click('开始计时')
    await click('调整计时');await click('改回10 次')
    await visible('.reps')
    assert.equal(await p.locator('.practice h2').innerText(),'徒手深蹲')
    for(const [width,height] of [[320,568],[568,320],[390,844]]){
      await p.setViewportSize({width,height})
      await checkWidth('.workout,.practice,.controls')
      await targets('.controls button')
      assert.ok(await p.locator('.practice').evaluate(n=>n.scrollHeight<=n.clientHeight+1),'workout scroll '+width)
    }
    await click('返回并暂停')
    await click('查看徒手深蹲')
    await snap('detail-390')
    await click('收藏徒手深蹲')
    assert.equal(await p.locator('.poster,.details img[src*="/posters/"]').count(),0)
    assert.equal(await p.locator('.lesson-note p').innerText(),moves.find(m=>m.id==='squat').avoid)
    await visible('.details video')
    await click('放大视频')
    await snap('expanded-lesson')
    await click('缩小视频')
    await close()
    await snap('progress')
    await p.reload()
    await click('继续训练')
    assert.equal(await p.locator('.workout .toolbar span').innerText(),'动作 2 / 5')
    for(const name of ['徒手深蹲','靠墙俯卧撑','臀桥','前臂平板支撑']){
      assert.equal(await p.locator('.practice h2').innerText(),name)
      await click(name==='前臂平板支撑'?'完成训练':'完成，下一项')
    }
    await button('再练一轮').waitFor()
    await snap('complete')
    assert.equal(await p.locator('.checked').count(),5)
    await click('撤销完成徒手深蹲')
    await click('编辑');await click('移除徒手深蹲')
    assert.equal(await p.locator('.rows .row').count(),4)
    await click('撤销');await click('完成编辑')
    await click('标记完成徒手深蹲')
    await click('收藏');await count(1);await snap('favorites')
    await click('动作库')
    await count(moves.length)
    await snap('library')
    for(const width of [320,375,390,430,635,768,912,1440]){
      await p.setViewportSize({width,height:820})
      await checkWidth('.collection .row,.description,.row strong,.search')
    }
    await p.setViewportSize({width:390,height:844})
    await click('筛选');await click('有氧');await sheetApply();await count(aerobic.length)
    await click('筛选');await click('无氧');await sheetApply();await count(strength.length)
    await click('筛选');await click('胸部');await sheetApply();await count(chest.length)
    await click('筛选');await click('仅有哑铃');await snap('filter')
    await sheetApply();await count(dumbbellChest.length)
    await click('筛选');await click('重置');await click('取消');await count(dumbbellChest.length)
    await click('清除仅有哑铃');await count(chest.length)
    await click('筛选');await click('重置');await sheetApply()
    await p.getByRole('textbox').fill('肱二头肌')
    await count(biceps.length)
    await p.getByRole('textbox').fill('查不到此项目')
    await click('查看全部动作')
    await count(moves.length)
    await click('加入今日训练，开合跳')
    await click('今天')
    await click('继续训练')
    assert.equal(await p.locator('.practice h2').innerText(),'开合跳')
    await click('完成训练')
    await button('再练一轮').waitFor()
    await p.emulateMedia({colorScheme:'dark'})
    await snap('dark')
    await click('动作库')
    await p.setViewportSize({width:320,height:568})
    for(const {move:m} of samples.values()){
      await p.getByRole('textbox').fill(m.name)
      await click('查看'+m.name)
      await visible('.details')
      assert.equal(await p.locator('.details h2').innerText(),m.name)
      assert.equal(await p.locator('.steps li').count(),3)
      assert.equal(await p.locator('.cue p').innerText(),m.cue)
      assert.equal(await p.locator('.source-link').getAttribute('href'),m.source)
      await checkWidth('.details,.detail-body,.bar,.toolbar')
      await targets('.details .bar button,.details .toolbar button')
      await close()
    }
    await click('清空搜索')
    await click('今天')
    await click('编辑')
    await click('清空计划')
    await button('换一组').waitFor()
    await click('撤销')
    assert.equal(await p.locator('.rows .row').count(),6)
    await click('动作库')
    await click('查看哑铃弯举')
    await click(/^开始训练/)
    await visible('.reps')
    await click('完成训练')
    await button('再练一轮').waitFor()
    assert.equal(await p.locator('.checked').count(),7)
    await p.reload()
    assert.equal(await p.locator('.checked').count(),7)
    assert.deepEqual(errors,[])
    console.log(engine.name(),samples.size,'个分类样本、8 种屏幕、搜索筛选、收藏、倒计时、训练和进度恢复通过')
  } catch(e) {
    const p=browser.contexts()[0]?.pages()[0]
    if(p) await p.screenshot({path:'qa/failure-'+engine.name()+'.png'}).catch(()=>{})
    throw e
  } finally{await browser.close()}
}
await check(chromium)
if(process.env.WEBKIT==='1')await check(webkit)
