import { useEffect, useRef } from 'react';
import { TitleMuteButton } from './GameAudioControls.tsx';
import './titleScreen.css';
import { loadSpriteManifest, spriteFrame } from './art.ts';
import { art10, art11, art12, art13, art14, art10Url } from './art10.ts';

const art='/title/bell-cistern.svg';
const motionArt='/title/bell-cistern-motion.svg?v=ring';

export default function TitleScreen({reduced,onStart,onSettings,onStudy}:{reduced:boolean;onStart:()=>void;onSettings?:()=>void;onStudy?:()=>void}) {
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
      <TitleMuteButton/>
    </header>
    <div className="title-cistern-inner">
      <div className="title-cistern-intro">
        <h1 id="strip-title-heading"><span>BELOW</span>{' '}<span className="title-cistern-the">THE</span>{' '}<span>BELL</span></h1>
        <p className="title-cistern-tagline">The water remembers every descent.</p>
      </div>
      <div className="title-cistern-actions">
        <div className="title-cistern-buttons">
          <button ref={button} type="button" className="title-cistern-start" onClick={onStart}>Descend <span aria-hidden="true">&#8595;</span></button>
          {onSettings && <button type="button" className="title-cistern-settings" onClick={onSettings}>Settings</button>}
        </div>
        {art10&&<a href="/">Exit Art {art14?14:art13?13:art12?12:art11?11:10} preview</a>}
        {onStudy&&import.meta.env.DEV&&location.search===''&&<a className="title-cistern-settings" href="/?botTriplet=1">DEV Reed triplet</a>}
        {onStudy&&<button type="button" className="title-cistern-settings" onClick={onStudy}>Paired study</button>}
        <p className="title-cistern-keyhint">Press <kbd>Enter</kbd> or <kbd>Space</kbd></p>
      </div>
      <details className="title-cistern-help">
        <summary>Controls</summary>
        <ul aria-label="Controls">
          <li><kbd>WASD</kbd> Move</li><li><kbd>Shift</kbd> Sprint</li>
          <li><kbd>Mouse</kbd> Aim</li><li><kbd>Left click</kbd> Attack</li>
          <li><kbd>Space</kbd> Dodge</li><li><kbd>E</kbd> Interact</li>
          <li><kbd>Q</kbd> Use item</li><li><kbd>Esc / P</kbd> Pause and audio</li>
        </ul>
      </details>
    </div>
  </main>;
}
