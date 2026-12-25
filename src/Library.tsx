import { useMemo, useRef, useState } from 'react'
import { Search, SlidersHorizontal, X, ChevronDown } from 'lucide-react'
import { moves, byId, bodies, equipment, levels, gearOptions, matchesGear, searchMoves, modes, type Actions } from './catalog'
import { Modal, MoveList, Picture } from './ui'

const groups = [
  {label:'训练类型',options:modes}, {label:'练习部位',options:bodies},
  {label:'器械条件',options:equipment}, {label:'难度',options:levels}
]
const initial=groups.map(g=>g.options[0])

function results([type,body,gear,level]:string[],q:string) {
  return searchMoves(moves.filter(m=>(type===modes[0]||m.type===type) && (body===bodies[0]||m.body===body)
    && matchesGear(m,gear) && (level===levels[0]||m.level===level)),q)
}

function Filters({values,query,apply,close}:{
  values:string[];query:string;apply:(f:string[])=>void;close:()=>void
}) {
  const [draft,setDraft]=useState(values)
  const n=results(draft,query).length
  function option(s:string,i:number) {
    return <button key={s} aria-pressed={s===draft[i]}
      onClick={()=>setDraft(draft.map((v,j)=>i===j?s:v))}>{s}</button>
  }
  return <Modal className="sheet" label="筛选动作" close={close}>
    <section className="panel">
      <header className="toolbar"><button onClick={close}>取消</button><h2>筛选动作</h2>
        <button onClick={()=>setDraft(initial)}>重置</button></header>
      <div className="scroller choices">
        {groups.map(({label,options},i)=><section key={label} role="group" aria-label={label}>
          <h3>{label}</h3>
          <div className="options">{options.map(v=>option(v,i))}</div>
          {i===2&&<details open={gearOptions.includes(draft[2])||undefined}>
            <summary>具体器械<ChevronDown size={16}/></summary>
            <div className="options">{gearOptions.map(v=>option(v,i))}</div>
          </details>}
        </section>)}
      </div>
      <footer className="bar"><button className="primary" disabled={!n} onClick={()=>apply(draft)}>
        {n?'查看 '+n+' 个动作':'没有匹配的动作'}</button></footer>
    </section>
  </Modal>
}

export function Library({actions}:{actions:Actions}) {
  const [values,setValues]=useState(initial)
  const [query,setQuery]=useState('')
  const [sheet,setSheet]=useState(false)
  const input=useRef<HTMLInputElement>(null)
  const top=useRef<HTMLDivElement>(null)
  const match=useMemo(()=>results(values,query),[values,query])
  const filtered=values.some((v,i)=>v!==initial[i])
  function resetPosition(){
    const y=top.current!.getBoundingClientRect().top+scrollY
    if(scrollY>y)window.scrollTo(0,y)
  }
  function change(next:string) {setQuery(next);resetPosition()}
  return <main className="wrap library">
    <header className="heading"><h1>动作库</h1><span aria-live="polite">{match.length} 个动作</span></header>
    <div ref={top}/>
    <section className="find">
      <div className="search">
        <div className="searchbox">
          <Search size={20}/>
          <input aria-label="搜索动作" ref={input} enterKeyHint="search" placeholder="搜索动作、肌群或器械"
            value={query} onKeyDown={e=>{if(e.key==='Escape')change('');if(e.key==='Enter')input.current?.blur()}}
            onChange={e=>change(e.target.value)}/>
          {query&&<button className="icon" aria-label="清空搜索" onClick={()=>{change('');input.current?.focus()}}><X size={18}/></button>}
        </div>
        <button aria-label="筛选" aria-haspopup="dialog" className={'icon tune'+(filtered?' selected':'')}
          onClick={()=>setSheet(true)}><SlidersHorizontal size={21}/></button>
      </div>
      {filtered&&<div className="active-filters">
        {values.map((v,i)=>v!==initial[i]&&<button key={i} aria-label={'清除'+v}
          onClick={()=>{setValues(values.map((s,j)=>i===j?initial[i]:s));resetPosition()}}>{v}<X size={15}/></button>)}
      </div>}
    </section>
    {match.length?<MoveList items={match} actions={actions}/>:<section className="empty">
      <Search size={44}/><h2>没有找到动作</h2><p>换个关键词，或试试清除筛选条件。</p>
      <button className="link" onClick={()=>{setValues(initial);change('')}}>查看全部动作</button></section>}
    {sheet&&<Filters values={values} query={query} apply={v=>{setValues(v);setSheet(false);resetPosition()}} close={()=>setSheet(false)}/>}
  </main>
}

export function Favorites({actions:a}:{actions:Actions}) {
  return <main className="wrap library">
    <header className="heading"><h1>我的收藏</h1>{!!a.hearts.length&&<span>{a.hearts.length} 个动作</span>}</header>
    {a.hearts.length?<MoveList items={[...a.hearts].reverse().map(id=>byId.get(id)!)} actions={a}/>:
      <section className="empty"><Picture move={byId.get('jumping-jack')!} eager/>
        <h2>还没有收藏动作</h2><p>在动作详情里点爱心，就能在这里找到它。</p>
        <button className="link" onClick={a.library}>去动作库</button>
      </section>}
  </main>
}
