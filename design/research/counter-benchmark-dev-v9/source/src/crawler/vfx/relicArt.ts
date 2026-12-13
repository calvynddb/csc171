// Claude Sonnet art direction: "Brass in the Drain", 24px silhouettes, hard corners, iron rivets.
import { RELIC_PROP_RASTERS } from './relicProps.ts';
type Ink=CanvasRenderingContext2D;
export type RelicPalette=string|readonly string[];
export type RelicIconKind='shrine'|'forge'|'form'|'tuning';
export interface RelicIconStyle { palette?:RelicPalette; category?:string; kind?:RelicIconKind; physical?:boolean; finish?:'force'|'cadence'|'tune' }
export interface RelicPedestalStyle extends RelicIconStyle { kind:'shrine'|'forge'; id?:string; focused?:boolean; spent?:boolean }

const palettes:Record<string,string>={
  brass:'#d4a352',gold:'#d4a352',amber:'#efbd75',ember:'#e58e67',fire:'#e58e67',blood:'#da7c85',red:'#da7c85',coral:'#e08d85',
  jade:'#91bd9c',green:'#91bd9c',moss:'#91bd9c',verdigris:'#70c4b9',tide:'#83cbd3',water:'#83cbd3',cyan:'#83cbd3',teal:'#83cbd3',
  violet:'#afa2d3',arcane:'#afa2d3',purple:'#afa2d3',steel:'#adbac1',iron:'#adbac1',bone:'#e0d4b9',salt:'#e0d4b9',
  defense:'#98c5b9',utility:'#c2a4d4',mobility:'#96cad4',room:'#92c8b4',attack:'#e7a476',offense:'#e7a476',
};
function pigment(id:string,palette:RelicPalette|undefined,category?:string,kind?:RelicIconKind):string {
  const p=typeof palette==='string'?palette:palette?.at(-1);
  if(p?.startsWith('#')) return p;
  return palettes[p?.toLowerCase()??'']??palettes[category?.toLowerCase()??'']??(kind==='forge'||kind==='form'?'#d4a352':kind==='tuning'?'#83cbd3':
    Object.values(palettes)[hash(id)%Object.values(palettes).length]);
}
const hash=(s:string)=>{let h=0x45d9f3b; for(let i=0;i<s.length;i++)h=(Math.imul(h,31)+s.charCodeAt(i))|0; return h>>>0;};
const rect=(c:Ink,x:number,y:number,w:number,h:number)=>c.fillRect(x,y,w,h);

const pigment16:Record<string,string>={
  x:'#111a23','1':'#405158','2':'#657982','3':'#a3b9bd',b:'#70443b',o:'#b9854d',y:'#f2bd6a',
  t:'#2a5357',c:'#43888a',a:'#7cc4b8',r:'#a65649',p:'#514759',m:'#9a7185',s:'#876749',w:'#eee3c1',h:'#fff0c8',
};
type RelicProp=keyof typeof RELIC_PROP_RASTERS;
const PROPS:Record<string,RelicProp>={
  forge:'forgeUltimate',wallringer:'forgeEcho',pendulum:'forgeEcho',longClapper:'forgeEcho',quickClapper:'forgeEcho',
  tackline:'forgeReed',runningReservoir:'forgeReed',barbedPins:'forgeReed',overpressure:'forgeReed',
  reefMaker:'forgeFan',splitJaw:'forgeFan',saddleReef:'forgeFan',wideBite:'forgeFan',
  countertine:'forgeLance',harborVault:'forgeLance',steelAnswer:'forgeLance',dockline:'forgeLance',
  bankKiln:'forgeMortar',coldKiln:'forgeMortar',hardClay:'forgeMortar',wideClay:'forgeMortar',
  wallPin:'forgeDisk',orbitHitch:'forgeDisk',deepHook:'forgeDisk',quickCatch:'forgeDisk',
};

