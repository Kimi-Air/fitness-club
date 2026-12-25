import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { Check, ChevronDown, Pause, Play, RotateCcw, Timer as Clock } from 'lucide-react'
import { tint, type Move } from './catalog'
import { Modal, Picture } from './ui'
import { Demonstration } from './Detail'

const display=(s:number)=>[Math.floor(s/60),s%60].map(n=>String(n).padStart(2,'0')).join(':')
export type TimerCache = Map<string,{duration:number;left:number}>

function Duration({initial,apply,close,reps}:{initial:number;apply:(seconds:number)=>void;close:()=>void;reps?:string}) {
  const [min,setMin]=useState(String(Math.floor(initial/60)))
  const [sec,setSec]=useState(String(initial%60))
  const value=Number(min)*60+Number(sec)
  const valid=value>0&&Number(min)<60&&Number(sec)<60
  return <Modal className="duration sheet" label="调整计时" close={close}>
    <section>
      <header className="toolbar"><button onClick={close}>取消</button><h2>调整计时</h2><span/></header>
      <div className="digits">
        <input inputMode="numeric" aria-label="分钟" value={min} maxLength={2} onFocus={e=>e.target.select()}
          onChange={e=>setMin(e.target.value.replace(/\D/g,''))}/>分
        <input inputMode="numeric" aria-label="秒钟" value={sec} maxLength={2} onFocus={e=>e.target.select()}
          onChange={e=>setSec(e.target.value.replace(/\D/g,''))}/>秒
      </div>
      <div className="options">
        {[30,60,90,120].map(n=><button key={n} aria-pressed={n===value}
          onClick={()=>{setMin(String(Math.floor(n/60)));setSec(String(n%60))}}>{n%60?n+' 秒':n/60+' 分钟'}</button>)}
      </div>
      {!valid&&<p role="alert">请设置 1 秒到 59 分 59 秒之间的有效时间。</p>}
      <footer className="bar">
        {reps&&<button className="secondary" onClick={()=>apply(0)}>改回{reps}</button>}
        <button disabled={!valid} className="primary" onClick={()=>apply(value)}>开始计时</button></footer>
    </section>
  </Modal>
}

type WorkoutProps={
  move:Move; next?:string; index:number; count:number; paused:TimerCache
  close:()=>void; advance:()=>void
}

export function Workout({move:m,next,index,count,paused,close,advance}:WorkoutProps) {
  const key=m.id
  const saved=paused.get(key)
  const timed=/秒|分钟/.test(m.dose)
  const [duration,setDuration]=useState(saved?.duration??(timed?m.seconds:0))
  const [left,setLeft]=useState(saved?.left??duration*1000)
  const [end,setEnd]=useState(()=>left?Date.now()+left:0)
  const [overlay,setOverlay]=useState<'demo'|'duration'>()
  const completed=useRef(false)
  const remaining=Math.ceil(left/1000)
  const expired=duration>0&&!remaining
  const both=timed&&m.dose.startsWith('每侧')
  const running=end>0&&!expired

  useEffect(()=>{
    if(!end)return
    function tick(){
      const ms=Math.max(0,end-Date.now())
      setLeft(ms)
      if(!ms) {
        setEnd(0)
        navigator.vibrate?.([150,100,150])
      }
    }
    const timer=window.setInterval(tick,150)
    document.addEventListener('visibilitychange',tick)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',tick)}
  },[end])

  // Leaving a workout pauses it, including when the browser Back gesture is used.
  const timer=useRef({end,duration,left})
  useLayoutEffect(()=>{timer.current={end,duration,left}},[end,duration,left])
  useLayoutEffect(()=>()=>{
    const {end,duration,left}=timer.current
    const ms=end?Math.max(0,end-Date.now()):left
    if(!completed.current&&duration)paused.set(key,{duration,left:ms})
  },[key,paused])

  function pause(){
    if(end)setLeft(Math.max(0,end-Date.now()))
    setEnd(0)
  }
  function reset(seconds:number) {
    setDuration(seconds);setLeft(seconds*1000);setEnd(seconds?Date.now()+seconds*1000:0)
    if(!seconds)paused.delete(key)
    setOverlay(undefined)
  }
  function complete(){
    if(completed.current)return
    completed.current=true
    paused.delete(key)
    advance()
  }
  return <Modal className="workout" label="训练中" close={close}>
    <section className="panel">
      <header className="toolbar">
        <button className="icon" aria-label="返回并暂停" onClick={close}><ChevronDown size={28}/></button>
        <span>{count===1?'单项训练':'动作 '+(index+1)+' / '+count}</span>
        <button className="icon" aria-label={duration?'调整计时':'改用计时'} onClick={()=>{pause();setOverlay('duration')}}><Clock size={22}/></button>
      </header>
      {count>1&&<progress value={index+1} max={count} aria-label="当前动作"/>}
      <div className="scroller practice">
        <h2>{m.name}</h2>
        <button className="show-video" aria-label="播放中文示范" onClick={()=>{pause();setOverlay('demo')}}>
          <span className="work-art" style={{background:tint(m.id)}}><Picture move={m} eager/></span>
          <span className="watch"><Play size={14} fill="currentColor"/>看示范</span>
        </button>
        <p>{m.cue}</p>
        <div className="target">
          {duration?<><button className="time" aria-label="设置时长" onClick={()=>{pause();setOverlay('duration')}}>
            <time role="timer">{display(remaining)}</time></button>
            <span role="status">{expired?'时间到':!running?'已暂停':both?
              (remaining<=duration/2?'换另一侧':'第一侧 · '+Math.ceil(remaining-duration/2)+' 秒后换边'):
              timed?'剩余时间':'目标 '+m.dose}</span></>:
            <><div className="reps">{m.dose.split(' ').map(s=><span key={s}>{s}</span>)}</div>
              <span>目标{m.dose.includes('步')?'步数':'次数'}</span></>}
        </div>
      </div>
      <footer className="controls">
        {next&&<p>下一项　{next}</p>}
        <div>
          {!!duration&&<button className="icon secondary" aria-label={expired?'重新计时':running?'暂停':'继续'}
            onClick={()=>expired?reset(duration):running?pause():setEnd(Date.now()+left)}>
            {expired?<RotateCcw size={24}/>:running?<Pause size={24} fill="currentColor"/>:<Play size={23} fill="currentColor"/>}
          </button>}
          <button className="primary" onClick={complete}><Check size={21} strokeWidth={2.6}/>{next?'完成，下一项':'完成训练'}</button>
        </div>
      </footer>
    </section>
    {overlay==='demo'&&<Demonstration move={m} close={()=>setOverlay(undefined)}/>}
    {overlay==='duration'&&<Duration initial={duration||m.seconds} reps={!timed&&duration?m.dose:undefined} apply={reset} close={()=>setOverlay(undefined)}/>}
  </Modal>
}
