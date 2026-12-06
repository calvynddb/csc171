import { WIDTH, HEIGHT, makeRng } from './planner.ts';
import type { Point, Rect } from './planner.ts';
import type { Affix, BossId, Item, Kind, Weapon, Perk } from './content.ts';
import { MAX_BACKING_SCALE } from './viewport.ts';

type Ink = CanvasRenderingContext2D;
const dark = '#20242b', shadow = '#444849', brass = '#c89051', gold = '#f2c77a', tide = '#7ad1bf';
const tiles = new Map<string, HTMLImageElement>();
let loadedTiles = 0;
export function artVersion() { return loadedTiles; }

function tile(c: Ink, name: string, x: number, y: number, size: number, opacity=1) {
  let img = tiles.get(name);
  if (!img) {
    img = new Image();
    tiles.set(name,img);
    img.onload = () => { loadedTiles++; };
    img.src = import.meta.env.BASE_URL + 'assets/' + name + '.png';
  }
  if (!img.complete || !img.naturalWidth) return;
  c.save(); c.globalAlpha *= opacity; c.imageSmoothingEnabled = false;
  c.drawImage(img,Math.round(x),Math.round(y),size,size);
  c.restore();
}
function box(c: Ink, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function pixels(c: Ink, parts: [string,number,number,number,number][]) {
  for (const [color,x,y,w,h] of parts) box(c,color,x,y,w,h);
}
function polygon(c: Ink, color: string, points: number[][]) {
  c.fillStyle=color; c.beginPath();
  points.forEach(([x,y],i) => i ? c.lineTo(x,y) : c.moveTo(x,y));
  c.closePath(); c.fill();
}
function ellipse(c: Ink, x: number, y: number, rx: number, ry: number, color: string) {
  c.fillStyle=color; c.beginPath(); c.ellipse(x,y,rx,ry,0,0,2*Math.PI); c.fill();
}
function glow(c: Ink, x: number, y: number, radius: number, color: string) {
  const light = c.createRadialGradient(x,y,0,x,y,radius);
  light.addColorStop(0,color); light.addColorStop(1,'transparent');
  c.fillStyle=light; c.fillRect(x-radius,y-radius,2*radius,2*radius);
}
function diamond(c:Ink,x:number,y:number,r:number,color:string) {
  polygon(c,color,[[x,y-r],[x+r,y],[x,y+r],[x-r,y]]);
}
export type Glyph = Weapon|Perk|Item|'bell'|'heart'|'dodge'|'lantern'|'empty';
// Sprites share a 32-pixel field and the same bronze, jade and shell palette.
export function glyph(c: Ink, id: Glyph, x: number, y: number, scale=1) {
  c.save(); c.translate(Math.round(x),Math.round(y)); c.scale(scale,scale);
  if (id==='echo' || id==='bell' || id==='secondEcho') {
    if (id==='echo') { c.rotate(-0.38); }
    const b = id==='secondEcho' ? '#76b8af' : brass, h = id==='secondEcho' ? '#bcdfc9' : gold;
    pixels(c,[[dark,-4,-14,8,4],[b,-3,-14,6,4],[dark,-7,-10,14,4],[b,-6,-10,12,4],
      [dark,-9,-7,18,10],[b,-8,-7,16,10],[h,-6,-7,4,9],['#96603d',4,-7,4,10],
      [dark,-11,2,22,6],[b,-10,2,20,4],[h,-10,2,17,2],[dark,-13,6,26,4],[h,-12,6,24,3],
      [dark,-3,10,6,4],[b,-2,10,4,4]]);
  } else if (id==='reed' || id==='quickRecovery') {
    c.rotate(-0.70);
    pixels(c,[[dark,-15,-6,29,10],['#4a7970',-11,-5,23,3],['#88cabc',-9,-6,22,2],
      ['#bf915a',-14,-2,25,4],[gold,-12,-2,2,5],[gold,4,-5,3,8],[dark,11,-7,4,11],
      ['#a9744a',-6,3,6,6],['#d4aa71',-6,3,3,3]]);
  } else if (id==='fan') {
    polygon(c,dark,[[-14,-3],[-12,-9],[-5,-13],[3,-14],[11,-10],[15,-5],[1,13],[-2,13]]);
    for (const [i,col] of ['#a66f71','#cc9091','#e8b4a1','#c38788','#db9c9b'].entries()) {
      const a = -2.5+i*0.48, b=a+0.44;
      polygon(c,col,[[0,10],[Math.round(19*Math.cos(a)),Math.round(10+23*Math.sin(a))],
        [Math.round(19*Math.cos(b)),Math.round(10+23*Math.sin(b))]]);
    }
    box(c,gold,-3,8,6,5);
  } else if (id==='heart') {
    polygon(c,'#d98678',[[-12,-7],[-7,-10],[-2,-10],[0,-7],[3,-10],[8,-10],[12,-6],[12,-1],[0,11],[-12,-1]]);
    box(c,'#f7b5a0',-8,-7,5,3);
  } else if (id==='dodge' || id==='wakeStep') {
    for(let i=0;i<2;i++) polygon(c,i?tide:'#568c85',[[-12+i*9,-10],[-6+i*9,-10],[1+i*9,0],[-7+i*9,10],[-13+i*9,10],[-6+i*9,0]]);
  } else if (id==='lantern') {
    pixels(c,[[brass,-1,-15,2,5],[gold,-6,-10,12,2],[dark,-8,-8,16,3],[brass,-7,-5,14,13],
      ['#ffd492',-4,-4,8,10],['#fff3c2',-2,-2,4,6],[dark,-8,8,16,3],[brass,-4,11,8,2]]);
  } else if (ICON[id]) {
    ICON[id]!(c);
  } else {
    diamond(c,0,0,10,'#656757'); diamond(c,0,0,8,'#252e2d'); diamond(c,0,0,2,'#969980');
  }
  c.restore();
}
// Icons for the lance, mortar, chakram, and the perks and items without a bespoke shape above.
const ICON: Partial<Record<Glyph,(c:Ink)=>void>> = {
  lance: c => { c.rotate(-0.78); box(c,dark,-14,-3,27,7); box(c,gold,-13,-2,24,3); polygon(c,'#f0f7f6',[[10,-6],[18,0],[10,6]]); box(c,tide,-3,-5,4,10); },
  mortar: c => { ellipse(c,0,3,11,7,dark); ellipse(c,0,2,9,5,'#5b6a5f'); box(c,gold,-3,-9,6,5); box(c,dark,-7,-1,14,2); },
  chakram: c => { c.strokeStyle=tide; c.lineWidth=3; c.beginPath(); c.arc(0,0,8,0,Math.PI*2); c.stroke();
    for (const [x,y] of [[0,-12],[12,0],[0,12],[-12,0]]) diamond(c,x,y,3,'#cdf3ea'); },
  piercing: c => { box(c,dark,-13,-2,26,5); box(c,gold,-13,-1,24,3); polygon(c,gold,[[12,-6],[19,0],[12,6]]); },
  heavyShell: c => { ellipse(c,-5,2,6,8,'#e8b4a1'); ellipse(c,5,2,6,8,'#c38788'); box(c,dark,-6,-1,12,2); box(c,dark,-1,-8,2,18); },
  lanternHeart: c => { glyph(c,'heart',-3,2,0.7); glyph(c,'lantern',6,-4,0.5); },
  undertow: c => { c.strokeStyle=tide; c.lineWidth=3; for (const y of [-4,4]) { c.beginPath(); c.arc(0,y,9,Math.PI,0); c.stroke(); } },
  riptide: c => { c.strokeStyle=tide; c.lineWidth=3; c.beginPath(); c.arc(-4,0,7,Math.PI,0); c.stroke(); polygon(c,tide,[[4,-8],[12,0],[4,8]]); },
  brineSkin: c => { polygon(c,'#58b4c6',[[0,-12],[8,2],[5,9],[-5,9],[-8,2]]); box(c,'#cdf3ea',-4,0,3,4); },
  echoMark: c => { c.strokeStyle=gold; c.lineWidth=3; c.beginPath(); c.arc(0,0,9,0,Math.PI*2); c.stroke(); box(c,gold,-2,-2,4,4); },
  bellToll: c => glyph(c,'bell',0,0,0.7),
  stillWater: c => { c.strokeStyle=tide; c.lineWidth=2; for (const r of [4,8,12]) { c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.stroke(); } },
  smokeLantern: c => { ellipse(c,-4,2,8,6,'#8f979b'); ellipse(c,4,0,7,6,'#aab2b4'); ellipse(c,0,-4,6,5,'#c5cccd'); },
  tideWard: c => { polygon(c,'#568c85',[[-11,-10],[11,-10],[11,2],[0,12],[-11,2]]); polygon(c,tide,[[-7,-6],[7,-6],[7,2],[0,8],[-7,2]]); },
  anchorMine: c => { ellipse(c,0,0,8,8,'#434b4e'); for (const [x,y] of [[0,-11],[11,0],[0,11],[-11,0]]) diamond(c,x,y,3,dark); box(c,gold,-1,-1,2,2); },
  blinkShell: c => { box(c,gold,-12,-1,10,2); ellipse(c,5,0,6,6,'#e8b4a1'); box(c,dark,3,-1,4,2); },
};

// Pixel sprites: one 16x16 grid per actor. Animation frames are generated from these rows.
const PAL: Record<string,string> = { T:'#5fb3a8', K:dark, k:dark, s:'#6d7479', S:'#b9c0c2', b:brass, g:gold, t:'#3f8f85', m:'#a4ebce', r:'#ff967a',
  R:'#b5523f', w:'#fff1cd', o:'#7a5a3c', j:'#58715f', c:'#6f8fd6', v:'#8d6fb0', y:'#d9d2b0', p:'#c58c8c', e:'#151a1c', n:'#2b3a4a', a:'#f3cb86' };
export type SpriteId = Kind|BossId|'player';
export type SpriteState = 'idle'|'walk'|'dodge'|'fire'|'telegraph'|'active'|'recover'|'death'|'hop'|'land';
const FRAMES: Record<SpriteState,number> = { idle:3, walk:4, dodge:4, fire:3, telegraph:3, active:4, recover:3, death:4, hop:4, land:3 };
const GRIDS: Record<SpriteId,string[]> = {
  mudskipper: ['................','................','................','................','.....kkkkk......','...kkbbbbbkk....','..kbwkbbbwkbk...',
    '.kbbbbbbbbbbbk..','kbbbbbbbbbbbbbk.','kbbbbbbbbbbbbbk.','.kbbbbbbbbbbbk..','.kkbbkkkkkkbbk..','..kk........kk..'],
  warden: ['.....kkkkk......','...kksssssskk...','..ksSSSSSSSSsk..','.ksSSSkkkkSSSsk.','.ksSSkwwwwkSSsk.',
    '.ksSSkwkkwkSSsk.','.ksSSSkkkkSSSsk.','.ksSSSSSSSSSSsk.','..ksSSSSSSSSsk..','...ksSSkkSSsk...','....kksssskk....'],
  caster: ['......kkkk......','.....kvvvvk.....','.....kvwvvk.....','.....kvvvvk.....','....kkvvvvkk...a',
    '...kvvvkkvvvk..a','...kvvvvvvvvvk.a','..kvvvvvvvvvvk.a','..kvvvvvvvvvvk.a','.kvvvvvvvvvvvvk.','.kvvvvvvvvvvvvk.','kkkkkkkkkkkkkkk.'],
  lamprey: ['.......kkkk.....','......kTTTk....','.....kTTTTTk...','....kTwTwTTk...','...kTTTTTTTTk..','...kTwTTTTTTk..',
    '....kTTTTTTk...','.....kTTTTTk...','......kTTTk....','.......kTTk....','.......kTTk....','......kTTTk....','......kTTk.....','.......kk......'],
  acolyte: ['.....kkkkk......','....kjjjjjk.....','...kjjjjjjjk....','...kjjkkkjjk....','...kjjkyykjjk...','...kjjjyyyjjk.g.',
    '...kjjjjjjjk.gg.','....kjjjjjk..g..','...kjjjjjjjk....','..kjjjjjjjjjk...','..kjjjjjjjjjk...','..kkkkkkkkkkk...'],
  diver: ['.....kkkk.......','....kcccck......','...kcmmmmck.....','...kcmwmmck.....','...kcmmmmck.....','...kccccccck....',
    '...kcccccck.....','....kkkkkkk.....','...ksssssssk....','..ksssssssssk...','..kssssssssk....','...kkkkkkkk.....'],
  siltMortar: ['.....kkkkkk.....','....koooooook...','...kooooooooK...','...kkkkkkkkkk...','...kjjjjjjjjk...','..kjjjjjjjjjjk..',
    '..kjjwjjjjjjjk..','..kjjjjjjjjjjk..','..kjjjjjjjjjjk..','...kkkkkkkkkkk..'],
  mirrorCrab: ['.kk..........kk.','kmmk.kkkkk.kmmk.','kmmkkjyyyjkkmmk.','.kkkjyyyyyjkkk..','...kjyyyyyjk....','..kkjyyyyyjkk...',
    '.kmmkjyyyyjkmmk.','kmmmkjkkkkjkmmmk','kmmmkkk..kkkmmmk','.kkkk......kkkk.','.....kk..kk.....','.....k....k.....'],
  netWeaver: ['..k..........k..','...k..kkkk..k...','....kkpppppkk...','...kpppkkkppk...','...kppkwkwkpk...',
    '..kpppppppppk...','kkppppppppppppkk','...kpppppppppk..','..kpppkkkkkpppk.','.k..kpk...kpk..k','k....k.....k...k'],
  swarmling: ['.....kkkkk......','....krrrrrk.....','....krkkkrk.....','....krrrrrk.....','.....kkkkk......'],
  keeper: ['.......gg.......','......gggg......','.....gbbbbg.....','.....gbwwbg.....','....gbbbbbbg....','....gbbbbbbg....',
    '...kbbbbbbbbk...','...kbbbkkbbbk...','..kkbbbbbbbbkk..','..kbbbbbbbbbbk..','.kkbbbbbbbbbbkk.','.kbbbbbkkbbbbbk.',
    'kkbbbbbbbbbbbbkk','kbbbbbbbbbbbbbbk','kkkkkkkkkkkkkkkk'],
  matron: ['.....vvvvvv.....','....vvvvvvvv....','...vvvvvvvvvv...','...vvkkvvkkvv...','...vvkwvvkwvv...',
    '...vvvvvvvvvvv..','...vvvvvvvvvvv..','..vvvvkkkkvvvv..','..vvvvvvvvvvvv..','.vvvvvvvvvvvvvv.',
    '.vvvvvvvvvvvvvv.','vvvpvvvvvvvvpvvv','vpvvvvvvvvvvvvpv','vvvvvvvvvvvvvvvv','kkkkkkkkkkkkkkkk','.k.k.k.k.k.k.k.k'],
  choir: ['....tttttt......','...ttyyyyytt....','..tyyyyyyyyyt...','..tyykyyykyyt...','..tyyyyyyyyyt...',
    '...tyyyyyyyt....','..tttttttttt...','.tttttttttttt..','tttttttttttttt.','tttttttttttttt.'],
  player: ['.....kkkkk......','....kbgggbk.....','...kbgggggbk....','..kkbbbbbbbkk...','....kppwppk.....',
    '....kppppk......','...kmTTTTk......','..kmTTTTTTk.....','..ktTtbbTTkkgk..','..ktTTTTTTkkbk..',
    '..ktTTTTTTkkgk..','...kTTTTTkk.....','...kbbkkbbk.....','...kkk..kkk.....'],
};
const frames = new Map<string,HTMLCanvasElement>();
export function animationFrame(state: SpriteState, phase: number, motion: boolean) {
  return motion ? Math.min(FRAMES[state]-1, Math.max(0, Math.floor(phase*FRAMES[state]))) : state==='death' ? FRAMES.death-1 : 0;
}
const POSES: Record<SpriteState, readonly number[][]> = {
  idle:[[0,0,0],[0,0,-1],[0,0,0]],
  walk:[[0,1,0],[0,0,-1],[0,-1,0],[0,0,-1]],
  dodge:[[-2,0,2],[0,0,4],[2,0,3],[1,0,1]],
  fire:[[0,0,0],[-2,0,0],[-1,0,0]],
  telegraph:[[-1,0,1],[-2,0,2],[-1,0,1]],
  active:[[2,1,-1],[3,1,0],[2,0,1],[1,0,0]],
  recover:[[1,0,2],[0,0,1],[0,0,0]],
  death:[[0,0,2],[0,0,4],[0,0,5],[0,0,6]],
  hop:[[1,1,1],[2,-1,0],[1,-1,-1],[0,1,0]],
  land:[[0,1,4],[0,1,2],[0,0,0]],
};
function frameOf(id:SpriteId, state:SpriteState, frame:number, flash:boolean) {
  const key = `${id}|${state}|${frame}|${flash}`;
  const cached = frames.get(key);
  if (cached) return cached;
  const img = document.createElement('canvas'); img.width = img.height = 16;
  const g = img.getContext('2d')!;
  const [lean,stride,bob] = POSES[state][frame];
  const length=GRIDS[id].length, airborne=id==='caster'||id==='lamprey'||id==='choir';
  GRIDS[id].forEach((row,y) => [...row.padEnd(16,'.').slice(0,16)].forEach((ch,x) => {
    const color = PAL[ch];
    if (!color) return;
    const lower=y>=length-4, side=x<8?-1:1;
    let dx=x+Math.round(lean*(length-y)/length);
    let dy=y+(lower ? stride*side : bob);
    if (airborne && lower) { dx+=stride*side; dy=y+bob; }
    if (state==='dodge') dy=Math.round(y*0.55)+bob+3;
    if (state==='hop' && lower) { dx=x+stride*side; dy=y+(stride<0?-2:1); }
    if (state==='land') { dx=x+(lower?stride*side:0); dy=Math.round(y+(15-y)*bob/16); }
    if (state==='death') {
      if ((x*73+y*151)%97 < frame*15) return;
      dy=Math.round(y*(1-frame*0.20))+bob;
    }
    g.fillStyle = flash && ch!=='k' && ch!=='K' ? '#fff1cd' : color;
    g.fillRect(dx,dy,1,1);
  }));
  if (state==='fire') {
    pixels(g,[['#342640',11,8,4,3],[brass,12,8,3,2],[gold,15,7,1,4]]);
  } else if (state==='telegraph') {
    pixels(g,[[frame===1?'#ffe6a1':'#ffae83',4,Math.max(0,bob-1),2,1],
      ['#ff856e',11,Math.max(0,bob-1),2,1]]);
  } else if (state==='active') {
    pixels(g,[['#df765d',13-frame,6+frame,3,1],['#ffe0a0',14-frame,7+frame,2,1]]);
  } else if (state==='recover' && frame<2) {
    box(g,'#7196a5',2+frame,2-frame,2,1);
  }
  frames.set(key,img);
  return img;
}
export function sprite(c:Ink, id:SpriteId, state:SpriteState, frame:number, x:number, y:number, scale:number, flash=false, flip=false) {
  c.save(); c.imageSmoothingEnabled=false; c.translate(Math.round(x),Math.round(y)); if (flip) c.scale(-1,1);
  c.drawImage(frameOf(id,state,frame%FRAMES[state],flash),-8*scale,-8*scale,16*scale,16*scale);
  c.restore();
}
/** Inner edge of each side channel, measured in from the nearest wall. */
export const STRIP_BANK_X = 95;
const SPLASH_DROPS = [[-19,8],[-14,-8],[-10,4],[-5,-13],[3,-16],[7,7],[13,-12],[19,3],[24,-5]];
const DUST_PIECES = [[-24,2],[-19,9],[-14,-5],[-9,13],[9,-6],[15,11],[21,5],[25,-1]];

/** Pixel foam warns before takeoff and fans out over the water as the enemy rises. */
export function entrySplash(c:Ink,x:number,y:number,phase:number,dir:number,motion:boolean) {
  const spread=motion ? 0.4+phase*0.85 : 0.9;
  const lift=motion ? 20*phase*(1-phase) : 4;
  const ripple=Math.round(6+spread*10);
  c.save(); c.globalAlpha*=1-phase;
  box(c,tide,x-ripple,y+3,ripple*2,2);
  box(c,'#cdf3ea',x-ripple+4,y+1,ripple,2);
  box(c,'#568c85',x-ripple+3,y+7,ripple*2-4,1);
  for(const [i,[dx,dy]] of SPLASH_DROPS.entries()) {
    const size=i%3===0 ? 3 : 2;
    box(c,i%3===0?'#cdf3ea':tide,x+dir*dx*spread,y+dy*spread-lift,size,size);
  }
  c.restore();
}

/** A floor marker previews the exact pad that the enemy will touch down on. */
export function entryPad(c:Ink,x:number,y:number) {
  const color='#a4ebcea8';
  for(const side of [-1,1]) {
    const edge=x+side*16, h=side<0?edge:edge-5;
    box(c,color,edge,y-6,2,4); box(c,color,edge,y+2,2,4);
    box(c,color,h,y-6,7,1); box(c,color,h,y+5,7,1);
  }
}

/** The impact flicks grit away from the pad while the pose settles. */
export function entryDust(c:Ink,x:number,y:number,phase:number,motion:boolean) {
  const spread=motion ? 0.55+phase*0.8 : 0.8;
  c.save(); c.globalAlpha*=1-phase;
  for(const [i,[dx,dy]] of DUST_PIECES.entries()) {
    box(c,i%3===0?'#fff1cd':i%2===0?gold:'#a5a38a',x+dx*spread,y+dy*spread,5-i%3,2);
  }
  const edge=Math.round(10+12*spread);
  for(const side of [-1,1]) {
    box(c,gold,x+side*edge-4,y+1,8,2);
    box(c,'#a5a38a',x+side*(edge-4)-3,y+5,6,2);
  }
  c.restore();
}

const AFFIX_MARK: Record<Affix,[string,string]> = { armored:['#b9c0c2','A'], swift:['#a4ebce','S'], deflecting:['#f3cb86','D'],
  anchored:['#c89051','N'], vengeful:['#ff967a','V'], splitting:['#8d6fb0','P'] };
export function affixMark(c:Ink, x:number, y:number, affix:Affix) {
  const [color,letter]=AFFIX_MARK[affix];
  c.strokeStyle=color; c.lineWidth=2; c.beginPath(); c.arc(x,y,16,0,Math.PI*2); c.stroke();
  c.font='bold 9px Georgia, serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillStyle=color;
  c.fillText(letter,x+13,y-13);
}
// Gallery of every sprite, state and frame for visual review at ?gallery.
export const GALLERY_IDS: SpriteId[] = ['mudskipper','warden','caster','lamprey','acolyte','diver','siltMortar','mirrorCrab',
  'netWeaver','swarmling','keeper','matron','choir','player'];
const GALLERY_CELLS: [SpriteState,number][] = [['idle',0],['idle',1],['walk',0],['walk',1],
  ['walk',2],['walk',3],['telegraph',0],['telegraph',1],['active',0],['active',2],['recover',0],
  ['recover',2],['death',0],['death',2],['death',3]];
export function drawGallery(c:Ink) {
  c.fillStyle='#1c2727'; c.fillRect(0,0,WIDTH,GALLERY_IDS.length*56);
  GALLERY_IDS.forEach((id,row) => {
    c.font='12px Georgia, serif'; c.fillStyle='#eee9d6'; c.textAlign='left'; c.textBaseline='middle';
    c.fillText(id,6,row*56+28);
    GALLERY_CELLS.forEach(([state,frame],col) => {
      const pose=id==='player' ? state==='telegraph' ? 'fire' : state==='active' ? 'dodge' : state : state;
      sprite(c,id,pose,frame,140+col*44,row*56+28,2);
    });
  });
}

function pavement(c:Ink,tile:string[],rand:()=>number) {
  box(c,'#15212b',0,0,WIDTH,HEIGHT);
  for(let row=0;row<HEIGHT/24;row++) for(let col=-1;col<WIDTH/46;col++) {
    const x=col*46+(row%2)*23,y=row*24;
    box(c,tile[Math.floor(rand()*tile.length)],x+1,y+1,44,22);
    box(c,'#a7c5c619',x+2,y+1,42,1); box(c,'#09161e66',x+3,y+22,42,1);
    if(rand()<0.35) {
      const sx=x+6+rand()*24,sy=y+5+rand()*12;
      box(c,'#15242a60',sx,sy,6,1); box(c,'#15242a60',sx+4,sy+1,4,1);
      box(c,'#628c842a',sx-2,sy+4,12,2);
    }
  }
}

function sceneryLayer(scale:number) {
  const bounded=Number.isFinite(scale) ? Math.max(1/32,Math.min(MAX_BACKING_SCALE,scale)) : 1;
  const layer=document.createElement('canvas');
  layer.width=Math.round(WIDTH*bounded); layer.height=Math.round(HEIGHT*bounded);
  const c=layer.getContext('2d')!;
  c.setTransform(layer.width/WIDTH,0,0,layer.height/HEIGHT,0,0);
  c.imageSmoothingEnabled=false;
  return layer;
}

export function scenery(seed:number, room:string, walls:Rect[]) {
  const layer=sceneryLayer(1);
  const c=layer.getContext('2d')!, rand=makeRng(seed,'masonry-'+room);
  const floor=room==='shrine' ? ['#354843','#3c4c47','#42524c','#384b46'] :
    room==='boss' ? ['#3d3944','#47414b','#48424c','#3c3b48'] : ['#34444e','#3a4a53','#3c4b53','#344550'];
  pavement(c,floor,rand);
  // A double border and inset river-stone pavement frame the dry court.
  const inset=room==='landing'||room==='shrine'?103:22;
  c.strokeStyle='#454d4c'; c.lineWidth=5; c.strokeRect(inset,24,WIDTH-2*inset,HEIGHT-47);
  c.strokeStyle='#9c9c833d'; c.lineWidth=2; c.strokeRect(inset,24,WIDTH-2*inset,HEIGHT-47);
  for(const x of [inset,WIDTH-inset]) for(let y=43;y<HEIGHT-28;y+=22) diamond(c,x,y,3,'#acaa8866');
  if(room==='landing'||room==='shrine'||room==='boss') {
    for(let y=62;y<423;y+=22) for (const x of [375,425]) diamond(c,x,y,2,'#b7ac846b');
    const cy=room==='landing'?153:217;
    c.save(); c.translate(400,cy); c.scale(1,0.72);
    for(const r of [49,54,70,72]) {
      c.strokeStyle=r%2?'#bcb28c7a':'#414c4d'; c.lineWidth=r===54?3:1;
      c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.stroke();
    }
    for(let i=0;i<16;i++) { const a=i*Math.PI/8; diamond(c,Math.cos(a)*62,Math.sin(a)*62,i%2?2:4,'#bab08c99'); }
    c.restore();
  }
  block(c,{x:0,y:0,w:WIDTH,h:20}); block(c,{x:0,y:HEIGHT-9,w:WIDTH,h:9});
  for(const wall of walls) {
    if(wall.y===0 && wall.h===HEIGHT) water(c,wall,rand);
    else {
      box(c,'#242b2e55',wall.x+4,wall.y+6,wall.w,wall.h); block(c,wall);
    }
  }
  for(const x of [inset+30,WIDTH-inset-30]) for(const y of [63,366]) lantern(c,x,y);
  for(const x of [inset+14,WIDTH-inset-34]) tile(c,'town-clay-jar',x,326,20,0.8);
  if(room==='boss') tile(c,'dungeon-rune',380,42,40,0.8);
  const vignette=c.createRadialGradient(400,216,100,400,216,450);
  vignette.addColorStop(0,'transparent'); vignette.addColorStop(1,'#151c2775');
  c.fillStyle=vignette; c.fillRect(0,0,WIDTH,HEIGHT);
  return layer;
}

function lantern(c: Ink,x:number,y:number) {
  ellipse(c,x+3,y+6,12,5,'#23292c'); box(c,'#30302c',x-3,y-9,6,18);
  glyph(c,'lantern',x,y-12,0.72); glow(c,x,y-13,34,'#ffd38338');
}
function block(c: Ink,w:Rect) {
  const {x,y,w:width,h}=w;
  c.save(); c.beginPath(); c.rect(x,y,width,h); c.clip();
  box(c,'#22323e',x,y,width,h);
  for (let dy=0;dy<h-5;dy+=24) for (let dx=0;dx<width;dx+=24) {
    tile(c,'dungeon-masonry',x+dx,y+dy,24,0.6);
  }
  box(c,'#253442',x,y+h-6,width,6); box(c,'#82969a',x,y+h-8,width,2);
  box(c,'#121b27',x,y+h-2,width,2); c.restore();
}
function water(c:Ink,w:Rect,rand:()=>number) {
  c.save(); c.beginPath(); c.rect(w.x,w.y,w.w,w.h); c.clip();
  box(c,'#263f46',w.x,w.y,w.w,w.h);
  for(let i=0;i<w.w*w.h/105;i++) {
    const x=w.x+rand()*w.w,y=w.y+rand()*w.h;
    box(c,['#305158','#344f57','#416369','#517775'][i%4],x,y,3+Math.floor(rand()*17),1);
    if(i%4===0) box(c,'#395961',x-4,y+2,6,1);
  }
  for(let i=0;i<w.h/15;i++) {
    const x=w.x+rand()*w.w,y=w.y+rand()*w.h;
    if(i%3===0){ ellipse(c,x,y,5,2,'#52685b'); box(c,'#95a07a',x-1,y-2,2,1); }
  }
  const edge=w.x<WIDTH/2 ? w.x+w.w-9 : w.x;
  for(let y=w.y;y<w.y+w.h;y+=22) {
    box(c,'#303b3d',edge,y,9,22); box(c,'#787d6e',edge+1,y+1,7,19);
    box(c,'#a5a38a',edge+2,y+2,3,16);
    if((y/22)%4===0) for(let i=0;i<6;i++) {
      const dx=rand()*10-5, dy=rand()*9;
      polygon(c,i%2?'#718364':'#536951',[[edge+4,y+9],[edge+dx,y-4-dy],[edge+6,y+8]]);
    }
  }
  c.restore();
}

export function arch(c:Ink,open:boolean,stair:boolean) {
  c.save(); c.translate(400,0);
  box(c,'#262d32',-38,0,76,49);
  for(let i=0;i<5;i++) {
    box(c,i%2?'#696a64':'#565d59',-35-i,29+i*4,70+2*i,4);
    box(c,'#a2a18a',-35-i,29+i*4,70+2*i,1);
  }
  for(const s of [-1,1]) {
    for(let i=0;i<4;i++) block(c,{x:s<0?-48:32,y:i*9,w:16,h:10});
    lantern(c,s*56,32);
  }
  box(c,'#2e3436',-34,0,68,29);
  if(open) {
    box(c,stair?'#d2ad60':'#427773',-32,0,64,27);
    for(let i=0;i<5;i++) box(c,stair?'#fae4a3':'#9ac1a755',-31,i*6,62,2);
    glow(c,0,20,40,stair?'#f4bd6330':'#a2e8d433');
  } else {
    for(let x=-28;x<=28;x+=8) { box(c,'#171e22',x,0,4,30); box(c,'#99896b',x,0,1,29); }
    box(c,'#a78358',-33,16,66,3);
  }
  c.restore();
}
export function label(c:Ink,x:number,y:number,text:string,active=false) {
  c.font='bold 11px monospace'; c.textAlign='center'; c.textBaseline='middle';
  const w=Math.ceil(c.measureText(text).width)+16;
  box(c,active?'#242f29f5':'#222a2bef',x-w/2,y-7,w,15);
  box(c,active?'#efc37c':'#92947b',x-w/2,y-7,w,1);
  c.fillStyle=active?'#ffe3a5':'#eee9d6'; c.fillText(text,x,y+1);
}
export function rack(c:Ink,p:Point,weapon:Weapon,selected:boolean) {
  const {x,y}=p;
  ellipse(c,x+3,y+4,29,7,'#3036357f');
  for (const side of [-20,16]) pixels(c,[['#473b32',x+side,y-25,5,28],[brass,x+side+1,y-24,1,25]]);
  pixels(c,[['#3c3531',x-24,y-28,48,7],['#987555',x-24,y-28,48,3],['#745a42',x-22,y-13,44,5]]);
  if(selected) glow(c,x,y-13,29,'#f5cc7466');
  glyph(c,weapon,x,y-14,0.93);
}
export function shopkeeper(c:Ink, p:Point, nearby:boolean) {
  const {x,y}=p;
  ellipse(c,x,y+7,33,9,'#1a202775');
  if(nearby) glow(c,x,y-6,45,'#f5cc7450');
  c.save(); c.translate(x,y); c.scale(2,2);
  pixels(c,[
    [dark,-9,-11,18,17],['#51403c',-7,-9,14,13],['#9e6c4c',-7,-7,14,5],
    [dark,-5,-17,10,7],['#7b6048',-4,-16,8,5],['#d2aa78',-3,-14,6,4],
    [dark,-2,-13,1,1],[dark,2,-13,1,1],['#e2d3b4',-3,-11,6,3],
    ['#7e4941',-5,-7,10,7],[brass,-1,-7,2,7],
    [dark,-14,-2,28,8],['#6a4b39',-13,-1,26,6],['#a47b55',-14,-2,28,2],
    [brass,-9,1,3,4],[brass,6,1,3,4],[gold,0,2,2,2],
  ]);
  c.restore();
  glyph(c,'lantern',x+21,y-12,0.55);
}
export function greatBell(c:Ink,x:number,y:number,hit:boolean) {
  ellipse(c,x+3,y+8,41,11,'#272e3055');
  block(c,{x:x-35,y:y-2,w:70,h:13});
  for(const side of [-31,25]) pixels(c,[['#3c342f',x+side,y-41,7,45],['#966c48',x+side+1,y-40,3,41],[brass,x+side-1,y-34,9,3]]);
  pixels(c,[['#3b312d',x-38,y-46,76,8],['#a68155',x-38,y-46,76,3],['#cfab75',x-34,y-46,68,1],
    ['#513f34',x-2,y-40,4,11],[gold,x-1,y-40,1,10]]);
  c.save(); c.translate(x,y-17); if(hit) c.rotate(0.10); glyph(c,'bell',0,0,1.35); c.restore();
  if(hit) glow(c,x,y-14,30,'#fff0ad4d');
}

/** One strip chunk in local space, with open seams between retained rooms. */
export function stripScenery(seed:number, index:number, first:number, last:number, cover:Rect[], landmark?:'shrine'|'bell'|'descent', scale=1) {
  const layer=sceneryLayer(scale);
  const c=layer.getContext('2d')!, rand=makeRng(seed,'strip-masonry-'+index);
  const floor = landmark==='bell' ? ['#3a343e','#3c3947','#403846','#3c414c'] :
    landmark==='shrine' ? ['#294b48','#345752','#304d49','#395851'] :
    landmark==='descent' ? ['#403e41','#454548','#474548','#3d4045'] :
    ['#30434e','#354954','#2e414d','#3a4e58'];
  pavement(c,floor,rand);
  if(landmark!=='descent') for(const x of [STRIP_BANK_X-68,WIDTH-STRIP_BANK_X]) {
    box(c,'#152e3e',x,0,68,HEIGHT);
    water(c,{x,y:0,w:68,h:HEIGHT},rand);
  }
  for(const x of [105,WIDTH-107]) {
    box(c,'#778c7e56',x,0,2,HEIGHT);
    for(let y=15;y<HEIGHT;y+=32) box(c,'#b1a77e62',x-2,y,6,2);
  }
  for(const x of [350,448]) {
    box(c,'#86978837',x,0,2,HEIGHT);
    for(let y=24;y<HEIGHT;y+=40) box(c,'#a0afa03c',x-4,y,10,2);
  }
  if(landmark==='shrine'||landmark==='bell') {
    const cy=landmark==='shrine'?224:132;
    c.save(); c.translate(400,cy); c.scale(1,0.52);
    for(const r of [74,105,153]) {
      c.strokeStyle=landmark==='shrine'?'#6db1a573':'#bc8c667d'; c.lineWidth=r===105?5:2;
      c.beginPath(); c.arc(0,0,r,0,Math.PI*2); c.stroke();
    }
    c.restore();
  }
  block(c,{x:0,y:0,w:24,h:HEIGHT}); block(c,{x:WIDTH-24,y:0,w:24,h:HEIGHT});
  for(const [y,end] of [[0,index===last],[HEIGHT-24,index===first]] as const) {
    if(end) block(c,{x:0,y,w:WIDTH,h:24});
    else {
      block(c,{x:0,y,w:352,h:24}); block(c,{x:448,y,w:WIDTH-448,h:24});
      for(const x of [353,429]) box(c,'#b38a5c',x,y,17,3);
      for(const x of [359,423]) tile(c,'dungeon-grate',x,y+5,18,0.8);
    }
  }
  for(const wall of cover) {
    box(c,'#101d268c',wall.x+5,wall.y+7,wall.w,wall.h); block(c,wall);
    if(wall.w>32 && wall.h>28) tile(c,'town-clay-jar',wall.x+wall.w-26,wall.y+7,20,0.75);
  }
  for(const x of [52,WIDTH-52]) for(const y of [90,340]) {
    if(landmark==='descent') lantern(c,x,y);
    else {
      tile(c,landmark==='shrine'?'dungeon-brazier':'dungeon-rune',x-16,y-16,32,0.9);
      glow(c,x,y,52,landmark==='shrine'?'#80e9c848':'#66bbd832');
    }
  }
  if(landmark==='shrine') label(c,400,118,'Tide Shrine',true);
  if(landmark==='bell') {
    tile(c,'town-chain',353,31,30,0.8); tile(c,'town-chain',417,31,30,0.8);
  }
  else if(index===last) {
    glow(c,400,42,60,'#f4bd6355'); diamond(c,400,42,18,gold); diamond(c,400,42,11,dark); diamond(c,400,42,5,tide);
    label(c,400,70,'North marker',true);
  }
  return layer;
}

const waterRipples: {color:string;path:Path2D}[][]=[];
function ripplePaths(frame:number) {
  if(waterRipples[frame]) return waterRipples[frame];
  const paths=['#77b9bf51','#8ee6df60','#53a2ba74'].map(color=>({color,path:new Path2D()}));
  // One visible field, plus a row for rounding at the top of the camera.
  for(let row=0;row<(HEIGHT+16)/16;row++) for(let col=-1;col<WIDTH/53;col++) {
    const x=col*53+(row*37)%53+frame*3, y=row*16+(col*3+5)%9+4;
    paths[row%3?0:1].path.rect(x,y,9+(row+col+12)%4*5,1);
    if((row+col)%3===0) paths[2].path.rect(x+10,y+2,12,2);
  }
  waterRipples[frame]=paths;
  return paths;
}

export function waterSurface(c:Ink,top:number,bottom:number,time:number,batched=false) {
  if(top>=bottom) return;
  const frame=Math.floor(time*5)%4;
  const y=Math.round(top);
  c.save(); c.beginPath(); c.rect(0,y,WIDTH,bottom-y); c.clip();
  box(c,'#174961a8',0,y,WIDTH,bottom-y);
  if(batched && bottom-y<=HEIGHT+16) {
    c.translate(0,y);
    for(const {color,path} of ripplePaths(frame)) { c.fillStyle=color; c.fill(path); }
  } else {
    for(let row=0;row<(bottom-y)/16;row++) {
      for(let col=-1;col<WIDTH/53;col++) {
        const x=col*53+(row*37)%53+frame*3, yy=y+row*16+(col*3+5)%9+4;
        box(c,row%3?'#77b9bf51':'#8ee6df60',x,yy,9+(row+col+12)%4*5,1);
        if((row+col)%3===0) box(c,'#53a2ba74',x+10,yy+2,12,2);
      }
    }
  }
  c.restore();
  box(c,'#123948',0,y-2,WIDTH,5);
  box(c,'#67bfc7',0,y,WIDTH,2);
  for(let x=-20;x<WIDTH;x+=42) box(c,'#b4e4d6',x+frame*5,y-1,14,2);
}
