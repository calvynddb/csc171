import { useEffect, useState } from 'react';
import { getMusicVolume, setMusicVolume, unlockGameMusic } from '../game/audio/music.ts';
import { getSfxVolume, isSoundMuted, setSfxVolume, setSoundMuted } from '../game/audio/soundFx.ts';

const MUTE_KEY='btb-audio-muted';

export function useCrawlerAudioMute() {
  useEffect(()=>{
    try {
      const saved=localStorage.getItem(MUTE_KEY);
      if(saved!==null) setSoundMuted(saved==='1');
    } catch { /* Optional browser storage. */ }
  },[]);
}

function useMuteToggle() {
  const [muted,setMuted]=useState(()=>{
    try { return (localStorage.getItem(MUTE_KEY) ?? (isSoundMuted()?'1':'0'))==='1'; }
    catch { return isSoundMuted(); }
  });
  const toggle=()=>{
    const next=!muted;
    setSoundMuted(next); setMuted(next);
    if(!next) unlockGameMusic();
    try { localStorage.setItem(MUTE_KEY,next?'1':'0'); } catch { /* Optional browser storage. */ }
  };
  return {muted,toggle};
}

export function TitleMuteButton() {
  const {muted,toggle}=useMuteToggle();
  return <button type="button" className="title-sound" onClick={toggle} aria-pressed={muted}>Mute all {muted?'on':'off'}</button>;
}

export function GameAudioControls() {
  const [music,setMusic]=useState(getMusicVolume);
  const [sfx,setSfx]=useState(getSfxVolume);
  const {muted,toggle}=useMuteToggle();
  return <fieldset className="audio-settings">
    <legend>Audio</legend>
    <label><span>Music</span><input type="range" min={0} max={100} value={Math.round(music*100)}
      aria-valuetext={`${Math.round(music*100)} percent`} onChange={event=>{const value=Number(event.currentTarget.value)/100; setMusicVolume(value); setMusic(value);}}/>
      <output aria-hidden="true">{Math.round(music*100)}%</output></label>
    <label><span>Sound effects</span><input type="range" min={0} max={100} value={Math.round(sfx*100)}
      aria-valuetext={`${Math.round(sfx*100)} percent`} onChange={event=>{const value=Number(event.currentTarget.value)/100; setSfxVolume(value); setSfx(value);}}/>
      <output aria-hidden="true">{Math.round(sfx*100)}%</output></label>
    <button type="button" onClick={toggle} aria-pressed={muted}>Mute all {muted?'on':'off'}</button>
  </fieldset>;
}

