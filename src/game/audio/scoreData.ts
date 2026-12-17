// Original pulse/triangle score. Claude Sonnet supplied the D–A–B♭–F–E motif and cue patterns.
import { arrangeSuite, ROOM_SUITES, ROOM_THEME_CUES } from './roomScores.ts';
import type { RoomScoreCue } from './roomScores.ts';
export type ScoreCue = 'title'|'lobby'|'explore'|'combat'|'shrine'|'boss'|'victory'|'death'|RoomScoreCue;
type Drum='K'|'S'|'H';
export type ScoreNote={at:number;note:number;steps:number;voice:'lead'|'bass'}|{at:number;note:Drum;steps:number;voice:'noise'};
interface CuePattern {bpm:number;bars:number;duty:number;lead:string;bass:string;noise?:string;oneShot?:true}

const roomPatterns=Object.fromEntries(ROOM_THEME_CUES.map(theme=>[theme,arrangeSuite(ROOM_SUITES[theme])])) as Record<RoomScoreCue,CuePattern>;
const PATTERNS:Record<ScoreCue,CuePattern>={
  ...roomPatterns,
  title:arrangeSuite({bpm:104,bars:16,duty:.25,meter:2,roots:[38,34,43,45],
    a:[62,69,70,65,64,67,61,62],b:[65,72,74,71,69,65,67,64],c:[74,77,76,75,69,65,61,62]}),
  lobby:arrangeSuite({bpm:115,bars:16,duty:.5,meter:0,roots:[46,41,43,45],
    a:[65,69,74,72,67,64,65,62],b:[70,74,79,77,76,72,74,69],c:[77,74,70,69,65,67,64,65]}),
  explore:arrangeSuite({bpm:106,bars:16,duty:.125,meter:1,roots:[38,45,43,33],
    a:[62,69,65,64,67,65,60,62],b:[70,74,69,67,65,67,72,69],c:[73,70,67,64,61,63,60,62]}),
  combat:arrangeSuite({bpm:141,duty:.25,meter:3,roots:[38,36,34,33],
    a:[62,69,70,65,64,60,61,62],b:[65,70,74,72,69,67,64,67],c:[76,72,71,67,65,64,61,62]}),
  shrine:arrangeSuite({bpm:94,bars:16,duty:.5,meter:4,roots:[43,39,46,38],
    a:[67,74,75,70,69,67,65,67],b:[75,79,77,74,72,70,72,69],c:[79,75,74,72,70,66,69,67]}),
  boss:arrangeSuite({bpm:134,duty:.25,meter:3,roots:[36,32,31,37],
    a:[60,60,67,68,63,62,61,60],b:[72,67,71,68,70,66,61,63],c:[75,73,72,68,66,61,59,60]}),
  victory:{bpm:104,bars:2,duty:.5,oneShot:true,lead:'1:62(2) 3:69(2) 5:71(4) 11:66(2) 13:64(4) | 1:66(4) 5:69(12)',bass:'1:38(4) 5:43(6) 11:45(6) | 1:38(16)',noise:'1:K | 1:H 5:H'},
  death:{bpm:54,bars:2,duty:.125,oneShot:true,lead:'1:74(5) 7:69(5) 13:70(4) | 5:53(4) 11:52(6)',bass:'1:38(8) 9:37(8) | 1:36(8) 9:35(8)',noise:'1:K'},
};
export const CUES=Object.fromEntries(Object.entries(PATTERNS).map(([name,p])=>{
  const steps:Array<ScoreNote[]> = Array.from({length:p.bars*16},()=>[]);
  for (const voice of ['lead','bass','noise'] as const) (p[voice]??'').split('|').forEach((bar,b)=>{
    for(const cue of bar.trim().split(/\s+/)){
      const m=/^(\d+):(\d+|[KSH])(?:\((\d+)\))?$/.exec(cue);
      if(!m) continue;
      const at=b*16+Number(m[1])-1, duration=Number(m[3]??1);
      steps[at].push(voice==='noise' ? {at,steps:duration,note:m[2] as Drum,voice} : {at,steps:duration,note:Number(m[2]),voice});
    }
  });
  return [name,{steps,duty:p.duty,bpm:p.bpm,oneShot:!!p.oneShot}];
})) as Record<ScoreCue,{steps:ScoreNote[][];duty:number;bpm:number;oneShot:boolean}>;

/** Stable scenes: danger follows the fight, not an individual enemy's attack or aim. */
export function scoreCueFor({inRun,landmark,roomTheme,gateOpen,activeBoss,dead,victory}:{
  inRun:boolean; landmark?:string; roomTheme?:RoomScoreCue; gateOpen?:boolean; activeBoss?:boolean; dead?:boolean; victory?:boolean;
}):ScoreCue {
  if(dead) return 'death';
  if(victory) return 'victory';
  if(!inRun) return 'lobby';
  if(landmark==='shrine') return 'shrine';
  if(activeBoss) return 'boss';
  if(roomTheme&&landmark!=='bell') return roomTheme;
  return gateOpen===false&&landmark!=='bell'?'combat':'explore';
}

