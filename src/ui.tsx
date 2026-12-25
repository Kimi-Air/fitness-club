import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Heart, X, Check, Dumbbell, Activity, LayoutGrid, Plus } from 'lucide-react'
import { media, tint, type Actions, type Move } from './catalog'

export function Modal({children, className, label, close}: {
  children: ReactNode; className:string; label:string; close:()=>void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog className={className} aria-label={label} ref={ref}
    onCancel={e => {e.preventDefault(); e.stopPropagation(); close()}}
    onClick={e => { if(e.target === e.currentTarget) close() }}>
    {children}
  </dialog>
}

export function Hero() {
  return <div className="artboard">
      <picture><source media="(min-width: 530px) and (max-width: 799px)" srcSet={media('/countryside.webp')}/><img className="banner" fetchPriority="high" alt="小八、吉伊卡哇和乌萨奇在草地上一起运动" src={media('/hero.webp')}/></picture>
      <div role="img" className="brand" aria-label="吉伊卡哇健身部">
        <svg aria-hidden="true" viewBox="0 0 265 182">
          <g transform="rotate(-5 125 92)" strokeLinejoin="round" textAnchor="middle">
            <g fontSize="59" fontFamily="Club, PingFang SC, sans-serif" fontWeight="900">
              <path d="M157 29h22 M140 45h44 M157 21v48 M158 48l20 12" stroke="#fff" strokeWidth="23" strokeLinecap="round" fill="none"/>
              <text y="72" x="73" stroke="#fff" strokeWidth="14" paintOrder="stroke" fill="#462e29">吉伊</text>
              <text y="72" x="220" stroke="#fff" strokeWidth="14" paintOrder="stroke" fill="#462e29">哇</text>
              <path d="M157 29h22 M140 45h44 M157 21v48 M158 48l20 12" stroke="#462e29" strokeWidth="9.5" strokeLinecap="round" fill="none"/>
              <text y="149" x="130" fontSize="74" stroke="#fff" strokeWidth="24" fill="white">健身部</text>
              <text y="149" x="130" fontSize="74" stroke="#462e29" strokeWidth="6.5" paintOrder="stroke" fill="#ffd45a">健身部</text>
            </g>
          </g>
        </svg>
      </div>
  </div>
}

export function Favorite({move,actions}:{move: Move; actions: Actions}) {
  const liked = actions.hearts.includes(move.id)
  return <button className={'icon like' + (liked ? ' liked':'')} onClick={() => actions.favorite(move.id)}
    aria-pressed={liked} aria-label={(liked ? '取消收藏' : '收藏')+move.name}>
    <Heart size={23} strokeWidth={2} fill={liked ? 'currentColor' : 'none'} />
  </button>
}

export function Picture({move, eager=false}: {move:Move; eager?:boolean}) {
  const [failed, setFailed] = useState(false)
  if (failed) return <div className="failed-picture"><Dumbbell size={38}/>{move.name}</div>
  return <img loading={eager?'eager':'lazy'} decoding="async" draggable={false}
    alt={move.character+'示范'+move.name} src={media(move.image)} onError={() => setFailed(true)} />
}

export function MoveList({items,actions:a}:{items:Move[];actions:Actions}) {
  return <div className="collection">
    {items.map((m,i)=>{
      const added=a.plan.includes(m.id)
      return <article key={m.id} className="row">
        <button className="row-content" aria-label={'查看'+m.name} onClick={()=>a.show(m.id)}>
          <span className="thumb" style={{background:tint(m.id)}}><Picture move={m} eager={i<6}/></span>
          <span className="description"><strong>{m.name}</strong><small>{m.body} · {m.gear==='徒手'?'无器械':m.gear}</small></span>
        </button>
        <button aria-label={(added?'移出今日训练，':'加入今日训练，')+m.name} aria-pressed={added}
          className="icon quick" onClick={()=>a.schedule(m.id)}>
          {added?<Check size={20} strokeWidth={2.6}/>:<Plus size={21} strokeWidth={2.3}/>}
        </button>
      </article>
    })}
  </div>
}

export const pages = ['今天','动作库','收藏'] as const
export type Page = typeof pages[number]
export function Nav({page,change}:{page:Page; change:(next:Page)=>void}) {
  return <nav className="dock" aria-label="主导航">
    {pages.map((p,i)=>{
      const Icon=[Activity,LayoutGrid,Heart][i]
      return <button key={p} aria-current={page===p?'page':undefined} onClick={()=>change(p)}>
        <Icon size={24} strokeWidth={2.1} fill={i&&page===p?'currentColor':'none'}/>{p}
      </button>
    })}
  </nav>
}
