import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, Download, ExternalLink, Image, Play, Plus, RotateCcw, X } from 'lucide-react'
import { media, tint, type Actions, type Move } from './catalog'
import { Modal, Picture, Favorite } from './ui'

declare const __USE_MASTERS__: boolean
declare const __VIDEO_REVISIONS__: Record<string, string>

function Poster({move, close}:{move:Move;close:()=>void}) {
  const src=media(move.poster)
  return <Modal className="poster" label={move.name+'教学图'} close={close}>
    <section><img src={src} alt={move.name+'教学图。'+move.cue} />
      <footer><button className="icon" aria-label="关闭教学图" onClick={close}><X size={22}/></button>
        <a className="save" href={src} download={move.name+'-教学图.webp'}><Download size={17}/>保存教学图</a>
      </footer>
    </section>
  </Modal>
}

export function Demonstration({move, close}:{move:Move;close:()=>void}) {
  const player=useRef<HTMLVideoElement>(null)
  const [failed,setFailed]=useState(false)
  const offline=location.protocol==='file:'
  const filename=move.name+'-成年男性3D示范-中文讲解.mp4'
  const revision=__VIDEO_REVISIONS__[move.id]
  const src=offline
    ? (__USE_MASTERS__ ? './视频教学/'+move.type+'/'+move.body+'/'+filename : './web-videos/'+move.id+'.mp4')
    : './videos/'+move.id+'.mp4'+(revision?'?v='+revision:'')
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

export function Detail({move:m, actions:a, close}:{move:Move;actions:Actions;close:()=>void}) {
  const [poster,setPoster]=useState(false)
  const [demo,setDemo]=useState(false)
  const planned=a.plan.includes(m.id)
  const finished=a.done.includes(m.id)
  return <Modal className="details" label={m.name+'教学'} close={close}>
    <section className="panel">
      <header className="toolbar">
        <button className="icon" aria-label="返回" onClick={close}><ChevronLeft size={28}/></button>
        <h2>{m.name}</h2><Favorite move={m} actions={a}/>
      </header>
      <div className="scroller detail-body">
        <div className="visual">
          <button className="large-art" style={{background:tint(m.id)}} aria-label="打开完整教学图" onClick={()=>setPoster(true)}>
            <Picture move={m} eager/>
          </button>
          <button className="demo-open" aria-label="播放中文示范" onClick={()=>setDemo(true)}>
            <Play size={15} fill="currentColor"/>播放中文示范<span>10 秒</span>
          </button>
        </div>
        <div className="facts">{m.type} · {m.body} · {m.gear==='徒手'?'无器械':m.gear} · {m.level}</div>
        <section className="cue"><h3>发力要点</h3><strong>{m.muscle}</strong><p>{m.cue}</p></section>
        <section className="steps"><h3>动作分解</h3>
          <ol>{m.steps.map((s,i)=><li key={s}><span aria-hidden="true">{i+1}</span>{s}</li>)}</ol>
          <p>{m.avoid}</p>
        </section>
        <div className="resources">
          <button className="link" onClick={()=>setPoster(true)}><Image size={18}/>查看教学图</button>
          <a className="link source-link" href={m.source} target="_blank" rel="noopener noreferrer">教学参考<ExternalLink size={15}/></a>
        </div>
        <small>角色插画仅作示意，请结合分解步骤核对姿势。感到疼痛请停止练习。</small>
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
    {poster&&<Poster move={m} close={()=>setPoster(false)}/>}
    {demo&&<Demonstration move={m} close={()=>setDemo(false)}/>}
  </Modal>
}
