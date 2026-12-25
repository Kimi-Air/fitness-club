import {readFileSync, writeFileSync, existsSync, readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(readFileSync('data/'+name+'.json','utf8'))
const original=read('original')
const notes=readFileSync('data/original.md','utf8')
const references=new Map(notes.split('\n').filter(s=>s.startsWith('| ')&&s.includes('https://')).map(s=>[s.split('|')[1].trim(),s.match(/\]\((https?:[^)]+)\)/)[1]]))
const additions=['upper','lower','mixed','extra'].flatMap(read)
const published = existsSync('public/exercises.json')
  ? JSON.parse(readFileSync('public/exercises.json', 'utf8')) : original
const poses = new Map(Object.values(published).flatMap(groups =>
  Object.values(groups).flatMap(gear => Object.values(gear).flat().map(m => [m.id, m.character]))))
const sets = existsSync('art/sets') ? readdirSync('art/sets') : []
for(const file of sets.filter(f=>f.endsWith('.json')).sort()){
  const spec=JSON.parse(readFileSync('art/sets/'+file))
  for(const row of spec.items)poses.set(row.id,row.character)
}
const categories=['有氧','无氧'], parts=['全身','胸部','背部','肩部','手臂','核心','臀部','腿部'], levels=['有器械','仅有哑铃','无器械']
const entries=Object.entries(original).flatMap(([type,p])=>Object.entries(p).flatMap(([body,g])=>Object.entries(g).flatMap(([equipment,a])=>a.map(m=>({...m,type,body,equipment,source:references.get(m.name)}))))).concat(additions)
const ids=new Set(), names=new Set(), urls=new Set(), hosts=new Set()
const missing=[]
const catalog={}
const table=[]
for(const type of categories){
  catalog[type]={}
  for(const body of parts)for(const equipment of levels){
    const group=entries.filter(m=>m.type===type && m.body===body && m.equipment===equipment)
    if (!group.length) continue
    catalog[type][body]??={}
    catalog[type][body][equipment]=group.map(m=>{
      const {id,name,muscle,gear,level,dose,seconds,cue,steps,avoid,source}=m
      const image='/moves/'+id+'.webp',poster='/posters/'+id+'.webp'
      const character=poses.get(id)??m.character
      assert(!ids.has(id)&&!names.has(name)&&/^[a-z0-9-]+$/.test(id),id+' '+name)
      assert([muscle,gear,level,dose,cue,avoid,source,...steps].every(v=>v?.trim())&&steps.length===3&&seconds>0&&seconds<3600, name)
      assert(['入门','进阶'].includes(level)&&['吉伊卡哇','乌萨奇','小八'].includes(character),name)
      assert(m.image===image,name+' path mismatch')
      assert(equipment!=='仅有哑铃'||(gear.includes('哑铃')&&!/凳|椅|架/.test(gear)),name)
      assert(equipment!=='无器械'||/徒手|墙面|泳池/.test(gear),name)
      const u=new URL(source)
      assert(['https:','http:'].includes(u.protocol))
      const site=u.hostname.replace(/^www\./,'')
      if(!existsSync('public'+image))missing.push(id)
      ids.add(id);names.add(name);urls.add(source);hosts.add(site)
      table.push('| '+[name,type,body,equipment,gear,'['+site+']('+source+')'].join(' | ')+' |')
      return {id,name,muscle,gear,level,dose,seconds,cue,steps,avoid,character,image,poster,source}
    })
  }
}
assert.equal(ids.size,entries.length)
assert.equal(ids.size,256)
const counts=keys=>Object.fromEntries([...new Set(entries.map(e=>e[keys]))].map(k=>[k,entries.filter(e=>e[keys]===k).length]))
const summary={count:entries.length,type:counts('type'),body:counts('body'),equipment:counts('equipment'),level:counts('level'),sites:hosts.size,urls:urls.size}
console.log(summary,'missing art',missing)
writeFileSync('public/exercises.json',JSON.stringify(catalog,null,2)+'\n')
writeFileSync('data/counts.json',JSON.stringify(summary,null,2)+'\n')
const rules=`
## 本次收录口径

- 图鉴收录 ${ids.size} 个中文动作，包含 ${summary.type.有氧} 个有氧和 ${summary.type.无氧} 个无氧动作。条目共引用 ${urls.size} 个网页或资料链接。同一动作的通用别称用于搜索，不重复计数。不同器械、支撑方式、难度或发力重点的变式单列。
- 主要部位用于单选归类，肌群字段列出常见协同肌群。分组参考 [ACE 动作库](https://www.acefitness.org/resources/everyone/exercise-library/)、[StrengthLog 分肌群目录](https://www.strengthlog.com/exercise-directory/)、[Muscle & Strength 动作库](https://www.muscleandstrength.com/exercises) 和 [苏州市体育局力量练习](https://tiyuju.suzhou.gov.cn/szsports/lil/kxjs.shtml)。
- 「有器械」包含杠铃、固定器械、弹力带、单杠、训练凳、座椅和台阶等。只靠哑铃就可完成的动作归「仅有哑铃」。墙壁、平地和泳池视为场地，在动作里注明，泳池动作需要相应的游泳能力，请在[有救生员的泳池结伴练习](https://www.redcross.org/get-help/how-to-prepare-for-emergencies/types-of-emergencies/water-safety/swim-safety.html)。使用浮板的练习单列为「有器械」。
- 动作说明经中文改写，来自下方动作演示、动作变式或同类练法资料。计时、难度和建议量由本图鉴设置，方便体验。插图为 Q 版动作示意，手腕朝向、器械比例、关节角度等请参考文字与对应原始资料。新接触的高负荷、跳跃和水上动作请先由合格人员指导。
- 通用资料还包括 [ACSM 抗阻训练建议](https://acsm.org/resistance-training-guidelines-update-2026/)、[国家体育总局弹力带示范](https://www.sport.gov.cn/n20001280/n20001265/n20066978/c24127611/content.html)、[NHS 居家力量练习](https://www.nhs.uk/live-well/exercise/strength-exercises/)及[美国心脏协会家庭循环训练](https://www.heart.org/en/healthy-living/exercise-and-physical-activity/getting-active/create-a-circuit-home-workout)。

## 逐项教学参考

| 动作 | 类型 | 主要部位 | 分类 | 所需器械或场地 | 教学资料 |
| --- | --- | --- | --- | --- | --- |
`
writeFileSync('SOURCES.md',notes.split('## 每项动作')[0].trim()+'\n'+rules+table.join('\n')+'\n')