export function relicPropRaster(id:string,physical=false) {
  return Object.hasOwn(RELIC_PROP_RASTERS,id)?RELIC_PROP_RASTERS[id as RelicProp]:physical?RELIC_PROP_RASTERS[PROPS[id]]:undefined;
}
function paintRelicProp(c:Ink,rows:readonly string[],finish:RelicIconStyle['finish']) {
  // Reforge metals, not the shape: the same blade or cartridge reads across its two finishing offers.
  const tint=finish==='cadence'?{o:'#538a8e',y:'#9edcd7',h:'#e1fbde'}:finish==='force'?{o:'#c88e50',y:'#ffce81'}:
    finish==='tune'?{b:'#6b4e5f',o:'#a47b85',y:'#e2a7a4'}:undefined;
  for(let y=0;y<rows.length;y++) {
    const row=rows[y];
    for(let x=0;x<row.length;){
      const p=row[x];let end=x+1;
      while(row[end]===p)end++;
      if(p!=='.'){
        c.fillStyle=(tint as Record<string,string>|undefined)?.[p]??pigment16[p];
        rect(c,x+4,y+3,end-x,1);
      }
      x=end;
    }
  }
}

// Sonnet's four seeded corner treatments. Core silhouettes below never depend on seeded details.
function traceRelicAccent(ctx:CanvasRenderingContext2D,seed:number,ink:string):void {
  let h=Math.imul((seed|0)^0x5f356495,0x2c1b3c6d)>>>0;
  h=(h^(h>>>15))>>>0;
  const motifs=[
    [[0,0,4,1],[0,1,1,3]],
    [[1,0,2,4],[0,1,4,2]],
    [[0,0,2,1],[1,1,1,2],[2,2,2,1]],
    [[0,1,4,1],[1,2,2,2]],
  ];
  const motif=motifs[(h>>>1)&3],rising=(h&1)===1;
  ctx.save();ctx.fillStyle=ink;
  for(const end of [0,1]){
    const right=end===1,bottom=rising?!right:right;
    for(const [x,y,w,height] of motif)ctx.fillRect(right?23-x-w:1+x,bottom?23-y-height:1+y,w,height);
  }
  ctx.restore();
}
type PixelRect=readonly [number,number,number,number];
type Glyph=(c:Ink)=>void;
function pixels(shape:readonly PixelRect[]):Glyph {return c=>{for(const [x,y,w,h] of shape)rect(c,x,y,w,h);};}
// Geometry lives in the 5..19 safe block; metadata accent remains outside it.
const motifs={
  blade:pixels([[6,15,3,3],[8,13,3,3],[10,11,3,3],[12,9,3,3],[14,7,5,4],[7,11,2,3],[11,15,2,2],[5,17,3,2]]),
  hook:pixels([[12,5,3,10],[14,6,4,2],[16,8,2,3],[10,14,4,3],[7,15,4,3],[5,12,3,4],[5,10,2,2]]),
  shield:pixels([[6,6,12,3],[6,8,2,6],[16,8,2,6],[8,13,2,3],[14,13,2,3],[10,15,4,3],[11,9,2,5]]),
  drop:pixels([[11,5,2,3],[9,8,6,3],[7,11,10,5],[9,16,6,2],[14,11,4,3]]),
  spark:pixels([[13,5,4,3],[11,8,4,3],[9,11,7,2],[9,13,4,3],[7,16,4,3]]),
  ring:pixels([[8,6,8,2],[8,16,8,2],[6,8,2,8],[16,8,2,8],[7,7,2,2],[15,7,2,2],[7,15,2,2],[15,15,2,2],[10,10,4,4]]),
  eye:pixels([[9,6,6,2],[9,16,6,2],[7,8,2,2],[15,8,2,2],[5,10,2,4],[17,10,2,4],[7,14,2,2],[15,14,2,2],[10,9,4,6]]),
  heart:pixels([[7,7,4,2],[13,7,4,2],[5,9,14,4],[7,13,10,2],[9,15,6,2],[11,17,2,2]]),
  wave:pixels([[5,14,3,3],[8,12,3,3],[11,8,3,5],[13,6,5,3],[16,8,3,3],[12,15,3,2],[15,13,4,2],[8,17,5,2]]),
  bell:pixels([[10,5,4,3],[8,8,8,2],[7,10,10,2],[6,12,12,4],[5,15,14,2],[10,17,4,2]]),
  mine:pixels([[7,11,10,6],[9,8,6,3],[5,14,2,3],[17,14,2,3],[9,17,6,2],[15,5,2,4],[17,5,2,2]]),
  crate:pixels([[5,7,14,3],[6,10,2,7],[16,10,2,7],[5,17,14,2],[8,10,3,2],[13,10,3,2],[10,12,4,3],[8,15,3,2],[13,15,3,2]]),
  lock:pixels([[8,5,8,2],[7,7,2,5],[15,7,2,5],[5,11,6,8],[13,11,6,8],[11,11,2,2],[11,16,2,3]]),
  chalk:pixels([[5,17,3,2],[8,15,3,3],[10,13,3,3],[12,11,3,3],[14,9,3,3],[16,7,3,3],[5,7,6,2],[5,10,3,2],[14,16,5,2]]),
  crown:pixels([[5,7,3,10],[16,7,3,10],[8,10,3,3],[13,10,3,3],[10,6,4,7],[6,15,12,3]]),
  shell:pixels([[9,5,6,2],[7,7,2,2],[15,7,2,2],[5,9,3,6],[16,9,3,6],[7,15,10,4],[9,8,2,7],[13,8,2,7],[11,11,2,6]]),
  net:pixels([[5,5,3,3],[16,5,3,3],[5,16,3,3],[16,16,3,3],[11,7,2,10],[7,11,10,2],[8,8,2,2],[14,8,2,2],[8,14,2,2],[14,14,2,2]]),
  lantern:pixels([[9,5,6,3],[7,8,10,2],[7,10,2,7],[15,10,2,7],[9,16,6,3],[11,11,2,4]]),
  boot:pixels([[9,5,6,8],[7,10,3,6],[9,13,6,5],[14,15,5,4],[5,17,12,2]]),
  wings:pixels([[5,6,3,7],[16,6,3,7],[7,9,3,7],[14,9,3,7],[9,12,6,5],[11,15,2,4]]),
  split:pixels([[11,10,2,9],[9,8,2,4],[13,8,2,4],[6,5,6,3],[13,5,6,3],[5,5,3,6],[16,5,3,6]]),
  star:pixels([[11,5,2,14],[5,11,14,2],[8,8,2,2],[14,8,2,2],[8,14,2,2],[14,14,2,2],[9,9,6,6]]),
  gears:pixels([[10,5,4,2],[10,17,4,2],[5,10,2,4],[17,10,2,4],[7,7,3,3],[14,7,3,3],[7,14,3,3],[14,14,3,3],[10,10,4,4]]),
  anvil:pixels([[5,9,14,4],[7,13,10,2],[9,15,6,2],[7,17,10,3],[10,5,4,2]]),
  tune:pixels([[6,5,2,14],[11,5,2,14],[16,5,2,14],[5,8,4,3],[10,13,4,3],[15,7,4,3]]),
  bolt:pixels([[7,5,10,3],[9,8,6,3],[8,11,8,2],[9,13,6,2],[8,15,8,2],[10,17,4,2]]),
  flame:pixels([[12,5,2,4],[10,8,5,4],[7,10,4,5],[14,10,3,6],[6,14,12,3],[8,17,8,2],[10,11,4,4]]),
  hourglass:pixels([[6,5,12,2],[6,17,12,2],[7,7,3,3],[14,7,3,3],[10,10,4,4],[7,14,3,3],[14,14,3,3]]),
  mask:pixels([[5,7,14,3],[5,10,3,5],[16,10,3,5],[7,15,10,3],[9,11,2,2],[13,11,2,2],[11,13,2,4]]),
  anchor:pixels([[10,5,4,3],[11,8,2,9],[8,9,8,2],[5,12,3,4],[16,12,3,4],[7,15,4,3],[13,15,4,3],[10,17,4,2]]),
  gate:pixels([[5,5,14,3],[6,8,2,10],[16,8,2,10],[9,8,2,9],[13,8,2,9],[6,17,12,2]]),
  door:pixels([[8,5,8,3],[6,8,3,3],[15,8,3,3],[6,11,3,8],[15,11,3,8],[6,17,12,2],[12,13,2,2]]),
  tally:pixels([[5,6,2,12],[9,6,2,12],[13,6,2,12],[17,6,2,12],[5,14,5,2],[10,12,5,2],[14,10,5,2]]),
  ripple:pixels([[9,5,6,2],[6,8,3,2],[15,8,3,2],[5,10,2,5],[17,10,2,5],[6,15,3,2],[15,15,3,2],[9,17,6,2],[10,10,4,4]]),
  return:pixels([[12,5,6,3],[16,8,3,5],[14,12,5,3],[7,13,6,3],[6,10,3,5],[5,12,3,3],[8,16,3,3]]),
  hammer:pixels([[5,6,14,5],[11,11,2,8],[9,14,6,2],[8,17,8,2]]),
} satisfies Record<string,Glyph>;
type Motif=keyof typeof motifs;
const authored:Record<string,Motif>={
  anchorStep:'anchor',falseFootfall:'boot',wakeGate:'gate',lowDoor:'door',lastMeasure:'hourglass',
  witnessMark:'eye',borrowedShell:'shell',debtLantern:'lantern',borrowedTrap:'mine',sluiceChalk:'chalk',
  locksmithChalk:'lock',floodSalvage:'crate',undertone:'wave',sidelong:'wings',tailbeat:'ripple',
  returningFavors:'return',seamSpark:'spark',heldNote:'bell',undertowFuse:'flame',echoTally:'tally',
  wallringer:'bell',pendulum:'hourglass',tackline:'blade',runningReservoir:'drop',reefMaker:'shell',splitJaw:'split',
  countertine:'bolt',harborVault:'shield',bankKiln:'flame',coldKiln:'mine',wallPin:'hook',orbitHitch:'ring',
  longClapper:'bell',quickClapper:'hourglass',barbedPins:'net',overpressure:'spark',saddleReef:'shell',wideBite:'split',
  steelAnswer:'shield',dockline:'anchor',hardClay:'crate',wideClay:'ripple',deepHook:'hook',quickCatch:'return',
};
export function relicMotif(id:string,kind:RelicIconKind='shrine'):Motif {
  if(authored[id]) return authored[id];
  const key=id.toLowerCase();
  const families:readonly [RegExp,Motif][]=[
    [/bell|ringer|echo|toll/,'bell'],[/hook|recall|pin|harpoon/,'hook'],[/chalk|scrawl/,'chalk'],
    [/trident|split|fork|twin|flak/,'split'],[/ward|shell|plate|guard|vow/,'shield'],[/salvage|cache|stash/,'crate'],
    [/surge|spark|volt|thunder|charge|rail/,'spark'],[/tide|foam|flood|wake|wash|wave|current/,'wave'],
    [/poison|toxin|brine|drop|venom/,'drop'],[/kiln|ember|cinder|blast|heat|burn/,'flame'],
    [/heart|heal|life|mend/,'heart'],[/mine|trap|bomb|pot|cold/,'mine'],[/light|star|eye|gaze|lens/,'eye'],
    [/dart|blade|edge|needle|pierce|pike/,'blade'],[/rush|step|dash|stride|speed|swift/,'boot'],
    [/quiet|patient|wait|breath|quick|time/,'hourglass'],[/scope|sight|focus|aim/,'eye'],
    [/weight|heavy|strike|stone|hammer/,'hammer'],[/wire|net|thread|weave|chain/,'net'],[/ghost|shade|vapor/,'mask'],
    [/orbit|coil|ring|bounce|roll/,'ring'],[/forge|anvil/,'anvil'],[/tune|groove|polish|hot/,'tune'],
  ];
  for(const [match,m] of families)if(match.test(key))return m;
  return (Object.keys(motifs) as Motif[])[hash(id+kind)%Object.keys(motifs).length];
}

