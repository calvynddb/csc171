import type { CSSProperties } from 'react';
import type { Weapon } from './content.ts';
import './runHud.css';
import { art10, art10EquipmentHud, art10Url } from './art10.ts';

export interface RunHudProps {
  hp:number;
  maxHp:number;
  weapon?:Weapon;
  form?:string;
  tune?:string;
  weaponName?:string|null;
  passage?:number;
  inRun:boolean;
  motion:boolean;
}

const ATLAS=art10?art10Url('interface/run-hud.svg'):import.meta.env.BASE_URL+'sprites/run-hud.svg';
function HudIcon({id,className}:{id:string;className?:string}) {
  return <svg className={className} viewBox="0 0 16 16" aria-hidden="true"><use href={ATLAS+'#'+id}/></svg>;
}

export function RunHud({hp,maxHp,weapon,form,tune,weaponName,passage,inRun,motion}:RunHudProps) {
  const max=Math.max(1,maxHp);
  const life=Math.min(max,Math.max(0,hp));
  const fill=life/max;
  const pct={ '--run-life':(fill*100)+'%' } as CSSProperties;
  const icon=weapon&&art10EquipmentHud(weapon,form,tune);
  const low=fill<=.25;
  const visibleLife=life>0?Math.ceil(life):0;
  const visibleMax=Math.max(visibleLife,Math.ceil(max));

  return <aside className="runhud" aria-label="Player status" data-low={low} data-motion={motion}>
    <div className="runhud-main">
      <div className="runhud-mount" aria-hidden="true">
        <HudIcon id="endplate" className="runhud-end runhud-end-l"/>
        <HudIcon id="endplate" className="runhud-end runhud-end-r"/>
      </div>
      <div className="runhud-heart" aria-hidden="true"><HudIcon id={low?'heart-low':'heart'}/></div>
      <div className="runhud-gauge" role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={visibleMax} aria-valuenow={visibleLife}
        aria-valuetext={visibleLife+' of '+visibleMax+(low?', low health':'')} style={pct}>
        <div className="runhud-drain" aria-hidden="true"/>
        <div className="runhud-fill" aria-hidden="true"/>
        <span className="runhud-number" aria-hidden="true">{visibleLife}<span> / {visibleMax}</span></span>
      </div>
    </div>
    {(weaponName || (inRun && passage!==undefined)) && <div className="runhud-foot">
      {weaponName && <span className="runhud-weapon">{icon?<span aria-hidden="true" className="runhud-art10-weapon" style={{
        backgroundImage:'url('+art10Url(icon.path)+')',
        backgroundPosition:(-icon.column*18)+'px '+(-icon.row*18)+'px',
      }}/>:weapon&&<HudIcon id={weapon}/>}<span>{weaponName}</span></span>}
      {inRun && passage!==undefined && <span className="runhud-passage" aria-label={'Passage '+passage}><span aria-hidden="true"><HudIcon id="passage"/>{passage}</span></span>}
    </div>}
  </aside>;
}

export default RunHud;

