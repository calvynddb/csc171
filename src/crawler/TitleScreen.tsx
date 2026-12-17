import { useEffect, useRef } from 'react';
import { TitleMuteButton } from './GameAudioControls.tsx';
import './titleScreen.css';
import { loadSpriteManifest, spriteFrame } from './art.ts';
import { art10, art11, art12, art13, art14, art10Url } from './art10.ts';

const art='/title/bell-cistern.svg';
const motionArt='/title/bell-cistern-motion.svg?v=ring';

export type FreePlanner = 'hill'|'rules'|'depth';
export default function TitleScreen({musicBlocked,reduced,onStart,onSettings,planner,onPlanner,onSimulate}:{
  musicBlocked:boolean;reduced:boolean;onStart:()=>void;onSettings?:()=>void;planner:FreePlanner;
  onPlanner:(planner:FreePlanner)=>void;onSimulate:()=>void;
}) {
  const guide=useRef<HTMLDialogElement>(null);
  const button=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    button.current?.focus({preventScroll:true});
    // Start the authored lobby art requests behind the title instead of showing placeholders during the build.
    void loadSpriteManifest().then(()=> {
      for(const [id,row] of [['player','idle'],['lobby-bell','sway'],['shopkeeper','idle'],['rack','unselected'],['gate','states'],['lobby-boat','static']])
        spriteFrame(id,row,0);
    });
  },[]);

  return <main className="crawler strip-title title-cistern" aria-labelledby="strip-title-heading" data-reduced={reduced}>
    <div className="title-cistern-scene" aria-hidden="true">
      <img className="title-cistern-still" src={art10&&!art12?art10Url('interface/title.png'):art} alt="" fetchPriority="high"/>
      {!reduced && (art10&&!art12
        ? <div className="title-cistern-motion title-art10-motion" style={{backgroundImage:'url('+art10Url('interface/title-motion.png')+')'}}/>
        : <img className="title-cistern-motion" src={motionArt} alt=""/>)}
    </div>
    <div className="title-cistern-shade" aria-hidden="true"/>
    <header className="title-cistern-header">
      <p>THE LOWER CISTERNS</p>
      <TitleMuteButton musicBlocked={musicBlocked}/>
    </header>
    <div className="title-cistern-inner">
      <div className="title-cistern-intro">
        <h1 id="strip-title-heading"><span>BELOW</span>{' '}<span className="title-cistern-the">THE</span>{' '}<span>BELL</span></h1>
        <p className="title-cistern-tagline">The water remembers every descent.</p>
      </div>
      <div className="title-cistern-actions">
        <label className="planner-pick">
          <span>Planner</span>
          <select value={planner} onChange={event=>onPlanner(event.target.value as FreePlanner)}>
            <option value="hill">Hill climbing</option>
            <option value="rules">Rules only</option>
            <option value="depth">Depth only</option>
          </select>
        </label>
        <div className="title-cistern-buttons">
          <button ref={button} type="button" className="title-cistern-start" onClick={onStart}>Descend <span aria-hidden="true">&#8595;</span></button>
          <button type="button" className="title-cistern-settings" onClick={onSimulate}>Simulations</button>
          {onSettings && <button type="button" className="title-cistern-settings" onClick={onSettings}>Settings</button>}
        </div>
        {art10&&<a href="/">Exit Art {art14?14:art13?13:art12?12:art11?11:10} preview</a>}
        <p className="title-cistern-keyhint">Press <kbd>Enter</kbd> or <kbd>Space</kbd></p>
      </div>
      <button type="button" className="title-cistern-help" onClick={()=>guide.current?.showModal()}>How to play</button>
      <dialog className="title-guide" ref={guide} aria-labelledby="guide-heading">
        <h2 id="guide-heading">Your first descent</h2>
        <p>Click a weapon rack to equip it, or walk up and press <kbd>E</kbd>. Head north past the bell to enter the dungeon.</p>
        <p>Clear every wave to open the next gate. Watch for enemies that counter the way you fight.</p>
        <ul aria-label="Controls">
          <li><kbd>WASD</kbd> Move</li><li><kbd>Shift</kbd> Sprint</li>
          <li><kbd>Mouse</kbd> Aim</li><li><kbd>Left click</kbd> Attack</li>
          <li><kbd>Space</kbd> Dodge</li><li><kbd>E</kbd> Interact</li>
          <li><kbd>Q</kbd> Use item</li><li><kbd>Esc / P</kbd> Pause and audio</li>
        </ul>
        <form method="dialog"><button className="title-cistern-settings">Back to title</button></form>
      </dialog>
    </div>
  </main>;
}