/** Shared pixel badge, centered on a world point; the same drawing also feeds UI and blessing VFX. */
export function paintRelicIcon(c:Ink,id:string,x:number,y:number,scale=1,style:RelicIconStyle={}) {
  const kind=style.kind??'shrine', tint=pigment(id,style.palette,style.category,kind);
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(scale,scale);c.translate(-12,-12);
  c.fillStyle='#10181e';rect(c,3,1,18,22);rect(c,1,3,22,18);
  c.fillStyle='#233139';rect(c,3,3,18,18);rect(c,5,2,14,2);rect(c,2,5,2,14);
  const detailed=relicPropRaster(id,style.physical||kind==='forge');
  if(detailed) {
    c.fillStyle='#111b23';rect(c,3,3,18,17);
    c.fillStyle='#09151c';rect(c,6,19,12,1);
    paintRelicProp(c,detailed,style.finish);
    c.fillStyle=style.finish==='cadence'?'#a0dbd3':style.finish==='tune'?'#e0a5a9':'#edc989';
    rect(c,kind==='tuning'?9:10,21,kind==='tuning'?6:4,1);
    c.restore();
    return;
  }
  c.fillStyle='#111b23';rect(c,5,5,14,14);
  traceRelicAccent(c,hash(id),tint);
  c.fillStyle='#08141a';c.save();c.translate(1,1);motifs[relicMotif(id,kind)](c);c.restore();
  c.fillStyle=tint;motifs[relicMotif(id,kind)](c);
  c.fillStyle=kind==='tuning'?'#9be7e2':kind==='form'||kind==='forge'?'#edc989':'#eddfc5';
  if(kind==='tuning'){rect(c,9,20,2,2);rect(c,13,20,2,2);}
  else if(kind==='form'||kind==='forge'){rect(c,9,20,6,2);}
  else {rect(c,11,20,2,2);}
  c.restore();
}

