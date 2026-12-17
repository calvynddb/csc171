// Claude Sonnet's original A/B/C motifs. All six pulse tunes are expanded into
// 24-bar hand-arranged suites below rather than repeating a 2- or 4-bar cell.
export const ROOM_THEME_CUES=['market','archive','cistern','foundry','crypt','boiler'] as const;
export type RoomScoreCue=typeof ROOM_THEME_CUES[number];

export interface Suite {
  bpm:number; duty:number; roots:readonly number[];
  a:readonly number[]; b:readonly number[]; c:readonly number[];
  meter:number; bars?:number;
}

export const ROOM_SUITES:Record<RoomScoreCue,Suite>={
  market:{bpm:144,duty:.5,meter:0,roots:[38,43,45,38],a:[74,81,83,77,76,79,78,74],b:[79,83,81,86,84,81,78,81],c:[86,79,77,82,81,76,73,74]},
  archive:{bpm:126,duty:.125,meter:1,roots:[40,36,45,47],a:[64,71,72,67,66,75,78,76],b:[72,76,79,78,83,81,78,75],c:[83,76,75,80,81,78,75,76]},
  cistern:{bpm:132,duty:.25,meter:2,roots:[43,39,41,38],a:[67,74,75,70,69,72,66,67],b:[70,74,77,75,82,81,77,78],c:[81,82,75,74,79,73,74,67]},
  foundry:{bpm:138,duty:.25,meter:3,roots:[36,44,46,43],a:[60,60,67,68,63,62,59,60],b:[63,68,72,70,75,74,77,71],c:[72,79,80,75,74,67,71,72]},
  crypt:{bpm:120,duty:.125,meter:4,roots:[33,41,38,40],a:[57,64,65,60,59,55,56,57],b:[60,62,63,64,69,67,71,68],c:[69,62,61,66,67,64,56,57]},
  boiler:{bpm:152,duty:.25,meter:5,roots:[41,42,39,36],a:[65,72,73,68,67,70,64,65],b:[68,67,72,71,75,74,79,76],c:[77,84,85,80,79,73,76,77]},
};

const rhythm=[
  [[1,4,7,10,13,15],[2,5,7,9,12,15],[1,3,6,9,12,14],[1,5,8,11,14]], // market: skipping shuffle
  [[1,3,7,11,13],[2,5,6,10,15],[3,4,8,11,16],[1,5,8,12,14]], // archive: clipped off-beats
  [[1,4,8,11,14],[2,6,9,11,15],[1,3,7,10,13],[1,6,9,12,15]], // cistern: overlapping waves
  [[1,3,5,9,12,14],[1,5,7,9,11,15],[1,4,7,9,13,16],[1,3,7,9,13]], // foundry: hammer + anvil
  [[1,4,7,11,15],[3,7,9,12,16],[1,2,7,10,14],[1,5,9,13,15]], // crypt: skittish answer
  [[1,3,4,7,10,13,15],[2,4,7,9,12,14,16],[1,3,6,9,10,12,15],[1,4,7,10,13,16]], // boiler: restless motor
] as const;
const bassRhythm=[
  [1,5,8,11,15],[1,4,8,11],[1,6,9,12,15],[1,3,7,9,13],[1,7,9,12,15],[1,3,5,7,9,11,13,15],
] as const;
const drums=[
  '1:K 5:H 8:K 9:S 12:H 15:H','1:K 4:H 8:H 11:S 15:H','1:K 4:H 7:H 10:S 13:K 16:H',
  '1:K 4:H 6:K 9:S 11:K 13:H 15:S','1:K 4:H 7:H 9:S 13:H 16:H','1:K 3:H 5:S 7:H 9:K 11:H 13:S 15:H',
] as const;

export function arrangeSuite(s:Suite) {
  const lead:string[]=[],bass:string[]=[],noise:string[]=[];
  const total=s.bars??24;
  const write=(onset:number,note:number,length:number)=>onset+':'+note+'('+length+')';
  for(let bar=0;bar<total;bar++) {
    const progress=bar/total, local=bar%4, section=Math.floor(bar/4);
    // A, varied A, B, bridge, return, turnaround. Preserve the first bar's
    // signature; later bars change register, contour, accent and cadence.
    const cell=progress>=5/6?s.c:progress>=1/3&&progress<2/3?s.b:s.a;
    const turn=bar===total-1, cadence=local===3;
    const root=turn?s.roots[0]:s.roots[(local+(section===3?2:0))%s.roots.length]!;
    const onsets=turn?[1,5,9,13]:rhythm[s.meter][(local+(section===1||section===3?1:0))%4]!;
    const shift=section===1&&local===2?-12:section===3&&local%2===0?-12:0;
    lead.push(onsets.map((onset,i)=>{
      const idx=(local*2+i+(section===1?1:section===3?3:0))%cell.length;
      const pitch=turn&&i===3 ? s.a[0] : cell[idx]!+shift;
      const next=onsets[i+1]??17, duration=Math.max(1,Math.min(next-onset,(s.meter===1||s.meter===5)?2:3));
      return write(onset,pitch,turn&&i===3?4:duration);
    }).join(' '));
    const bOnsets=turn?[1,9,13]:bassRhythm[s.meter];
    bass.push(bOnsets.map((onset,i)=>{
      const offsets=section===3?[0,0,12,7,0]:cadence?[0,7,12,7,0]:[0,7,0,12,7];
      const note=(turn&&i===2?s.roots[0]!:root)+offsets[i%offsets.length]!;
      return write(onset,note,Math.min((bOnsets[i+1]??17)-onset,s.meter===5?2:4));
    }).join(' '));
    noise.push(turn?'1:K 7:H 11:S 13:K 15:H 16:H':
      section===3&&local%2===0?'1:K 8:H 15:S':
      drums[s.meter]+(cadence&&!drums[s.meter].includes('16:')?' 16:H':''));
  }
  return {bpm:s.bpm,duty:s.duty,bars:total,lead:lead.join('|'),bass:bass.join('|'),noise:noise.join('|')};
}

