import { useEffect, useState } from 'react'
import palette from './palette.json'

type Entry = {
  id: string; name: string; muscle: string; gear: string; level: string
  dose: string; seconds: number; cue: string; steps: string[]; avoid: string
  character: string; image: string; poster: string; source: string
}
export type Move = Entry & { type: string; body: string; equipment: string }
declare const __EXERCISES__: Record<string, Record<string, Record<string, Entry[]>>>
declare global { interface Window { __media?: Record<string, string> } }

export const media = (path: string) => window.__media?.[path] ?? '.' + path
export const tint = (id:string) => (palette as Record<string,string>)[id] || 'transparent'
export const modes = ['全部', '有氧', '无氧']
export const bodies = ['不限', '全身', '胸部', '背部', '肩部', '手臂', '核心', '臀部', '腿部']
export const equipment = ['不限', '有器械', '仅有哑铃', '无器械']
export const levels = ['不限', '入门', '进阶']

const specificGear: Record<string,RegExp> = {
  '杠铃':/杠铃|六角杠|曲杆/, '弹力带':/弹力带/, '绳索':/龙门架|绳索|滑轮|低位划船机/,
  '单杠':/单杠/, '训练凳':/凳|卧推架/, '固定器械':/机|蝴蝶|罗马椅|斜板腿举/,
  '壶铃':/壶铃/, '踏箱':/跳箱|踏箱|踏台/, '座椅':/座椅/,
}
export const gearOptions = Object.keys(specificGear)
export const matchesGear = (m: Move, gear: string) =>
  gear===equipment[0] || gear===m.equipment || !!specificGear[gear]?.test(m.gear)

// The JSON remains grouped. The gallery alternates poses and characters.
const order = [
  'jumping-jack','dumbbell-curl','squat','plank','pull-up','row-erg','hip-thrust','bench-press',
  'dead-bug','swing','bird-dog','lateral-raise','deadlift','push-up','mountain-climber','cycling',
  'jog','jump-rope','goblet-squat','glute-bridge','lat-pulldown','hammer-curl','face-pull',
  'crunch','barbell-squat','brisk-walk','dumbbell-row','burpee','band-walk','floor-press',
]
const allMoves: Move[] = Object.entries(__EXERCISES__).flatMap(([type, parts]) =>
  Object.entries(parts).flatMap(([body, groups]) =>
    Object.entries(groups).flatMap(([equipment, items]) =>
      items.map(item => ({...item, type, body, equipment}))
    )
  )
)
const queues = bodies.slice(1).map(body=>allMoves.filter(m=>m.body===body && !order.includes(m.id)))
export const moves: Move[] = order.map(id=>allMoves.find(m=>m.id===id)!)
for (let i=0; queues.some(q=>i<q.length); i++) {
  for (const queue of queues) if (queue[i]) moves.push(queue[i])
}
export const byId = new Map(moves.map(m => [m.id, m]))

// Index the original fields as well as familiar names, keeping one record per movement.
const synonyms: [RegExp,string][] = [
  [/腹直肌|腹斜肌|腹横肌|核心/,'腹肌 腹部'], [/肱二头/,'二头肌 肱二'], [/肱三头/,'三头肌 肱三'],
  [/胸大肌/,'胸肌'], [/背阔肌/,'背肌'], [/股四头/,'大腿前侧'], [/腘绳/,'大腿后侧'],
  [/臀大肌|臀中肌/,'臀肌'], [/腓肠肌|比目鱼肌/,'小腿'],
  [/无器械/,'徒手 自重'], [/入门/,'新手 初级'], [/跑步机|慢跑|高抬腿跑/,'跑步'],
  [/有氧/,'心肺'], [/无氧/,'力量 抗阻'], [/俄罗斯转体/,'俄式转体'], [/波比/,'波比运动 burpees'],
  [/罗马尼亚硬拉/,'rdl'], [/绳索|龙门架|滑轮/,'绳索 拉力器 龙门架'], [/弹力带/,'阻力带 弹力绳'],
  [/泳池/,'游泳'], [/骑行|单车/,'骑车 自行车'], [/杠铃背蹲/,'杠铃深蹲 后蹲'],
  [/俯卧撑/,'伏地挺身'], [/弓步/,'箭步 箭步蹲 弓箭步'], [/卧推/,'bench press'], [/三角肌/,'肩部'],
  [/杠铃传统硬拉/,'杠铃硬拉'], [/哑铃推举|阿诺德推举/,'哑铃推肩 哑铃肩推'],
  [/腿举/,'倒蹬 蹬腿'], [/罗马椅挺身/,'山羊挺身 背屈伸'], [/哑铃.*卧推/,'哑铃卧推'],
  [/杠铃俯身划船/,'杠铃划船'], [/哑铃俯身划船/,'哑铃划船'], [/杠铃前蹲/,'杠铃深蹲'],
  [/深蹲|背蹲|前蹲/,'squat'], [/单车|脚踏车/,'单车'], [/提踵/,'踮脚'],
]
const normalize = (s:string)=>s.normalize('NFKC').toLowerCase().replace(/[-_]/g,'')
const searchIndex = new Map(moves.map(m=>{
  const text = [m.name,m.type,m.gear,m.body,m.muscle,m.character,m.equipment,m.level,m.id].join(' ')
  const extra = synonyms.filter(([pattern])=>pattern.test(text)).map(([,words])=>words)
  return [m.id, normalize([text,...extra].join(' '))]
}))
export function searchMoves(items:Move[],query:string) {
  const terms=normalize(query).split(/[\s,，、]+/).filter(Boolean)
  if(!terms.length)return items
  const score=(m:Move)=>terms.reduce((n,t)=>n+(m.name===t?3:m.name.includes(t)?1:0),0)
  return items.filter(m=>terms.every(t=>searchIndex.get(m.id)!.includes(t)))
    .sort((a,b)=>score(b)-score(a))
}

export function dayKey() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth()+1, now.getDate()].join('-')
}
export function useDay() {
  const [day, setDay] = useState(dayKey)
  useEffect(() => {
    const check = () => setDay(dayKey())
    const timer = setInterval(check, 10000)
    document.addEventListener('visibilitychange',check)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange',check) }
  }, [])
  return day
}

export function useSaved(key: string) {
  const [values, setValues] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(key) || '[]')
      return Array.isArray(ids) ? ids.filter(id => byId.has(id)) : []
    } catch { return [] }
  })
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(values)) } catch { /* private browsing */ }
  }, [key,values])
  const toggle = (id: string) => setValues(old => old.includes(id) ? old.filter(i => i !== id) : [...old,id])
  return [values, toggle, setValues] as const
}

export type Actions = {
  hearts: string[]; plan: string[]; done: string[]
  favorite: (id: string) => void; schedule: (id: string) => void; finish: (id: string) => void
  show: (id: string) => void; library: () => void
  start: (ids: string[], solo?: boolean) => void; setPlan: (ids:string[]) => void
}