function slab(c:Ink,color:string,coordinates:readonly (readonly [number,number])[]) {
  c.beginPath();
  coordinates.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();c.fillStyle=color;c.fill();
}

/** A shore altar hovers the offering; a squat hot anvil holds the forge mark. */
export function paintRelicPedestal(c:Ink,x:number,y:number,style:RelicPedestalStyle,time=0,motion=true) {
  const forge=style.kind==='forge', id=style.id??(forge?'forge':'tideOffering');
  const tint=pigment(id,style.palette,style.category,style.kind);
  const phase=motion?((time%3.2)+3.2)%3.2/3.2:0.5;
  const lift=Math.round(3*(1-Math.abs(2*phase-1)));
  c.save();c.translate(Math.round(x),Math.round(y));
  c.fillStyle='#101a21a6';c.beginPath();c.ellipse(0,12,forge?30:24,8,0,0,Math.PI*2);c.fill();
  if(forge){
    slab(c,'#28323a',[[-28,-7],[-19,-12],[15,-12],[29,-7],[15,2],[12,11],[-13,11],[-14,2]]);
    slab(c,'#62737b',[[-28,-7],[-19,-12],[15,-12],[29,-7],[13,-4],[-13,-4]]);
    slab(c,'#3d4c53',[[-14,-4],[13,-4],[10,10],[-11,10]]);
    c.fillStyle='#b68047';rect(c,-12,2,24,2);
  }else{
    slab(c,'#263941',[[-15,-9],[15,-9],[20,-3],[17,11],[-17,11],[-20,-3]]);
    slab(c,'#56767a',[[-15,-9],[15,-9],[20,-3],[-20,-3]]);
    slab(c,'#405964',[[-17,-3],[17,-3],[14,10],[-14,10]]);
    c.fillStyle='#92a9a1';rect(c,-13,-3,26,1);
  }
  c.fillStyle=style.spent?'#5b625d':tint;
  for(const s of [-1,1]){rect(c,s*(forge?18:12)-1,-6,3,2);rect(c,s*8-1,4,3,2);}
  if(style.focused&&!style.spent){
    c.beginPath();c.ellipse(0,12,forge?31:25,9,0,0,Math.PI*2);c.strokeStyle=tint;c.lineWidth=2;c.stroke();
  }
  if(!style.spent) paintRelicIcon(c,id,0,-24-(motion?lift:2),style.focused?1.25:1,{...style});
  else {c.fillStyle='#192b34';rect(c,-4,-2,8,3);}
  c.restore();
}

