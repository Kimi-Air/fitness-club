import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { byId, useDay, useSaved, type Actions } from './catalog'
import { Nav, type Page } from './ui'
import { Library, Favorites } from './Library'
import { Detail } from './Detail'
import { Today } from './Training'
import { Workout, type TimerCache } from './Timer'
import './styles.css'
import './timer.css'

type Notice = {text:string; undo?:()=>void}
type Session = {ids:string[];index:number;offset:number}
function currentMove() {
  const id=location.hash.slice(1)
  return byId.has(id)?id:''
}

function App({day}:{day:string}) {
  const [page,setPage]=useState<Page>('今天')
  const [visited,setVisited]=useState(false)
  const [hearts,favorite]=useSaved('club-favorites')
  const [plan,,setPlan]=useSaved('club-plan-'+day)
  const [done,,setDone]=useSaved('club-done-'+day)
  const [selected,setSelected]=useState(currentMove)
  const [resume,setResume]=useState('')
  const [session,setSession]=useState<Session>()
  const [notice,setNotice]=useState<Notice>()
  const paused=useRef<TimerCache>(new Map())
  const wait=useRef(0)
  const scroll=useRef<Record<Page,number>>({'动作库':0,'今天':0,'收藏':0})
  const current=byId.get(selected)

  useEffect(()=>{
    history.scrollRestoration='manual'
    const back=()=>{setSelected(currentMove());setSession(undefined)}
    window.addEventListener('popstate',back)
    return ()=>{window.removeEventListener('popstate',back);clearTimeout(wait.current)}
  },[])
  function message(text:string,undo?:()=>void) {
    setNotice({text,undo})
    clearTimeout(wait.current)
    wait.current=window.setTimeout(()=>setNotice(undefined),undo?4000:1600)
  }
  function show(id:string) {
    setNotice(undefined)
    history.pushState({overlay:true},'', '#'+id)
    setSelected(id)
  }
  function close() {
    if(history.state?.overlay) history.back()
    else {
      history.replaceState(null,'',location.pathname+location.search)
      setSelected('');setSession(undefined)
    }
  }
  function change(next:Page) {
    if(page===next) {window.scrollTo(0,0);return}
    scroll.current[page]=window.scrollY
    flushSync(()=>{
      if(next==='动作库')setVisited(true)
      setPage(next);setNotice(undefined)
    })
    window.scrollTo(0,scroll.current[next])
  }
  function start(ids:string[],solo=false) {
    if(!ids.length)return
    if(!solo&&!plan.length)setPlan(ids)
    const offset=solo?0:Math.max(0,plan.length-ids.length)
    const url=location.pathname+location.search
    if(current)history.replaceState(history.state,'',url)
    else history.pushState({overlay:true},'',url)
    setNotice(undefined)
    setSelected('')
    setResume(ids[0])
    setSession({ids,index:0,offset})
  }
  function advance() {
    if(!session)return
    const {ids,index}=session
    const id=ids[index]
    if(!plan.includes(id))setPlan([...plan,id])
    if(!done.includes(id))setDone([...done,id])
    setResume(ids[index+1]??'')
    if(index<ids.length-1)setSession({...session,index:index+1})
    else {
      close()
      change('今天')
      window.scrollTo(0,0)
    }
  }
  function schedule(id:string) {
    if(plan.includes(id)) {
      paused.current.delete(id)
      if(resume===id)setResume('')
      setPlan(plan.filter(v=>v!==id))
      setDone(done.filter(v=>v!==id))
      if(!current)message('已移除'+byId.get(id)!.name,()=>{setPlan(plan);setDone(done)})
    } else {
      setPlan([...plan,id])
      if(!current)message('已加入今日训练')
    }
  }
  const actions:Actions={
    hearts,plan,done,favorite,show,library:()=>change('动作库'),start,schedule,
    setPlan(ids) {
      for(const id of paused.current.keys())if(!ids.includes(id))paused.current.delete(id)
      if(!ids.includes(resume))setResume('')
      setPlan(ids)
      setDone(done.filter(id=>ids.includes(id)))
      message(ids.length?'已更新今日训练':'已清空今日计划',()=>{setPlan(plan);setDone(done)})
    },
    finish(id) {
      setNotice(undefined)
      paused.current.delete(id)
      if(resume===id)setResume('')
      setDone(done.includes(id)?done.filter(v=>v!==id):[...done,id])
    }
  }
  const active=session?.ids[session.index]
  return <>
    <div hidden={page!=='今天'}><Today actions={actions} resume={resume}/></div>
    {visited&&<div hidden={page!=='动作库'}><Library actions={actions}/></div>}
    {page==='收藏'&&<Favorites actions={actions}/>}
    <Nav page={page} change={change}/>
    {notice&&<div className="toast" role="status">{notice.text}
      {notice.undo&&<button onClick={()=>{notice.undo!();setNotice(undefined)}}>撤销</button>}</div>}
    {current&&<Detail key={current.id} move={current} actions={actions} close={close}/>}
    {session&&active&&<Workout key={active} move={byId.get(active)!} paused={paused.current}
      next={byId.get(session.ids[session.index+1])?.name} index={session.offset+session.index}
      count={session.offset+session.ids.length} close={close} advance={advance}/>}
  </>
}

function Root(){
  const day=useDay()
  return <App key={day} day={day}/>
}
createRoot(document.getElementById('root')!).render(<Root/>)
