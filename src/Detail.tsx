import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, Download, Dumbbell, ExternalLink, Heart, Lightbulb, Maximize2, Minimize2, Play, Plus, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import { tint, type Actions, type Move } from './catalog'
import { Modal, Picture, Favorite } from './ui'

declare const __USE_MASTERS__: boolean
declare const __VIDEO_REVISIONS__: Record<string, string>

function videoFile(move:Move) {
  const offline=location.protocol==='file:'
  const filename=move.name+'-成年男性3D示范-中文讲解.mp4'
  const revision=__VIDEO_REVISIONS__[move.id]
  const src=offline
    ? (__USE_MASTERS__ ? './视频教学/'+move.type+'/'+move.body+'/'+filename : './web-videos/'+move.id+'.mp4')
    : './videos/'+move.id+'.mp4'+(revision?'?v='+revision:'')
  return {src,filename}
}

export function Demonstration({move, close}:{move:Move;close:()=>void}) {
  const player=useRef<HTMLVideoElement>(null)
  const [failed,setFailed]=useState(false)
  const offline=location.protocol==='file:'
  const {src,filename}=videoFile(move)
  useLayoutEffect(()=>{
    const video=player.current!
    // Playback begins in the same user gesture that opened the dialog.
    // Native controls remain available when the browser requires another tap.
    void video.play().catch(()=>{})
    return ()=>video.pause()
  },[])
  function replay() {
    const video=player.current!
    if(failed){setFailed(false);video.load()}
    else video.currentTime=0
    void video.play().catch(()=>{})
  }
  return <Modal className="demo-player" label={move.name+'中文示范'} close={close}>
    <section>
      <div className="demo-screen">
        <video src={src} ref={player} controls playsInline aria-label={move.name+'动作示范，中文讲解'}
          onError={()=>setFailed(true)}/>
        {failed&&<div className="demo-error" role="alert">
          <strong>视频暂时无法播放</strong>
          <p>{offline?'请将配套的视频文件夹和网页放在同一目录，再重试。':'请检查网络后重试，或先查看动作分解。'}</p>
        </div>}
      </div>
      <footer>
        <button className="icon" aria-label="关闭视频" onClick={close}><X size={23}/></button>
        <button onClick={replay}><RotateCcw size={17}/>{failed?'重试':'重播'}</button>
        <a href={src} download={filename}><Download size={17}/>下载视频</a>
      </footer>
    </section>
  </Modal>
}

// Keep the same video element and playback position when showing the full frame.
function Illustration({move}:{move:Move}) {
  const {src,filename}=videoFile(move)
  const player=useRef<HTMLVideoElement>(null)
  const [expanded,setExpanded]=useState(false)
  const [muted,setMuted]=useState(true)
  const [paused,setPaused]=useState(true)
  const [failed,setFailed]=useState(false)
  const progress=useRef<HTMLDivElement>(null)

  useLayoutEffect(()=>{
    const video=player.current!
    video.muted=true
    void video.play().catch(()=>setPaused(true))
    return ()=>video.pause()
  },[])
  function play(video:HTMLVideoElement) {
    if(video.ended)video.currentTime=0
    void video.play().catch(()=>setPaused(true))
  }
  function togglePlay(){
    const video=player.current!
    if(video.paused)play(video)
    else video.pause()
  }
  function toggleSound(){
    const video=player.current!
    video.muted=!video.muted
    if(!video.muted){
      // Start the spoken instructions at the first cue, even mid-loop.
      video.currentTime=0
      play(video)
    }
  }
  function retry(){
    const video=player.current!
    setFailed(false)
    video.load()
    play(video)
  }
  return <div className={'lesson-media'+(expanded?' expanded':'')}>
    <div className="lesson-art"><Picture move={move} eager/></div>
    <div className="mini-player">
      <div className="mini-frame">
        <video ref={player} src={src} aria-label={move.name+'动作示范，中文讲解'}
          playsInline muted={muted} loop={muted} autoPlay controls={expanded}
          onPlay={()=>setPaused(false)} onPause={()=>setPaused(true)}
          onVolumeChange={e=>setMuted(e.currentTarget.muted)}
          onTimeUpdate={e=>{
            const video=e.currentTarget
            if(progress.current&&video.duration)progress.current.style.transform='scaleX('+video.currentTime/video.duration+')'
          }}
          onError={()=>setFailed(true)}/>
        {failed?<button className="mini-retry" onClick={retry}>
          <RotateCcw size={22}/>加载失败，重试
        </button>:!expanded&&<button className="mini-toggle" onClick={togglePlay}
          aria-label={paused?'播放中文示范':'暂停示范'}>
          {paused&&<span><Play fill="currentColor" size={19}/></span>}
        </button>}
        {!expanded&&<div className="mini-progress" ref={progress}/>}
      </div>
      <div className="mini-tools">
        <button className="mini-sound" disabled={failed} onClick={toggleSound}
          aria-label={muted?'从头听中文讲解':'静音'}>
          {muted?<VolumeX size={17}/>:<Volume2 size={17}/>}{muted?'听讲解':'静音'}
        </button>
        {expanded&&<a href={src} download={filename} aria-label="下载视频"><Download size={16}/>下载</a>}
        <button className="mini-size" aria-expanded={expanded} aria-label={expanded?'缩小视频':'放大视频'}
          onClick={()=>setExpanded(!expanded)}>
          {expanded?<Minimize2 size={17}/>:<Maximize2 size={17}/>}
        </button>
      </div>
    </div>
  </div>
}