// The state is read-only; expiry, collisions and block counts remain authoritative in their engines.
import type {Point} from '../planner.ts';
import type {RoomRelicState} from '../roomRelics.ts';
import type {LineForgeState} from '../forgeLine.ts';

const mint='#a9ebc8',warm='#ecc37b',chalk='#ccd2ff';
function oreLine(c:Ink,a:Point,b:Point,ink:string,width=2,dash:readonly number[]=[]) {
  c.beginPath();c.moveTo(Math.round(a.x),Math.round(a.y));c.lineTo(Math.round(b.x),Math.round(b.y));
  c.setLineDash([...dash]);c.strokeStyle=ink;c.lineWidth=width;c.stroke();c.setLineDash([]);
}
function oreMark(c:Ink,x:number,y:number,ink:string,size=4) {
  c.fillStyle='#101d25';rect(c,Math.round(x)-size-1,Math.round(y)-size-1,size*2+2,size*2+2);
  c.fillStyle=ink;rect(c,Math.round(x)-size,Math.round(y)-1,size*2,2);rect(c,Math.round(x)-1,Math.round(y)-size,2,size*2);
}
function roundMark(c:Ink,x:number,y:number,r:number,col:string,w=2,dash:readonly number[]=[]) {
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.setLineDash([...dash]);c.strokeStyle=col;c.lineWidth=w;c.stroke();c.setLineDash([]);
}
export function paintRelicWorld(c:Ink,state:RoomRelicState|undefined,tick:number,motion:boolean,sealHalf:number) {
  if(!state)return;
  c.save();
  const mark=state.sluice;
  if(mark&&!mark.spent) {
    const {x,y,w,h}=mark.wall;
    c.strokeStyle='#111c26';c.lineWidth=5;c.strokeRect(x+1,y+1,w-2,h-2);
    c.strokeStyle=chalk;c.lineWidth=2;c.setLineDash([7,5]);c.strokeRect(x+1,y+1,w-2,h-2);c.setLineDash([]);
    paintRelicIcon(c,'sluiceChalk',x+w/2,y+h-5,.65,{palette:chalk});
  }
  const lock=state.locksmith;
  if(lock&&(tick<=lock.closedUntil || (!lock.spent&&tick<=lock.armedUntil))) {
    const closed=tick<=lock.closedUntil;
    const dx=lock.axis==='y'?sealHalf:0, dy=lock.axis==='x'?sealHalf:0;
    const a={x:lock.x-dx,y:lock.y-dy},b={x:lock.x+dx,y:lock.y+dy};
    oreLine(c,a,b,'#0c1926',closed?10:4);
    oreLine(c,a,b,closed?'#8b96cd':chalk,closed?6:2,closed?[]:[7,6]);
    if(closed) for(let i=1;i<8;i++){
      const x=a.x+(b.x-a.x)*i/8,y=a.y+(b.y-a.y)*i/8;
      oreLine(c,{x:x-5,y:y-5},{x:x+5,y:y+5},chalk,1);
    }
    oreMark(c,a.x,a.y,chalk,4);oreMark(c,b.x,b.y,chalk,4);
    paintRelicIcon(c,'locksmithChalk',lock.x,lock.y-13,.64,{palette:chalk});
  }
  const crate=state.salvage;
  if(crate&&!crate.used){
    const {x,y}=crate,bob=motion?Math.round(Math.sin(tick/18)*2):0;
    c.fillStyle='#0e2432be';c.beginPath();c.ellipse(x,y+6,15,6,0,0,Math.PI*2);c.fill();
    slab(c,'#795a40',[[x-10,y-12+bob],[x+7,y-12+bob],[x+12,y-8+bob],[x+11,y+5+bob],[x-10,y+5+bob]]);
    slab(c,'#c39959',[[x-10,y-12+bob],[x+7,y-12+bob],[x+12,y-8+bob],[x-7,y-7+bob]]);
    c.fillStyle='#163836';rect(c,x-8,y-6+bob,17,3);rect(c,x-8,y+1+bob,17,2);
    c.fillStyle=warm;rect(c,x-6,y-10+bob,3,14);rect(c,x+4,y-10+bob,3,14);
    c.fillStyle='#a9decf';rect(c,x-13,y+5,6,2);rect(c,x+7,y+8,5,1);
    paintRelicIcon(c,'floodSalvage',x,y-25+bob,.63,{palette:chalk});
  }
  c.restore();
}
export function paintBorrowedRelicTrap(c:Ink,at:Point,friendly:boolean) {
  c.save();
  roundMark(c,at.x,at.y,17,'#071923',5);
  roundMark(c,at.x,at.y,17,friendly?mint:chalk,2,friendly?[]:[4,4]);
  paintRelicIcon(c,'borrowedTrap',at.x,at.y-23,.63,{palette:friendly?mint:chalk});
  c.restore();
}
export function paintLineForgeWorld(c:Ink,state:LineForgeState|undefined,tick:number) {
  if(!state)return;
  c.save();
  const pin=state.pin;
  if(pin&&pin.until>tick)oreMark(c,pin.x,pin.y,warm,5);
  const wire=state.wire;
  if(wire&&wire.until>tick){
    oreLine(c,wire.a,wire.b,'#142b20',5);
    oreLine(c,wire.a,wire.b,'#acd894',2);
    oreLine(c,wire.a,wire.b,'#f0ebbb',1,[3,8]);
    oreMark(c,wire.a.x,wire.a.y,warm,5);oreMark(c,wire.b.x,wire.b.y,warm,5);
  }
  for(const reef of state.reefs??[])if(reef.until>tick&&reef.blocks>0){
    const r=reef.radius;
    c.fillStyle='#243c36b9';c.beginPath();c.ellipse(reef.x,reef.y,r,r*.61,0,0,Math.PI*2);c.fill();
    for(const side of [-1,0,1]){
      const x=reef.x+side*r*.6,y=reef.y-3-Math.abs(side)*3;
      slab(c,'#807f62',[[x-5,y+6],[x-4,y-6],[x+1,y-11],[x+5,y-8],[x+6,y+7]]);
      slab(c,'#cda787',[[x-4,y-6],[x+1,y-11],[x+5,y-8],[x+1,y-5]]);
    }
    roundMark(c,reef.x,reef.y,r,'#c9c68d8d',1,[3,4]);
    for(let i=0;i<reef.blocks;i++){c.fillStyle='#e6d5a4';rect(c,Math.round(reef.x-(reef.blocks*5-2)/2)+5*i,Math.round(reef.y+9),3,2);}
  }
  c.restore();
}
export type ForgeRest='hung'|'staged'|'rolling'|'pinned'|'orbit';
export function paintForgeMooring(c:Ink,at:Point,phase:ForgeRest,prior?:Point) {
  const {x,y}=at;
  c.save();
  if(phase==='pinned'||phase==='hung'){
    for(const side of [-1,1]){
      oreLine(c,{x:x+side*5,y:y-4},{x:x+side*21,y:y-15},'#12212b',5);
      oreLine(c,{x:x+side*5,y:y-4},{x:x+side*21,y:y-15},phase==='hung'?warm:mint,2);
    }
  }else if(phase==='staged'){
    roundMark(c,x,y,20,'#1a2427',4);
    roundMark(c,x,y,20,warm,2,[5,6]);
    for(const side of [-1,1])oreMark(c,x+side*22,y,warm,3);
  }else if(phase==='orbit'&&prior){
    oreLine(c,{x:prior.x*1.7-x*.7,y:prior.y*1.7-y*.7},at,'#91decf8c',3);
  }else if(phase==='rolling') {
    c.fillStyle='#1c272cad';c.beginPath();c.ellipse(x,y+5,10,4,0,0,Math.PI*2);c.fill();
  }
  c.restore();
}
const FIT_SIGNS:Record<string,{ink:string;shape:'ward'|'cross'|'move'|'pulse'|'stamp'}>={
  hunterHook:{ink:'#73d7cf',shape:'stamp'},redSeal:{ink:'#91ebae',shape:'cross'},
  breaker:{ink:'#ffc58d',shape:'stamp'},returnStep:{ink:'#a3e7db',shape:'move'},
  shockClamp:{ink:'#f1bd76',shape:'pulse'},rainWard:{ink:'#a3ddf3',shape:'ward'},
  runner:{ink:'#a3e7db',shape:'move'},brand:{ink:'#ffad81',shape:'stamp'},
  verdict:{ink:'#ffe2a4',shape:'stamp'},lastLight:{ink:'#ffe8ac',shape:'ward'},
  seizeGround:{ink:'#8cdaba',shape:'pulse'},
};
export function paintFittingCue(c:Ink,x:number,y:number,age:number,motion:boolean,tag?:string):boolean {
  const sign=tag&&FIT_SIGNS[tag]; if(!sign) return false;
  const t=motion?Math.min(1,Math.max(0,age/25)):0;
  const r=sign.shape==='pulse'?20+Math.round(t*33):13+Math.round(t*8);
  c.save(); c.translate(Math.round(x),Math.round(y)); c.globalAlpha=1-t*.75;
  const pixel=(dx:number,dy:number,w:number,h:number)=>{
    c.fillStyle='#15222a';rect(c,dx-1,dy-1,w+2,h+2);
    c.fillStyle=sign.ink;rect(c,dx,dy,w,h);
  };
  switch(sign.shape){
    case 'ward':for(const side of [-1,1]){pixel(side*r-1,-12,3,18);pixel(side*(r-4)-2,-15,5,3);pixel(side*(r-4)-2,8,5,3);}break;
    case 'cross':pixel(-3,-29-Math.round(t*12),6,20);pixel(-9,-22-Math.round(t*12),18,6);break;
    case 'move':for(const side of [-1,1]){pixel(side*13-3,-3,6,2);pixel(side*20-3,-8,6,2);pixel(side*26-3,-13,6,2);}break;
    case 'pulse':for(let i=0;i<12;i++){const a=i*Math.PI/6;pixel(Math.round(Math.cos(a)*r)-2,Math.round(Math.sin(a)*r*.57)-1,4,2);}break;
    case 'stamp':for(const side of [-1,1]){pixel(side*r-1,-31,2,11);pixel(side*(r-4)-4,-34,7,2);pixel(side*(r-4)-4,-19,7,2);}break;
  }
  c.restore();return true;
}

export function paintForgeCue(c:Ink,x:number,y:number,age:number,motion:boolean) {
  c.save();
  const a=Math.min(1,age/20);
  const r=motion?5+Math.round(a*17):9;
  for(let i=0;i<4;i++){
    const sign=i<2?-1:1, dx=i%2===0?sign*r:0, dy=i%2===0?0:sign*r;
    c.fillStyle=i%2===0?warm:mint;
    if(motion)c.globalAlpha=1-.67*a;
    rect(c,Math.round(x+dx)-1,Math.round(y+dy)-1,dx?3:2,dx?2:3);
  }
  c.restore();
}

