import { GameAudioControls } from './GameAudioControls.tsx';
import { DEFAULT_GAME_PREFERENCES } from './gamePreferences.ts';
import type { GamePreferences } from './gamePreferences.ts';
import './gamePreferences.css';

export function PlayPreferences({value,reduced,onChange}:{value:GamePreferences;reduced:boolean;onChange:(value:GamePreferences)=>void}) {
  function set<K extends keyof GamePreferences>(key:K,next:GamePreferences[K]) { onChange({...value,[key]:next}); }
  return <div className="play-preferences">
    <GameAudioControls/>
    <fieldset>
      <legend>Display &amp; effects</legend>
      {reduced&&<p>Your device’s reduced-motion preference disables animation, flashing, and shake.</p>}
      <label className="play-lighting"><span>Lighting</span><select value={value.lighting} onChange={e=>set('lighting',e.target.value as GamePreferences['lighting'])}><option value="atmospheric">Atmospheric</option><option value="clear">Brighter</option><option value="classic">Classic</option></select></label>
      <label className="play-shake"><span>Brightness</span><input type="range" min={85} max={130} step={5} disabled={value.lighting==='classic'} value={value.brightness} onChange={e=>set('brightness',e.target.valueAsNumber)}/><output>{value.brightness}%</output></label>
      <label><input type="checkbox" checked={value.effects&&!reduced} disabled={reduced} onChange={e=>set('effects',e.target.checked)}/> Ambient animation</label>
      <label><input type="checkbox" checked={value.flash&&!reduced} disabled={reduced} onChange={e=>set('flash',e.target.checked)}/> Hit flashes</label>
      <label className="play-shake"><span>Camera shake</span><input type="range" min={0} max={100} step={5} value={reduced||!value.effects?0:value.shake} disabled={reduced||!value.effects} onChange={e=>set('shake',e.target.valueAsNumber)}/><output>{reduced||!value.effects?0:value.shake}%</output></label>
      <label><input type="checkbox" checked={value.numbers} onChange={e=>set('numbers',e.target.checked)}/> Damage numbers</label>
      <label><input type="checkbox" checked={value.contrast} onChange={e=>set('contrast',e.target.checked)}/> High-contrast player outline</label>
    </fieldset>
    <fieldset>
      <legend>Controls &amp; focus</legend>
      <label><input type="checkbox" checked={value.toggleSprint} onChange={e=>set('toggleSprint',e.target.checked)}/> Press Shift once to toggle sprint</label>
      <label><input type="checkbox" checked={value.pauseOnBlur} onChange={e=>set('pauseOnBlur',e.target.checked)}/> Pause when the game loses focus</label>
      <p>WASD or arrow keys move. Mouse aims and fires. Space dodges. E interacts. Esc pauses.</p>
    </fieldset>
    <p className="play-credits">Chiptunes by <a href="https://opengameart.org/content/15-melodic-rpg-chiptunes" target="_blank" rel="noreferrer">Aureolus_Omicron</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0</a></p>
    <button type="button" className="play-reset" onClick={()=>onChange({...DEFAULT_GAME_PREFERENCES})}>Reset display and controls</button>
  </div>;
}

