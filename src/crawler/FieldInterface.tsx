import type { ReactNode } from 'react';
import './fieldInterface.css';

export function FieldTools({fullscreen,toggleFullscreen,onPause}:{fullscreen:boolean;toggleFullscreen:()=>void;onPause:()=>void}) {
  return <nav className="field-tools" aria-label="Game controls">
    <button type="button" onClick={onPause} aria-label="Pause" title="Pause (Esc)">
      <svg width="22" height="22" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true"><path d="M4 3h3v10H4zM9 3h3v10H9z" fill="currentColor"/></svg>
    </button>
    <button type="button" onClick={toggleFullscreen} aria-label={fullscreen?'Exit fullscreen':'Fullscreen'} title={fullscreen?'Exit fullscreen':'Fullscreen'}>
      <svg width="22" height="22" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true"><path d={fullscreen?'M2 6h4V2h2v6H2zM10 10h4v2h-2v2h-2z':'M2 2h5v2H4v3H2zM9 2h5v5h-2V4H9zM2 9h2v3h3v2H2zM12 9h2v5H9v-2h3z'} fill="currentColor"/></svg>
    </button>
  </nav>;
}

export function FieldBoss({name,hp,maxHp}:{name:string;hp:number;maxHp:number}) {
  const value=Math.max(0,Math.min(maxHp,Math.ceil(hp)));
  return <aside className="field-boss" aria-label="Boss health">
    <span className="field-boss-title"><i aria-hidden="true"/>{name}<i aria-hidden="true"/></span>
    <div role="progressbar" aria-label={name+' health'} aria-valuemin={0} aria-valuemax={maxHp} aria-valuenow={value} className="field-boss-track">
      <span style={{width:(maxHp?100*value/maxHp:0)+'%'}}/>
    </div>
  </aside>;
}

type DispatchProps={kind:'adaptation'|'arrival'|'loot';title:string;detail?:string;children?:ReactNode};
export function FieldDispatch({kind,title,detail,children}:DispatchProps) {
  return <aside className={'field-dispatch field-dispatch--'+kind} role="status">
    <span className="field-dispatch-seal" aria-hidden="true"><svg width="32" height="32" viewBox="0 0 20 20" shapeRendering="crispEdges">
      <path d="M8 2h4v2h3v3h2v6h-2v3h-3v2H8v-2H5v-3H3V7h2V4h3z" fill="#39382b" stroke="#d9ab64" strokeWidth="1"/>
      <path d={kind==='adaptation'?'M9 5h2v2h2v2h2v2h-2v2h-2v2H9v-2H7v-2H5V9h2V7h2zm0 4v2h2V9z':kind==='loot'?'M9 5h2v4h4v2h-4v4H9v-4H5V9h4z':'M9 5h2v2h2v2h2v4h-4v2H9v-2H5V9h2V7h2z'} fill="#f5d696" fillRule="evenodd"/>
    </svg></span>
    <div><strong>{title}</strong>{detail&&<p>{detail}</p>}{children}</div>
  </aside>;
}

export function FieldInteraction({name,detail,action,children,above}:{above?:boolean;name?:string;detail?:string;action?:string;children?:ReactNode}) {
  return <aside className="field-interaction" data-above={above} aria-live="polite">
    <div className="field-interaction-text">{name&&<strong>{name}</strong>}{detail&&<p>{detail}</p>}{children}</div>
    {action&&<span className="field-interaction-key"><kbd>E</kbd>{action}</span>}
  </aside>;
}

