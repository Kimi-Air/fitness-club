import { useState } from 'react'
import { Check, CircleCheck, ChevronRight, CircleMinus, Play, Plus, RefreshCw } from 'lucide-react'
import { byId, tint, type Actions } from './catalog'
import { Hero, Picture } from './ui'

const routines=[
  {name:'全身唤醒',ids:['march-in-place','squat','wall-push-up','glute-bridge','plank']},
  {name:'轻松有氧',ids:['side-step-touch','standing-knee-pull','heel-dig','step-jack']},
  {name:'核心练习',ids:['bird-dog','dead-bug','glute-bridge','plank']},
  {name:'臀腿训练',ids:['march-in-place','sumo-squat','standing-calf','glute-bridge']}
]
const dateFormat=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'long'})

export function Today({actions:a,resume}:{actions:Actions;resume:string}) {
  const [group,setGroup]=useState(0)
  const [editing,setEditing]=useState(false)
  const routine=routines[group]
  const planned=a.plan.length>0
  const ids=planned?a.plan:routine.ids
  const items=ids.map(id=>byId.get(id)!)
  const pending=ids.filter(id=>!a.done.includes(id))
  const total=ids.length
  const count=total-pending.length
  const done=count===total
  const seconds=items.reduce((s,m)=>s+(a.done.includes(m.id)?0:m.seconds),0)
  const duration=seconds<60?seconds+' 秒':Math.ceil(seconds/60)+' 分钟'
  const continuing=planned&&(count>0||resume===pending[0])
  const chosen=routines.find(g=>g.ids.join()===ids.join())
  const name=done?'今日训练完成':chosen?.name??'我的计划'
  function remove(id:string) {
    if(total===1)setEditing(false)
    if(planned)a.schedule(id)
    else a.setPlan(ids.filter(s=>s!==id))
  }
  return <main className="wrap today">
    <header className="heading">
      <div><time>{dateFormat.format(new Date()).replace('日','日 ')}</time><h1>今日训练</h1></div>
      <button className="link" onClick={()=>{setEditing(false);a.library()}}><Plus size={19}/>{planned?'添加动作':'自选动作'}</button>
    </header>
    <div className="overview">
      <section className="routine">
        <Hero/>
        <div className="summary">
          <div className="line">
            <h2>{done&&<CircleCheck size={24}/>} {name}</h2>
            {!planned&&<button className="link" onClick={()=>{setGroup((group+1)%routines.length);setEditing(false)}}><RefreshCw size={15}/>换一组</button>}
          </div>
          {planned?<div className="progress-info">
            <p aria-live="polite">已完成 {count} / {total} 个动作{!done&&' · 还需约 '+duration}</p>
            <progress max={total} value={count} aria-label="今日进度"/>
          </div>:<p>约 {duration} · {total} 个动作 · 无器械</p>}
          {done?<button className="link repeat" onClick={()=>{setEditing(false);a.start(ids,true)}}><RefreshCw size={16}/>再练一轮</button>:<button className="primary" onClick={()=>{setEditing(false);a.start(pending)}}>
            <Play size={19} fill="currentColor"/>{continuing?'继续训练':'开始训练'}
          </button>}
        </div>
      </section>
      <section className="agenda">
        <div className="line section-heading"><h2>动作清单</h2>
          {editing&&planned&&<button className="link clear" onClick={()=>{setEditing(false);a.setPlan([])}}>清空计划</button>}
          <button className="link" onClick={()=>setEditing(!editing)}>{editing?'完成编辑':'编辑'}</button></div>
        <div className="rows">
          {items.map(m=>{
            const finished=a.done.includes(m.id)
            return <article className="row" key={m.id}>
              {(editing||planned)&&<button className={'icon mark'+(editing?' remove':finished?' checked':'')}
                aria-label={(editing?'移除':finished?'撤销完成':'标记完成')+m.name}
                onClick={()=>editing?remove(m.id):a.finish(m.id)}>
                {editing?<CircleMinus size={23}/>:<span>{finished&&<Check size={15} strokeWidth={3.5}/>}</span>}
              </button>}
              <button className="row-content" aria-label={'查看'+m.name} onClick={()=>a.show(m.id)}>
                <span className="thumb" style={{background:tint(m.id)}}><Picture move={m} eager/></span>
                <strong className={finished?'completed':''}>{m.name}</strong>
                <small>{m.dose}</small><ChevronRight className="chevron" size={18}/>
              </button>
            </article>
          })}
        </div>
      </section>
    </div>
  </main>
}
