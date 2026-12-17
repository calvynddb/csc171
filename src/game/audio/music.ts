import { useLayoutEffect, useState } from 'react';
import { isSoundMuted } from './soundFx.ts';

const KEY='btb-music-volume', DEFAULT_VOLUME=.20;
let volume=DEFAULT_VOLUME;
try {
  const saved=globalThis.localStorage?.getItem(KEY);
  if(saved!==null && saved!==undefined && saved.trim()!=='' && Number.isFinite(Number(saved))) volume=clamp(Number(saved));
} catch { /* Optional storage. */ }
function clamp(value:number) { return Math.min(1,Math.max(0,value)); }
export function getMusicVolume() { return volume; }
export function setMusicVolume(value:number) {
  if(!Number.isFinite(value)) return;
  volume=clamp(value);
  try { globalThis.localStorage?.setItem(KEY,String(volume)); } catch { /* Optional storage. */ }
  unlockGameMusic();
}

type Cue = 'title' | 'descent' | 'combat';
let player:HTMLAudioElement|undefined;
let active:{cue:Cue;paused:boolean;gain:number;setBlocked:(blocked:boolean)=>void}|undefined;

export function unlockGameMusic() {
  if (!active || active.paused || document.hidden || isSoundMuted() || !volume) {
    player?.pause();
    return;
  }
  const src=`/audio/${active.cue==='title'?'landing':active.cue}.wav`;
  player ??= new Audio();
  if(player.getAttribute('src')!==src) {
    player.pause();
    player.src=src;
    player.loop=true;
  }
  player.volume=clamp(volume*active.gain);
  const track=active;
  if(player.paused) void player.play().then(()=>{
    if(active===track) track.setBlocked(false);
  }).catch(error=>{
    if(active===track && error.name==='NotAllowedError' && player?.paused) track.setBlocked(true);
  });
}

export function useGameScore(cue:Cue|undefined,paused=false,gain=1) {
  const [blocked,setBlocked]=useState(false);
  useLayoutEffect(()=>{
    if(!cue)return;
    const track={cue,paused,gain,setBlocked};
    active=track;
    unlockGameMusic();
    window.addEventListener('pointerdown',unlockGameMusic);
    window.addEventListener('keydown',unlockGameMusic);
    document.addEventListener('visibilitychange',unlockGameMusic);
    return ()=>{
      if(active===track){active=undefined;player?.pause();}
      window.removeEventListener('pointerdown',unlockGameMusic);
      window.removeEventListener('keydown',unlockGameMusic);
      document.removeEventListener('visibilitychange',unlockGameMusic);
    };
  },[cue,paused,gain]);
  return blocked;
}
