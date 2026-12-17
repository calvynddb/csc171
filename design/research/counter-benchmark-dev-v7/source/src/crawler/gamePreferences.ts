import type { LightingMode } from './roomLighting.ts';

export interface GamePreferences { effects:boolean; flash:boolean; shake:number; numbers:boolean; contrast:boolean; pauseOnBlur:boolean; toggleSprint:boolean; lighting:LightingMode; brightness:number }
export const GAME_PREFERENCES_KEY='btb-game-preferences-v1';
export const DEFAULT_GAME_PREFERENCES:GamePreferences={effects:true,flash:true,shake:100,numbers:true,contrast:false,pauseOnBlur:true,toggleSprint:false,lighting:'atmospheric',brightness:100};

export function decodeGamePreferences(raw:string|null):GamePreferences {
  try {
    const value=JSON.parse(raw??'null');
    if(!value||typeof value!=='object') return {...DEFAULT_GAME_PREFERENCES};
    const fallback=DEFAULT_GAME_PREFERENCES;
    const flag=(key:Exclude<keyof GamePreferences,'shake'|'lighting'|'brightness'>)=>typeof value[key]==='boolean'?value[key] as boolean:fallback[key];
    const shake=typeof value.shake==='number'&&Number.isFinite(value.shake)?Math.max(0,Math.min(100,Math.round(value.shake))):fallback.shake;
    const lighting:LightingMode=value.lighting==='clear'||value.lighting==='classic'?value.lighting:'atmospheric';
    const brightness=typeof value.brightness==='number'&&Number.isFinite(value.brightness)?Math.max(85,Math.min(130,Math.round(value.brightness))):fallback.brightness;
    return {lighting,brightness,shake,effects:flag('effects'),flash:flag('flash'),numbers:flag('numbers'),contrast:flag('contrast'),pauseOnBlur:flag('pauseOnBlur'),toggleSprint:flag('toggleSprint')};
  } catch { return {...DEFAULT_GAME_PREFERENCES}; }
}
export function loadGamePreferences():GamePreferences {
  try {return decodeGamePreferences(localStorage.getItem(GAME_PREFERENCES_KEY));}
  catch {return {...DEFAULT_GAME_PREFERENCES};}
}
export function saveGamePreferences(value:GamePreferences):void {
  try {localStorage.setItem(GAME_PREFERENCES_KEY,JSON.stringify(value));}
  catch { /* Private browsing may deny storage; the current session still works. */ }
}
export function lightingPreferences(player:GamePreferences) {
  return {lightingMode:player.lighting,lightingBrightness:player.brightness};
}
export function motionPreferences(player:GamePreferences,reduced:boolean) {
  const motion=player.effects&&!reduced;
  return {motion,flash:player.flash&&!reduced,shakeScale:motion?player.shake/100:0,damageNumbers:player.numbers};
}