export function Detail({move:m, actions:a, close}:{move:Move;actions:Actions;close:()=>void}) {
  const planned=a.plan.includes(m.id)
  const finished=a.done.includes(m.id)
  const gear=m.gear==='徒手'||m.gear===m.name?'':' · '+m.gear
  const dose=m.dose.replace(/^每侧 (.+)$/, '$1/侧')
  return <Modal className="details" label={m.name+'教学'} close={close}>
    <section className="panel" style={{backgroundColor:tint(m.id)}}>
      <header className="toolbar">
        <button className="icon" aria-label="返回" onClick={close}><ChevronLeft size={25}/></button>
        <div className="lesson-brand"><Dumbbell size={20} fill="#ffda70"/>吉伊卡哇健身部</div>
        <Favorite move={m} actions={a}/>
      </header>
      <div className="scroller detail-body">
        <div className="lesson-hero">
          <h2>{m.name}</h2>
          <div className="facts"><span>{m.type}</span><span>{m.body}</span><span>{m.equipment}</span></div>
          <Illustration move={m}/>
        </div>
        <div className="lesson-paper">
          <section className="cue">
            <h3><Sparkles size={20} fill="#ffda70"/><span>发力重点</span><strong>{m.muscle}</strong></h3>
            <p>{m.cue}</p>
          </section>
          <section className="steps">
            <div className="step-title">
              <h3><span>动作分解</span></h3>
              <span>{m.level}{gear} · 每组 <b>{dose}</b></span>
            </div>
            <ol>{m.steps.map((step,i)=><li key={i}><b aria-hidden="true">{i+1}</b><span>{step}</span></li>)}</ol>
          </section>
          <aside className="lesson-note">
            <h3><Lightbulb size={17} fill="#ffd6a5"/>易错提醒</h3><p>{m.avoid}</p>
          </aside>
          <div className="lesson-foot">
            <small><Heart size={12} fill="#ff929a"/>{m.character}的动作仅作示意，练习时请量力而行</small>
            <a className="source-link" href={m.source} target="_blank" rel="noopener noreferrer">教学参考<ExternalLink size={13}/></a>
          </div>
        </div>
      </div>
      <footer className="bar">
        <button className="secondary" aria-label={planned?'移出今日训练':'加入今日训练'}
          aria-pressed={planned} onClick={()=>a.schedule(m.id)}>
          {planned?<><Check size={17}/>已加入</>:<><Plus size={17}/>加到今天</>}
        </button>
        <button className="primary" onClick={()=>a.start([m.id],true)}>
          {finished?'再练一次':'开始训练'}<span>{m.dose}</span>
        </button>
      </footer>
    </section>
  </Modal>
}
