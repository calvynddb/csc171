import { WIDTH, HEIGHT, makeRng } from './planner.ts';
import type { Point, Rect } from './planner.ts';
import type { Affix, BossId, Item, Kind, Weapon, Perk } from './content.ts';
import type { BossVariant } from './bosses.ts';
import { modsFor } from './mods.ts';
import type { WeaponMod } from './mods.ts';
import { MAX_BACKING_SCALE } from './viewport.ts';
import { paintedRoom } from './roomScenography.ts';
import { art11, art10Image, art10Index, paintArt10Base, paintArt10Keeper } from './art10.ts';

type Ink = CanvasRenderingContext2D;
const dark = '#20242b', shadow = '#444849', brass = '#c89051', gold = '#f2c77a', tide = '#7ad1bf';
const tiles = new Map<string, HTMLImageElement>();
let loadedTiles = 0;
export function artVersion() { return loadedTiles; }

export interface SpriteSheet {
  file:string; cell:[number,number]; anchor:[number,number]; facing:'right'|'left'|'front';
  rows:string[]; frames:Record<string,number>; baked:boolean;
  height?:number; /** 8 = one image row per facing (e, se, s ...) for each anim row; never mirrored. */ hands?:Record<string,number[][][]>; dirs?:number; /** Logical px per art px. */ scale?:number; grips?:Record<string,[number,number][]>; seconds?:Record<string,number>;
}
export type SpriteManifest = Record<string,SpriteSheet>;
export const SPRITE_FPS=12, SPRITE_TICK_RATE=60;
export const WEAPON_FRAMES:Record<Weapon,number>={echo:0,reed:1,fan:2,lance:3,mortar:4,chakram:5};
export const PROJECTILE_ROWS:Record<Weapon,string>={echo:'echoShot',reed:'reedBolt',fan:'fanPellet',lance:'brineLance',mortar:'mortarShell',chakram:'chakram'};
const actorRows=['idle','walk','telegraph','active','recover','death','hop','land'];
const equippedRows=['idle','walk','dodge','hit','death'];
const bossRows=['idle','walk','telegraph','active','recover','death'];
/** Every row used by the renderer, also checked against the authored manifest. */
export const SPRITE_ROWS:Record<string,readonly string[]>={
  player:['idle','walk','dodge','fire','hit','death','sprint'],
  ...Object.fromEntries(Object.keys(WEAPON_FRAMES).map(weapon=>['player-'+weapon,[...equippedRows,'attack_'+weapon,
    ...(weapon==='chakram'?['catch_chakram','idle_empty','walk_empty','dodge_empty','hit_empty']:[]),
    'sprint',...(weapon==='chakram'?['sprint_empty']:[])]])),
  mudskipper:actorRows,warden:actorRows,caster:actorRows,lamprey:actorRows,acolyte:actorRows,diver:actorRows,
  siltMortar:actorRows,mirrorCrab:actorRows,netWeaver:actorRows,swarmling:actorRows,
  mender:[...actorRows,'telegraphAlt','activeAlt','recoverAlt'],barbel:actorRows,harrier:actorRows,snapjaw:actorRows,bellows:actorRows,shellDrake:actorRows,
  keeper:bossRows,matron:bossRows,choir:bossRows,sluiceRegent:bossRows,floodSmith:[...bossRows,'aim','shoot'],shopkeeper:['idle','talk'],rack:['unselected','selected'],
  'lobby-bell':['sway'],'lobby-boat':['static'],weapons:['held','icon'],projectiles:[...Object.values(PROJECTILE_ROWS),'enemyBolt','enemyLob','casterBolt'],
  perks:['tier1','tier2','tier3'],items:['idle','active'],pickups:['heart','shard','smallShard','largeShard','bellToken'],
  'pedestal-glow':['pulse'],'tiles-dungeon':['floorVariants','puddlesAndWalls','wallFaces'],'tiles-water':['deep','shallow','edgeLeft','edgeRight'],
  gate:['states'],props:['row1','row2'],'fx-splash':['play'],'fx-hop-shadow':['play'],'fx-landing-dust':['play'],
  'fx-hit-spark':['play'],'fx-hit-player':['play'],'fx-muzzle':['echo','reed','fan','lance','mortar','chakram'],
  'fx-tide-front':['loop'],'fx-dissolve':['play'],'fx-pickup':['play'],'fx-gate-open':['play'],'fx-bell-toll':['play'],
  'boss-portrait-keeper':['portrait'],'boss-portrait-matron':['portrait'],'boss-portrait-choir':['portrait'],'boss-portrait-sluiceRegent':['portrait'],'boss-portrait-floodSmith':['portrait'],'title-scene':['plate'],
};
export function spriteRow(sheet:SpriteSheet|undefined,row:string) {
  return sheet && sheet.frames[row]>0 ? sheet.rows.indexOf(row) : -1;
}
export function spriteFrameIndex(tick:number,count:number,fps=SPRITE_FPS,loop=true) {
  if(count<=0) return -1;
  const index=Math.floor(Math.max(0,tick)*fps/SPRITE_TICK_RATE);
  return loop ? index%count : Math.min(count-1,index);
}
export interface SpriteOptions { flip?:boolean; scale?:number; alpha?:number; rim?:boolean; angle?:number; flash?:boolean|'hurt'; accent?:number }
/** Facing row for a screen angle (0 = right, clockwise). */
export function spriteDirection(angle:number) { return ((Math.round(angle/(Math.PI/4))%8)+8)%8; }
/** Dodge leads, combat follows aim, and idle holds the last displayed direction. */
export function playerFacingAngle(vx:number,vy:number,aim:number,firing:boolean,dodgeAngle?:number,lastFacing?:number) {
  if(dodgeAngle!==undefined) return dodgeAngle;
  if(firing) return aim;
  return Math.hypot(vx,vy)>8 ? Math.atan2(vy,vx) : lastFacing ?? aim;
}
/** Bounds after flipping about the authored foot/hand anchor. */
export function spritePlacement(sheet:SpriteSheet,x:number,y:number,options:SpriteOptions={}) {
  const scale=options.scale??1, flip=sheet.facing!=='front' && !sheet.dirs && !!options.flip;
  const width=Math.round(sheet.cell[0]*scale),anchor=Math.round(sheet.anchor[0]*scale);
  return {x:Math.round(x)+(flip?anchor-width:-anchor),
    y:Math.round(y)-Math.round(sheet.anchor[1]*scale),w:Math.round(sheet.cell[0]*scale),h:Math.round(sheet.cell[1]*scale),flip};
}
export function spriteAvailable(sheet:SpriteSheet|undefined,row:string,image:{complete:boolean;naturalWidth:number}|undefined) {
  return spriteRow(sheet,row)>=0 && !!image?.complete && image.naturalWidth>0;
}
interface SpriteFrame { image:HTMLImageElement; sheet:SpriteSheet; sx:number; sy:number; index:number; rim?:HTMLCanvasElement[]; edge?:HTMLCanvasElement[]; flash?:HTMLCanvasElement[]; hurtFlash?:HTMLCanvasElement[]; inlays?:Map<number,HTMLCanvasElement> }
let spriteManifest:SpriteManifest|undefined, manifestRequest:Promise<SpriteManifest|undefined>|undefined;
const sheetFrames=new Map<string,Record<string,SpriteFrame[]>>();
let artPreview:{manifest:SpriteManifest; images:Map<string,HTMLImageElement>}|undefined;

export async function prepareArtPreview(manifest:SpriteManifest,sources:Record<string,string>,signal:AbortSignal) {
  if(!import.meta.env.DEV) throw new Error('Art preview is development-only');
  if(!await loadSpriteManifest()&&!await loadSpriteManifest()) throw new Error('Stock sprite manifest unavailable');
  const images=new Map(await Promise.all(Object.entries(sources).map(async ([path,url])=>{
    const image=new Image();
    image.src=url;
    await image.decode().catch(cause=>{ throw new Error(`Could not decode ${path}`,{cause}); });
    return [path,image] as const;
  })));
  if(signal.aborted) return;
  const preview={manifest,images};
  function invalidate() {
    for(const name of Object.keys(manifest)) sheetFrames.delete(name);
    loadedTiles++;
  }
  artPreview=preview;
  invalidate();
  signal.addEventListener('abort',()=>{
    if(artPreview!==preview) return;
    artPreview=undefined;
    invalidate();
  },{once:true});
}

export function hasArtPreviewSprite(name:string) { return !!(artPreview?.manifest[name]??art10Index()?.sprites[name]); }
/** Authored presentation height and hand anchors, independent of collision geometry. */
export function spriteSheet(name:string) { return artPreview?.manifest[name]??art10Index()?.sprites[name]??spriteManifest?.[name]; }
export function loadSpriteManifest():Promise<SpriteManifest|undefined> {
  if(!manifestRequest) manifestRequest=fetch((import.meta.env?.BASE_URL??'/')+'sprites/manifest.json')
    .then(response=>response.ok?response.json():undefined)
    .then((manifest:SpriteManifest|undefined)=>{ spriteManifest=manifest; if(manifest) loadedTiles++; return manifest; })
    .catch(()=>undefined)
    .then(manifest=>{
      if(!manifest) manifestRequest=undefined;
      return manifest;
    });
  return manifestRequest;
}
const art10RowFrames=new WeakMap<HTMLImageElement,SpriteFrame[]>();
function spriteFrames(name:string,row:string) {
  if(typeof Image==='undefined') return;
  if(!spriteManifest) { void loadSpriteManifest(); return; }
  const staged=art10Index()?.sprites[name];
  const rowIndex=staged?spriteRow(staged,row):-1;
  const segmented=!!staged?.file.startsWith('cast/sheets/');
  const stagedImage=staged&&rowIndex>=0 ? art10Image(segmented?`rows/${name}/${rowIndex}.png`:staged.file) : undefined;
  if(stagedImage&&segmented) {
    let frames=art10RowFrames.get(stagedImage);
    if(!frames) {
      frames=Array.from({length:staged!.frames[row]},(_,index)=>({
        image:stagedImage,sheet:staged!,sx:index*staged!.cell[0],sy:0,index,
      }));
      art10RowFrames.set(stagedImage,frames);
    }
    return frames;
  }
  const cacheKey=stagedImage?'art10:'+name:name;
  const cached=sheetFrames.get(cacheKey)?.[row];
  if(cached) return cached;
  const sheet=(stagedImage?staged:artPreview?.manifest[name]??spriteManifest[name]);
  if(!sheet||spriteRow(sheet,row)<0) return;
  const key='sprites/'+sheet.file;
  let img=stagedImage??artPreview?.images.get(key)??tiles.get(key);
  if(!img) {
    img=new Image(); tiles.set(key,img);
    img.onload=()=>{ loadedTiles++; };
    img.src=(import.meta.env?.BASE_URL??'/')+key;
  }
  if(!spriteAvailable(sheet,row,img)) return;
  let rows=sheetFrames.get(cacheKey);
  if(!rows) { rows={}; sheetFrames.set(cacheKey,rows); }
  if(!rows[row]) {
    const sy=sheet.rows.indexOf(row)*sheet.cell[1]*(sheet.dirs??1);
    rows[row]=Array.from({length:sheet.frames[row]},(_,index)=>({image:img!,sheet,sx:index*sheet.cell[0],sy,index}));
  }
  return rows[row];
}
export function spriteFrame(name:string,row:string,tick:number) {
  const frames=spriteFrames(name,row);
  return frames?.[spriteFrameIndex(tick,frames.length)];
}
/** Player rim treatment. 'material' (default) is a restrained top-lit edge in the sprite's own colours;
 * 'contrast' is the pale full rim, kept as an accessibility option. Stable per frame: no temporal variation. */
export type RimStyle='material'|'contrast';
let rimStyle:RimStyle='material';
export function setRimStyle(style:RimStyle) { rimStyle=style; }
export function getRimStyle():RimStyle { return rimStyle; }
// The fitting is baked with body occlusion. Only its reserved stock brass colour changes.
import { relitFrame, spriteLight } from './spriteLighting.ts';

const inlayColors=[[104,185,166],[195,205,180],[212,152,112],[158,170,214],[231,196,130]];
export function drawSprite(c:Ink,name:string,row:string,frameIndex:number,x:number,y:number,options?:SpriteOptions):boolean {
  const frames=spriteFrames(name,row);
  if(!frames) return false;
  const frame=frames[Math.max(0,Math.min(frames.length-1,Math.floor(frameIndex)))], sheet=frame.sheet;
  const sample=options?.flash?undefined:spriteLight(c);
  const scale=(options?.scale??1)*(sheet.scale??1), flip=sheet.facing!=='front' && !sheet.dirs && !!options?.flip;
  const dir=sheet.dirs?spriteDirection(options?.angle??(options?.flip?Math.PI:0)):0, sy=frame.sy+dir*sheet.cell[1];
  c.save(); c.imageSmoothingEnabled=false; c.globalAlpha*=options?.alpha??1;
  c.translate(Math.round(x),Math.round(y)); if(flip) c.scale(-1,1);
  if(art11&&(name==='snapjaw'||name==='choir'))c.scale(.84,.84);
  if(options?.rim) {
    const contrast=rimStyle==='contrast', cache=contrast?(frame.rim??=[]):(frame.edge??=[]);
    let edge=cache[dir];
    if(!edge) {
      edge=cache[dir]=document.createElement('canvas'); [edge.width,edge.height]=sheet.cell;
      const rim=edge.getContext('2d')!;
      rim.drawImage(frame.image,frame.sx,sy,...sheet.cell,0,0,...sheet.cell);
      // Contrast: flat pale silhouette. Material: the sprite's own colours lifted toward warm light,
      // so the edge belongs to cloth, steel or brass instead of reading as a sticker outline.
      rim.globalCompositeOperation='source-atop'; rim.fillStyle=contrast?'#a8b9b1':'#f1dcb466'; rim.fillRect(0,0,...sheet.cell);
    }
    const dx=-Math.round(sheet.anchor[0]*scale),dy=-Math.round(sheet.anchor[1]*scale),w=Math.round(sheet.cell[0]*scale),h=Math.round(sheet.cell[1]*scale);
    if(contrast) c.drawImage(edge,dx-1,dy,w,h);
    else { c.save(); c.globalAlpha*=0.8; }
    // Material mode lights only the top edge (the room key light is overhead), so thin weapons are not fully outlined.
    c.drawImage(edge,dx+(!contrast&&sample?Math.round(sample.x*2):0),dy-1,w,h);
    if(!contrast) c.restore();
  }
  let image:CanvasImageSource=frame.image,sx=frame.sx,top=sy;
  const accent=options?.accent;
  const inlay=accent===undefined?undefined:inlayColors[accent];
  if(inlay && accent!==undefined) {
    const key=dir*inlayColors.length+accent, cache=frame.inlays??=new Map();
    let recolored=cache.get(key);
    if(!recolored) {
      recolored=document.createElement('canvas'); [recolored.width,recolored.height]=sheet.cell;
      const context=recolored.getContext('2d')!;
      context.drawImage(frame.image,frame.sx,sy,...sheet.cell,0,0,...sheet.cell);
      const pixels=context.getImageData(0,0,...sheet.cell);
      for(let i=0;i<pixels.data.length;i+=4) {
        if(pixels.data[i]===187&&pixels.data[i+1]===137&&pixels.data[i+2]===87) pixels.data.set(inlay,i);
      }
      context.putImageData(pixels,0,0);
      cache.set(key,recolored);
    }
    image=recolored; sx=0; top=0;
  }
  if(options?.flash) {
    const cache=options.flash==='hurt' ? (frame.hurtFlash??=[]) : (frame.flash??=[]);
    let overlay=cache[dir];
    if(!overlay) {
      overlay=cache[dir]=document.createElement('canvas'); [overlay.width,overlay.height]=sheet.cell;
      const tint=overlay.getContext('2d')!;
      tint.drawImage(frame.image,frame.sx,sy,...sheet.cell,0,0,...sheet.cell);
      tint.globalCompositeOperation='source-atop'; tint.fillStyle=options.flash==='hurt'?'#f24b47bb':'#fff1cdd0'; tint.fillRect(0,0,...sheet.cell);
    }
    image=overlay; sx=0; top=0;
  }
  if(sample) {image=relitFrame(image,sx,top,sheet.cell[0],sheet.cell[1],sample,flip);sx=0;top=0;}
  c.drawImage(image,sx,top,sheet.cell[0],sheet.cell[1],-Math.round(sheet.anchor[0]*scale),
    -Math.round(sheet.anchor[1]*scale),Math.round(sheet.cell[0]*scale),Math.round(sheet.cell[1]*scale));
  c.restore(); return true;
}
export function animatedSprite(c:Ink,name:string,row:string,tick:number,x:number,y:number,options?:SpriteOptions) {
  const frame=spriteFrame(name,row,tick);
  return frame ? drawSprite(c,name,row,frame.index,x,y,options) : false;
}
export function drawTitleScene(c:Ink) { return drawSprite(c,'title-scene','plate',0,WIDTH/2,HEIGHT/2); }

const TILE_SPRITES:Record<string,[string,number]>={'town-clay-jar':['row1',0],'town-chain':['row1',2],
  'dungeon-brazier':['row1',3],'dungeon-rune':['row1',5],'dungeon-grate':['row1',6]};

function tile(c: Ink, name: string, x: number, y: number, size: number, opacity=1) {
  const prop=TILE_SPRITES[name];
  if(prop && drawSprite(c,'props',prop[0],prop[1],x+size/2,y+size,{scale:size/48,alpha:opacity})) return;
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
const wood='#8f6546', shell='#e5d5aa', clay='#bc6b45', bamboo='#a1ad65';
const renewedModels:Record<Weapon,[string,number,number,number,number][]> = {
  reed:[[dark,-7,-3,27,6],[wood,-6,-2,8,4],[bamboo,1,-2,18,3],[gold,5,-2,2,4],[gold,12,-2,2,4],[shadow,18,-2,2,3]],
  echo:[[dark,-6,-3,23,6],[wood,-5,-2,15,4],[dark,9,-6,12,12],[brass,10,-5,10,10],[gold,12,-6,6,2],[dark,17,-3,4,6],[tide,12,-1,4,2]],
  fan:[[dark,-6,-3,13,6],[wood,-5,-2,11,4],[dark,5,-8,15,16],[shell,8,-7,8,14],[shell,16,-5,3,10],[brass,6,-4,8,8],[wood,13,-3,6,1],[wood,12,2,7,1]],
  lance:[[dark,-9,-2,34,4],[wood,-8,-1,24,2],[dark,14,-4,8,8],[tide,15,-3,6,6],[shell,21,-2,6,4],[gold,11,-2,2,4]],
  mortar:[[dark,-5,-3,14,7],[wood,-4,-2,12,4],[dark,6,-7,13,14],[clay,7,-6,11,12],[gold,8,-5,9,2],[gold,8,3,9,2],[dark,16,-3,5,6]],
  chakram:[[dark,-7,-3,14,6],[wood,-6,-2,11,4],[dark,6,-8,13,16],[tide,7,-7,10,14],[dark,10,-4,4,8],[shell,15,-6,3,4],[shell,16,2,4,4],[shell,17,-2,5,3]],
};
const fittingColors=[gold,tide,'#d98e6d',shell,'#9fb1cb'];

function renewedImage(name:string) {
  if(typeof Image==='undefined') return;
  const staged=art10Index()?.renewed[name];
  if(staged) { const image=art10Image(staged); if(image) return image; }
  const key=`renewed:${name}`;
  let img=artPreview?.images.get(`sprites/renewed/${name}.png`)??tiles.get(key);
  if(!img) {
    img=new Image(); tiles.set(key,img);
    img.onload=()=>{ loadedTiles++; };
    img.src=(import.meta.env?.BASE_URL??'/')+`sprites/renewed/${name}.png`;
  }
  return img;
}

export function preloadRenewedWeapon(weapon:Weapon,mods:readonly WeaponMod[]=[]):Promise<void> {
  return Promise.all([weapon,...weapon==='echo'?['echo-bell']:[],...mods].map(name=>{
    const image=renewedImage(name);
    if(!image||image.complete) return Promise.resolve();
    return new Promise<void>(resolve=>{
      image.addEventListener('load',()=>resolve(),{once:true});
      image.addEventListener('error',()=>resolve(),{once:true});
    });
  })).then(()=>{});
}

// Matches the hand pivots in scripts/art/renewed-3d/build.mjs.
const renewedGripX:Record<Weapon,number>={echo:12,reed:19,fan:21,lance:21,mortar:15,chakram:16};

const SLING_PITCH=Math.sin(32*Math.PI/180); // rig3d's camera elevation
export type SlingPart='loaded'|'empty'|'bell';
/** Which of the eight baked headings best matches a screen-space angle. */
export function slingDirection(angle:number) { return spriteDirection(Math.atan2(Math.sin(angle)/SLING_PITCH,Math.cos(angle))); }
/** Screen offset in logical px from the grip to the loaded bell for one heading. */
export function slingBell(dir:number):[number,number] {
  return [21*Math.cos(dir*Math.PI/4),21*Math.sin(dir*Math.PI/4)*SLING_PITCH];
}
/** Bell Sling layers: the frame stays in the hand, the bell and its fittings are what flies. */
export function slingLayers(part:SlingPart,mods:readonly WeaponMod[]=[]):string[] {
  const frame=part==='bell'?[]:['echo',...mods.filter(mod=>mod==='bankRunner')];
  const bell=part==='empty'?[]:['echo-bell',...mods.filter(mod=>mod!=='bankRunner'&&(part!=='bell'||mod!=='twinBells'))];
  return [...frame,...bell];
}

/** `x,y` is the grip. Only the Bell Sling has headings and parts; other weapons are rotated by the caller. */
export function drawRenewedWeapon(c:Ink,weapon:Weapon,x:number,y:number,scale=1,mods:readonly WeaponMod[]=[],
  dir=0,part:SlingPart='loaded') {
  if(weapon==='echo') {
    const frame=renewedImage('echo');
    if(frame?.complete&&frame.naturalWidth) {
      c.save();
      c.translate(Math.round(x),Math.round(y));
      c.scale(scale,scale);
      c.imageSmoothingEnabled=false;
      for(const name of slingLayers(part,mods)) {
        const image=renewedImage(name);
        if(image?.complete&&image.naturalWidth) c.drawImage(image,dir*48,0,48,48,-36,-36,72,72);
      }
      c.restore();
      return;
    }
  }
  c.save();
  c.translate(Math.round(x),Math.round(y));
  c.scale(scale,scale);
  c.imageSmoothingEnabled=false;
  const anchor=renewedGripX[weapon],base=renewedImage(weapon);
  if(base?.complete&&base.naturalWidth) c.drawImage(base,-anchor,-24,48,48);
  else pixels(c,renewedModels[weapon]);
  if(base?.complete&&base.naturalWidth) {
    for(const mod of mods) {
      const part=renewedImage(mod);
      if(part?.complete&&part.naturalWidth) c.drawImage(part,-anchor,-24,48,48);
    }
  } else if (mods.length) {
    const pool=modsFor(weapon,true);
    for (const mod of mods) {
      const slot=pool.indexOf(mod);
      if (slot<0) continue;
      const at=-5+slot*5, color=fittingColors[slot];
      const above=slot===0||slot===3, y=above ? -7 : 4;
      pixels(c,[[wood,at+1,above ? y+2 : 0,1,4],[dark,at-1,y-1,5,4],[color,at,y,3,2]]);
    }
  }
  c.restore();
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
const glyphOptions:SpriteOptions={scale:1};
export const GLYPH_SPRITES:Partial<Record<Glyph,readonly [string,string,number]>>={
  echo:['weapons','icon',0],reed:['weapons','icon',1],fan:['weapons','icon',2],lance:['weapons','icon',3],mortar:['weapons','icon',4],chakram:['weapons','icon',5],
  secondEcho:['perks','tier1',0],quickRecovery:['perks','tier1',1],wakeStep:['perks','tier1',2],piercing:['perks','tier1',3],
  heavyShell:['perks','tier2',0],lanternHeart:['perks','tier2',1],undertow:['perks','tier2',2],riptide:['perks','tier2',3],
  brineSkin:['perks','tier3',0],echoMark:['perks','tier3',1],bellToll:['perks','tier3',2],stillWater:['perks','tier3',3],
  runningTide:['perks','tier1',0],shoalBite:['perks','tier1',1],ebbPact:['perks','tier2',0],backwash:['perks','tier2',1],heldBreath:['perks','tier2',2],
  pressureShell:['perks','tier2',0],huntersTally:['perks','tier3',1],skippingStone:['perks','tier1',0],bellDebt:['perks','tier3',2],
  saltCrust:['perks','tier3',0],secondTide:['perks','tier2',1],barnaclePlate:['items','idle',1],undercurrent:['perks','tier2',2],lodestone:['perks','tier2',3],
  smokeLantern:['items','idle',0],tideWard:['items','idle',1],anchorMine:['items','idle',2],blinkShell:['items','idle',3],
  drowningBell:['items','active',0],tideDraught:['items','active',1],barnaclePair:['items','active',2],
  lanternFish:['items','idle',0],cursedPearl:['items','idle',2],pearlMagnet:['perks','tier3',1],
  heart:['pickups','heart',0],bell:['pickups','bellToken',0],
};
// Sprites share a 32-pixel field and the same bronze, jade and shell palette.
const NEW_ICONS=new Set(['runningTide','shoalBite','ebbPact','backwash','heldBreath','drowningBell','tideDraught','barnaclePair',
  'pressureShell','huntersTally','skippingStone','bellDebt','saltCrust','secondTide','barnaclePlate','undercurrent','lodestone','lanternFish','cursedPearl','pearlMagnet']);
const GLYPH_FALLBACKS:Partial<Record<Glyph,Glyph>>={
  pressureShell:'heavyShell',huntersTally:'echoMark',skippingStone:'secondEcho',bellDebt:'bellToll',saltCrust:'brineSkin',
  secondTide:'lanternHeart',barnaclePlate:'tideWard',undercurrent:'undertow',lodestone:'riptide',
  lanternFish:'smokeLantern',cursedPearl:'anchorMine',pearlMagnet:'echoMark',
};
const iconImages=new Map<string,HTMLImageElement>();
/** public/icons/<id>.png (32x32) for the new perks and items; false until loaded or if missing. */
function iconImage(c:Ink,id:string,x:number,y:number,scale:number) {
  if(!NEW_ICONS.has(id)||typeof Image==='undefined') return false;
  let img=iconImages.get(id);
  if(!img) { img=new Image(); iconImages.set(id,img); img.src=(import.meta.env?.BASE_URL??'/')+'icons/'+id+'.png'; }
  if(!img.complete||!img.naturalWidth) return false;
  c.save(); c.imageSmoothingEnabled=false;
  c.drawImage(img,Math.round(x-16*scale),Math.round(y-16*scale),Math.round(32*scale),Math.round(32*scale)); c.restore();
  return true;
}
export function glyph(c: Ink, id: Glyph, x: number, y: number, scale=1) {
  const staged=art10Index()?.sprites;
  if(staged) {
    const sheet=['perk-all','item-all','relic-new','relic','status','affix'].find(name=>staged[name]?.rows.includes(id));
    if(sheet && drawSprite(c,sheet,id,0,x,y,{scale})) return;
  }
  if(iconImage(c,id,x,y,scale)) return;
  id=GLYPH_FALLBACKS[id]??id;
  const packed=GLYPH_SPRITES[id];
  if(packed) {
    glyphOptions.scale=scale*(packed[0]==='weapons'?2/3:packed[0]==='pickups'?4/3:1);
    if(drawSprite(c,packed[0],packed[1],packed[2],x,y+(packed[0]==='pickups'?8*scale:0),glyphOptions)) return;
  }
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
export type SpriteState = 'idle'|'walk'|'dodge'|'fire'|'hit'|'telegraph'|'active'|'recover'|'death'|'hop'|'land';
const FRAMES: Record<SpriteState,number> = { idle:3, walk:4, dodge:4, fire:3, hit:3, telegraph:3, active:4, recover:3, death:4, hop:4, land:3 };
const GRIDS: Record<SpriteId,string[]> = {
  mender: ['....kkk......kk.','...kyykk....kTmk','..kyyyykk...kTmk','kkkkkkkkkk...kb.','...kwkwk.....kb.',
    '..okyyykko...kb.','..okyjykjo..kkb.','..okjyjkkjkkjkb.','...kjyjkkk..kb..','...kjyjjk...kb..',
    '...kkyykk...kb..','...kk..kk...ko..','..kkk...kk..kk..'],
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
  barbel: ['................','................','................','................',
    '.....kkkkk......','...kkTTTTTkk....','..kTrkTTTrkTk...','.kTTTTTTTTTTTk..',
    'kTTTTTTTTTTTTTk.','kTTTTTTTTTTTTTk.','.kTTTTTTTTTTTk..','.kkTTkkkkkkTTk..',
    '..kk........kk..','................','................','................'],
  harrier: ['......kkkk......','.....kcccck.....','.....kcwcck.....','.....kcccck.....',
    '....kkcccckk...r','...kccckkccck..r','...kccccccccck.r','..kcccccccccck.r',
    '..kcccccccccck.r','.kcccccccccccck.','.kcccccccccccck.','kkkkkkkkkkkkkkk.',
    '................','................','................','................'],
  snapjaw: ['.kk..........kk.','kaak.kkkkk.kaak.','kaakkRrrrRkkaak.','.kkkRrrrrrRkkk..',
    '...kRrrrrrRk....','..kkRrrrrrRkk...','.kaakRrrrrRkaak.','kaaakRkkkkRkaaak',
    'kaaakkk..kkkaaak','.kkkk......kkkk.','.....kk..kk.....','.....k....k.....',
    '................','................','................','................'],
  bellows: ['.....kkkkk......','...kkooooookk...','..kobbbbbbbbok..','.kobbbkkkkbbbok.',
    '.kobbkrrrrkbbok.','.kobbkrkkrkbbok.','.kobbbkkkkbbbok.','.kobbbbbbbbbbok.',
    '..kobbbbbbbbok..','...kobbkkbbok...','....kkooookk....','................',
    '................','................','................','................'],
  shellDrake: ['.....kkkkkk.....','....kccccccck...','...kccccccccK...','...kkkkkkkkkk...',
    '...kttttttttk...','..kttttttttttk..','..kttrtttttttk..','..kttttttttttk..',
    '..kttttttttttk..','...kkkkkkkkkkk..','................','................',
    '................','................','................','................'],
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
  hit:[[-1,0,0],[-2,0,1],[0,0,0]],
  telegraph:[[-1,0,1],[-2,0,2],[-1,0,1]],
  active:[[2,1,-1],[3,1,0],[2,0,1],[1,0,0]],
  recover:[[1,0,2],[0,0,1],[0,0,0]],
  death:[[0,0,2],[0,0,4],[0,0,5],[0,0,6]],
  hop:[[1,1,1],[2,-1,0],[1,-1,-1],[0,1,0]],
  land:[[0,1,4],[0,1,2],[0,0,0]],
};
function frameOf(id:SpriteId, state:SpriteState, frame:number, flash:boolean|'hurt') {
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
    g.fillStyle = flash && ch!=='k' && ch!=='K' ? flash==='hurt'?'#ef615b':'#fff1cd' : color;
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
/** Opaque silhouette of the rendered frame, not the padded sprite sheet cell. */
export interface SpriteFootprint { width:number; bottom:number }
const opaqueFrames=new WeakMap<CanvasImageSource,Map<string,SpriteFootprint>>();
let footprintContext:CanvasRenderingContext2D|undefined;
function opaqueFootprint(source:CanvasImageSource,sx:number,sy:number,w:number,h:number):SpriteFootprint {
  let frames=opaqueFrames.get(source);
  if(!frames) opaqueFrames.set(source,frames=new Map());
  const key=sx+':'+sy, cached=frames.get(key);
  if(cached) return cached;
  const ctx=footprintContext??=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!;
  if(ctx.canvas.width<w)ctx.canvas.width=w;
  if(ctx.canvas.height<h)ctx.canvas.height=h;
  ctx.clearRect(0,0,w,h); ctx.drawImage(source,sx,sy,w,h,0,0,w,h);
  const {data}=ctx.getImageData(0,0,w,h);
  let left=w,right=-1,bottom=-1;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(data[(y*w+x)*4+3]>0) {
    left=Math.min(left,x); right=Math.max(right,x); bottom=y;
  }
  const measured={width:Math.max(0,right-left+1),bottom:bottom+1};
  frames.set(key,measured);
  return measured;
}
const actorOptions:SpriteOptions={scale:1,flip:false};
export function sprite(c:Ink, id:SpriteId, state:SpriteState, frame:number, x:number, y:number, scale:number, flash:boolean|'hurt'=false, flip=false,tick?:number,angle?:number,phase?:number,sheetId:SpriteId|BossVariant=id,sheetRow?:string,measure=false):SpriteFootprint|undefined {
  // Pack art is authored at twice the old grid scale; its anchor is the ground contact.
  const row=sheetRow??(id==='siltMortar' && state==='walk'?'idle':state);
  const packed=spriteFrame(sheetId,row,tick??frame*SPRITE_TICK_RATE/SPRITE_FPS);
  actorOptions.scale=scale/(id==='keeper'||id==='matron'||id==='choir'?3:2); actorOptions.flip=flip; actorOptions.angle=angle; actorOptions.flash=flash;
  const deathFrame=tick===0 && frame===FRAMES.death-1?11:spriteFrameIndex(tick??frame*55/3,12,SPRITE_FPS,false);
  if(packed) {
    const sheet=packed.sheet,count=sheet.frames[row];
    const index=phase!==undefined&&sheet.dirs?Math.floor(Math.max(0,Math.min(.999,phase))*count):state==='death'?deathFrame:packed.index;
    if(drawSprite(c,sheetId,row,index,x,y+10,actorOptions)) {
      if(!measure) return;
      const [w,h]=sheet.cell, dir=sheet.dirs?spriteDirection(angle??(flip?Math.PI:0)):0;
      const ink=opaqueFootprint(packed.image,Math.min(count-1,index)*w,packed.sy+dir*h,w,h);
      const size=actorOptions.scale!*(sheet.scale??1);
      return {width:ink.width*Math.round(w*size)/w,bottom:Math.round(y+10)-Math.round(sheet.anchor[1]*size)+ink.bottom*Math.round(h*size)/h};
    }
  }
  const image=frameOf(id,state,frame%FRAMES[state],flash);
  c.save(); c.imageSmoothingEnabled=false; c.translate(Math.round(x),Math.round(y)); if (flip) c.scale(-1,1);
  c.drawImage(image,-8*scale,-8*scale,16*scale,16*scale);
  c.restore();
  if(measure) {
    const ink=opaqueFootprint(image,0,0,16,16);
    return {width:ink.width*scale,bottom:Math.round(y)+(ink.bottom-8)*scale};
  }
}
/** Inner edge of each side channel, measured in from the nearest wall. */
export const STRIP_BANK_X = 95;
const SPLASH_DROPS = [[-19,8],[-14,-8],[-10,4],[-5,-13],[3,-16],[7,7],[13,-12],[19,3],[24,-5]];
const DUST_PIECES = [[-24,2],[-19,9],[-14,-5],[-9,13],[9,-6],[15,11],[21,5],[25,-1]];

/** Pixel foam warns before takeoff and fans out over the water as the enemy rises. */
export function entrySplash(c:Ink,x:number,y:number,phase:number,dir:number,motion:boolean) {
  if(drawSprite(c,'fx-splash','play',motion?Math.min(4,Math.floor(phase*5)):0,x,y+7)) return;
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
  if(drawSprite(c,'fx-landing-dust','play',motion?Math.min(4,Math.floor(phase*5)):0,x,y+4)) return;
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
  anchored:['#c89051','N'], vengeful:['#ff967a','V'], splitting:['#8d6fb0','P'],
  tidebound:['#71d8dc','T'],ripple:['#cc9dff','R'],shellback:['#f0bb69','S'] };
export function affixMark(c:Ink, x:number, y:number, affix:Affix) {
  const [color,letter]=AFFIX_MARK[affix];
  c.strokeStyle=color; c.lineWidth=2; c.beginPath(); c.arc(x,y,16,0,Math.PI*2); c.stroke();
  c.font='bold 9px Georgia, serif'; c.textAlign='center'; c.textBaseline='middle'; c.fillStyle=color;
  c.fillText(letter,x+13,y-13);
}
// Gallery of every sprite, state and frame for visual review at ?gallery.
export const GALLERY_IDS: SpriteId[] = ['mudskipper','warden','caster','lamprey','acolyte','diver','siltMortar','mirrorCrab',
  'netWeaver','swarmling','mender','barbel','harrier','snapjaw','bellows','shellDrake','keeper','matron','choir','player'];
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

function pavement(c:Ink,tile:string[],rand:()=>number,paintedAlpha=1,theme?:StripTheme,h=HEIGHT) {
  box(c,theme?tile[0]:'#15212b',0,0,WIDTH,h);
  const [tw,th]=theme==='market'?[96,16]:theme==='archive'?[64,64]:theme==='cistern'?[16,16]:
    theme==='foundry'?[96,72]:theme==='crypt'?[80,80]:theme==='boiler'?[80,32]:[46,24];
  for(let row=0;row<h/th;row++) for(let col=-1;col<WIDTH/tw;col++) {
    const x=col*tw+(row%2)*(theme&&theme!=='market'?0:tw/2),y=row*th;
    box(c,tile[Math.floor(rand()*tile.length)],x+1,y+1,tw-2,th-2);
    box(c,'#a7c5c619',x+2,y+1,tw-4,1); box(c,theme?'#111b253a':'#09161e66',x+3,y+th-2,tw-4,1);
    if(rand()<0.35) {
      const sx=x+6+rand()*24,sy=y+5+rand()*12;
      box(c,'#15242a60',sx,sy,6,1); box(c,'#15242a60',sx+4,sy+1,4,1);
      box(c,'#628c842a',sx-2,sy+4,12,2);
    }
  }
  if(spriteFrame('tiles-dungeon','floorVariants',0)) {
    c.save(); c.globalAlpha=paintedAlpha;
    for(let y=0;y<h;y+=32) for(let x=0;x<WIDTH;x+=32)
      // grey slab frames 3-7 of puddlesAndWalls: dry stone; floorVariants read teal/mossy
      drawSprite(c,'tiles-dungeon','puddlesAndWalls',3+(x/32+y/32*3)%5,x+16,y+16);
    c.restore();
  }
}

function sceneryLayer(scale:number,h=HEIGHT) {
  const bounded=Number.isFinite(scale) ? Math.max(1/32,Math.min(MAX_BACKING_SCALE,scale)) : 1;
  const layer=document.createElement('canvas');
  layer.width=Math.round(WIDTH*bounded); layer.height=Math.round(h*bounded);
  const c=layer.getContext('2d')!;
  c.setTransform(layer.width/WIDTH,0,0,layer.height/h,0,0);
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
function block(c: Ink,w:Rect,tint?:string) {
  const {x,y,w:width,h}=w;
  c.save(); c.beginPath(); c.rect(x,y,width,h); c.clip();
  box(c,'#22323e',x,y,width,h);
  for (let dy=0;dy<h-5;dy+=24) for (let dx=0;dx<width;dx+=24) {
    if(!drawSprite(c,'tiles-dungeon','wallFaces',Math.floor((x+dx)/24)%8,x+dx+12,y+dy+12,{scale:0.75}))
      tile(c,'dungeon-masonry',x+dx,y+dy,24,0.6);
  }
  // Soft cast shadow under the wall plus warm torch pools; no hard rails.
  box(c,'#0d0f1a66',x,y+h-5,width,3); box(c,'#0a0b1299',x,y+h-2,width,2);
  for (let gx=x+60;gx<x+width;gx+=170) glow(c,gx,y+h-14,58,'#ffb45a2e');
  if(tint) box(c,tint+'66',x,y,width,h);
  c.restore();
}
function water(c:Ink,w:Rect,rand:()=>number, base='#263f46',themed=false) {
  c.save(); c.beginPath(); c.rect(w.x,w.y,w.w,w.h); c.clip();
  box(c,base,w.x,w.y,w.w,w.h);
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
  if(spriteFrame('tiles-water','deep',0)) {
    for(let y=w.y;y<w.y+w.h;y+=32) for(let x=w.x;x<w.x+w.w;x+=32)
      drawSprite(c,'tiles-water','deep',0,x+16,y+16);
    for(let y=w.y;y<w.y+w.h;y+=32) drawSprite(c,'tiles-water',w.x<WIDTH/2?'edgeRight':'edgeLeft',0,
      w.x<WIDTH/2?w.x+w.w-16:w.x+16,y+16);
  }
  if(themed) {
    box(c,base+'c4',w.x,w.y,w.w,w.h);
    for(let y=w.y+6;y<w.y+w.h;y+=17) box(c,'#d7ece533',w.x+12+(y%19),y,22,1);
  }
  c.restore();
}

export function arch(c:Ink,open:boolean,stair:boolean) {
  if(drawSprite(c,'gate','states',open?3:0,400,44,{scale:1.5})) return;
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
export function rack(c:Ink,p:Point,weapon:Weapon,selected:boolean,tick=0,renewed=false) {
  const {x,y}=p;
  // Selection changes the whole display silhouette instead of only tinting its frame.
  const slotY=y-(selected?20:14);
  const show=(scale:number) => paintArt10Base(c,weapon,x,slotY) || (renewed ? drawRenewedWeapon(c,weapon,x-8,slotY) : glyph(c,weapon,x,slotY,scale));
  if(!art10Index()&&animatedSprite(c,'rack',selected?'selected':'unselected',tick,x,y+7)) {
    show(0.65); return;
  }
  ellipse(c,x+3,y+4,29,7,'#3036357f');
  for (const side of [-20,16]) pixels(c,[['#473b32',x+side,y-25,5,28],[brass,x+side+1,y-24,1,25]]);
  pixels(c,[['#3c3531',x-24,y-28,48,7],['#987555',x-24,y-28,48,3],['#745a42',x-22,y-13,44,5]]);
  if(selected) glow(c,x,y-13,29,'#f5cc7466');
  show(0.93);
}
export function shopkeeper(c:Ink, p:Point, nearby:boolean,tick=0) {
  const {x,y}=p;
  if(nearby&&paintArt10Keeper(c,x,y+7,tick))return;
  if(animatedSprite(c,'shopkeeper',nearby?'talk':'idle',tick,x,y+7)) return;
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
  if(drawSprite(c,'lobby-bell','sway',hit?1:0,x,y+8)) return;
  ellipse(c,x+3,y+8,41,11,'#272e3055');
  block(c,{x:x-35,y:y-2,w:70,h:13});
  for(const side of [-31,25]) pixels(c,[['#3c342f',x+side,y-41,7,45],['#966c48',x+side+1,y-40,3,41],[brass,x+side-1,y-34,9,3]]);
  pixels(c,[['#3b312d',x-38,y-46,76,8],['#a68155',x-38,y-46,76,3],['#cfab75',x-34,y-46,68,1],
    ['#513f34',x-2,y-40,4,11],[gold,x-1,y-40,1,10]]);
  c.save(); c.translate(x,y-17); if(hit) c.rotate(0.10); glyph(c,'bell',0,0,1.35); c.restore();
  if(hit) glow(c,x,y-14,30,'#fff0ad4d');
}

/** One strip chunk in local space, with open seams between retained rooms. */
export type StripTheme='market'|'archive'|'cistern'|'foundry'|'crypt'|'boiler';
export const THEMES:Record<StripTheme,{floor:string[];water:string;accent:string;wall:string;seam:string}>={
  market:{floor:['#594135','#624938','#684e3a','#574033'],water:'#38645b',accent:'#c99764',wall:'#915c3f',seam:'#b98558'},
  archive:{floor:['#504966','#5b506f','#544b66','#49425e'],water:'#383863',accent:'#baa4c6',wall:'#716184',seam:'#a699b9'},
  cistern:{floor:['#28565d','#2d6065','#32656a','#285158'],water:'#126779',accent:'#80b9b6',wall:'#3d858b',seam:'#75b0ba'},
  foundry:{floor:['#49322f','#523832','#593b33','#46302e'],water:'#543b31',accent:'#bc805b',wall:'#946248',seam:'#b67e5a'},
  crypt:{floor:['#414e3e','#495940','#4e5d44','#3d4c3d'],water:'#2d5140',accent:'#a7b08c',wall:'#6d7d5c',seam:'#92a179'},
  boiler:{floor:['#3e4c5b','#465565','#4b5b69','#3b4958'],water:'#265381',accent:'#b3aa75',wall:'#6c7e8b',seam:'#a3b4bc'},
};

function themeFloor(c:Ink,theme:StripTheme,h=HEIGHT) {
  const style=THEMES[theme];
  c.save(); c.strokeStyle=style.accent+'21'; c.lineWidth=1;
  if(theme==='market') {
    for(let y=0;y<h;y+=16) { box(c,'#2c231f50',0,y,WIDTH,2); for(let x=(y%32)*4;x<WIDTH;x+=128) box(c,style.accent+'30',x,y+2,2,12); }
  } else if(theme==='archive') {
    for(let y=16;y<h;y+=64) for(let x=16;x<WIDTH;x+=64) { c.strokeRect(x,y,48,48); diamond(c,x+24,y+24,12,style.accent+'18'); }
  } else if(theme==='cistern') {
    for(let y=0;y<h;y+=16) for(let x=0;x<WIDTH;x+=16) { c.strokeRect(x,y,16,16); if((x+y)%64===0) box(c,style.accent+'22',x+2,y+2,12,12); }
  } else if(theme==='foundry') {
    for(let y=0;y<h;y+=72) for(let x=0;x<WIDTH;x+=96) {
      c.strokeRect(x+2,y+2,92,68);
      for(const dx of [8,86]) for(const dy of [8,62]) box(c,style.accent+'3e',x+dx,y+dy,2,2);
    }
  } else if(theme==='crypt') {
    for(let y=0;y<h;y+=80) for(let x=0;x<WIDTH;x+=80) {
      c.beginPath(); c.ellipse(x+40,y+40,31,23,0,0,Math.PI*2); c.stroke();
      box(c,style.accent+'15',x+37,y+25,6,30); box(c,style.accent+'15',x+27,y+34,26,5);
    }
  } else {
    for(let x=14;x<WIDTH;x+=80) {
      box(c,'#202e3d42',x,0,18,h); box(c,style.accent+'28',x+2,0,2,h);
      for(let y=12;y<h;y+=24) box(c,style.accent+'38',x+6,y,8,2);
    }
  }
  c.restore();
}

type FixtureTheme=Exclude<StripTheme,'cistern'>;
const fixtureLight:Record<FixtureTheme,string>={
  market:'#efb875', archive:'#bdabc5', foundry:'#e28b50', crypt:'#d4cc99', boiler:'#a4c4cb',
};

/** Wall fixtures stay over the channels, outside the playable floor. */
function eachFixture(h:number,visit:(x:number,y:number,side:number)=>void) {
  for(const side of [-1,1]) for(let y=side<0?98:164;y<h-60;y+=242) {
    visit(side<0?55:WIDTH-55,y,side);
  }
}

function themeDecor(c:Ink,theme:FixtureTheme,h:number) {
  const accent=fixtureLight[theme];
  eachFixture(h,(x,y,side)=>{
    c.save(); c.translate(x,y); c.scale(-side,1);
    // Break the water reflection into short strokes below each mounted fixture.
    for(let i=0;i<6;i++) {
      const width=19-i*2, shift=[0,-5,3,-2,4,-3][i];
      box(c,accent+(i<2?'29':'18'),shift-width/2,23+i*4,width,i%2+1);
    }
    // The mounting bar connects the footing to the perimeter wall.
    pixels(c,[['#101c24',-34,-3,18,9],['#637275',-33,-4,18,2],['#13212a',-25,14,50,6]]);
    if(theme==='market') {
      glow(c,16,9,45,accent+'42');
      pixels(c,[['#31252a',-23,-6,44,24],['#80604a',-22,0,42,3],['#664835',-19,3,36,12],
        ['#ae855c',-15,6,12,7],['#90704e',0,5,11,8],['#d2a46a',-15,6,12,1],
        ['#33272a',-24,-21,48,16],['#805146',-22,-20,44,11],['#ac7455',-21,-20,42,2],
        ['#967260',-18,-18,8,12],['#967260',1,-18,8,12],['#653f3c',-25,-9,50,5]]);
      lantern(c,18,8);
    } else if(theme==='archive') {
      glow(c,13,9,38,accent+'35');
      pixels(c,[['#201c2b',-22,-25,44,44],['#6e5965',-21,-24,42,2],
        ['#554551',-20,-23,3,40],['#554551',17,-23,3,40],['#493943',-17,14,34,3]]);
      for(const row of [-19,-5]) {
        for(let col=0;col<6;col++) {
          const spine=col%3===0?'#a69279':col%2?'#75687c':'#886255';
          const height=7+col%3*2;
          box(c,spine,-15+col*5,row+11-height,4,height);
          box(c,'#c0a485',-14+col*5,row+8,2,1);
        }
        box(c,'#80665e',-17,row+11,34,2);
      }
      pixels(c,[['#39303e',9,9,13,5],['#d1b798',11,9,9,2],['#bda38b',13,8,5,1]]);
    } else if(theme==='foundry') {
      glow(c,4,4,53,accent+'48');
      // Shallow stacked mold with hot metal visible beneath the rim.
      for(let z=0;z<8;z++) {
        const radius=24-Math.max(0,z-2)*2;
        ellipse(c,0,11-z*2,radius,8,z%2?'#59443d':'#3a3031');
      }
      ellipse(c,0,-3,14,6,'#946148'); ellipse(c,0,-3,11,4,'#402724');
      box(c,'#ca7750',-8,-2,16,2); box(c,'#f4ad69',-5,-3,10,1);
      pixels(c,[['#5b4943',-15,-23,4,14],['#5b4943',11,-23,4,14],['#ae8061',-17,-24,34,3],
        ['#27252a',-8,-22,16,3],['#382b2d',-1,-21,2,12]]);
    } else if(theme==='crypt') {
      glow(c,12,12,39,accent+'40');
      pixels(c,[['#424e49',-20,-20,40,38],['#6f7864',-14,-25,28,8],['#818871',-10,-26,20,2],
        ['#252f32',-14,-17,28,28],['#252f32',-10,-21,20,9],['#535d52',-13,-6,26,14],
        ['#7b8069',-11,-6,23,2],['#363b38',-19,10,38,5],['#8b8c6d',-20,10,40,2]]);
      for(const dx of [-12,11,15]) {
        box(c,'#b0a884',dx,5,2,5); box(c,'#e1c58b',dx,2+dx%2,1,2);
      }
    } else {
      glow(c,13,-1,42,accent+'36');
      pixels(c,[['#25353e',-20,-20,41,34],['#617682',-21,-20,43,3],['#283b43',-5,-12,38,9],
        ['#758b8f',-5,-13,38,2],['#4e626b',-13,-25,9,37],['#92a0a0',-13,-25,2,36],
        ['#334650',14,-13,5,25],['#5b707b',13,-3,7,3],['#7e8b89',16,5,5,3]]);
      ellipse(c,4,-18,8,8,'#2c383d'); ellipse(c,4,-18,6,6,'#969377');
      box(c,'#493d3a',4,-21,1,4); box(c,'#493d3a',4,-18,3,1);
    }
    c.restore();
  });
}

/** Low-contrast motion shares the baked fixture positions and never enters the arena. */
export function stripFixtureMotion(c:Ink,theme:StripTheme,top:number,h:number,time:number,cameraY:number) {
  if(theme==='cistern') return;
  c.save();
  c.fillStyle=fixtureLight[theme];
  eachFixture(h,(x,y,side)=>{
    const worldY=top+y;
    if(worldY<cameraY-34||worldY>cameraY+HEIGHT+34) return;
    for(let i=0;i<3;i++) {
      const phase=(time*(theme==='boiler'?0.43:0.29)+i/3+y*0.013)%1;
      const spread=Math.sin(phase*5+i*2)*5;
      const dx=theme==='market'?17:theme==='crypt'?10:theme==='boiler'?14:1;
      const dy=theme==='crypt'?phase*17+5:9-phase*(theme==='foundry'?36:26);
      c.globalAlpha=Math.sin(phase*Math.PI)*(theme==='foundry'?0.47:0.28);
      c.fillRect(Math.round(x-side*(dx+spread)),Math.round(worldY+dy),theme==='boiler'?3:2,theme==='boiler'?2:1);
    }
  });
  c.restore();
}

/** Wear, joints and plates mark the actual opening without extending into the water. */
function stripThreshold(c:Ink,y:number,facing:number,tint:string) {
  c.save(); c.translate(WIDTH/2,y); c.scale(1,facing);
  box(c,'#18232a',-48,0,96,15);
  box(c,tint,-47,0,94,11);
  box(c,'#22283080',-42,3,84,5);
  box(c,'#151e24',-46,11,92,1);
  for(const x of [-39,-21,0,21,39]) box(c,'#242b33',x,0,1,11);
  for(const x of [-41,33]) {
    box(c,'#353e42',x,12,8,5);
    box(c,'#b39b72',x+1,12,6,1);
  }
  c.restore();
}

export function stripWaterVents(h:number) {
  return [
    {bankX:STRIP_BANK_X-68,x:STRIP_BANK_X-34,y:Math.round(h*0.34)},
    {bankX:WIDTH-STRIP_BANK_X,x:WIDTH-STRIP_BANK_X+34,y:Math.round(h*0.68)},
  ];
}

/** Bottom-to-top pixel slices baked into the room's existing scenery layer. */
function waterVentStack(c:Ink,x:number,y:number) {
  const slices = [
    {w:20,h:13,color:'#10252e'}, {w:18,h:12,color:'#243d45'},
    {w:16,h:11,color:'#324b51'}, {w:16,h:11,color:'#40565b'},
    {w:14,h:10,color:'#4c5754'}, {w:14,h:10,color:'#687371'},
  ];
  for(const [z,slice] of slices.entries()) {
    const top=y-z-Math.floor(slice.h*0.75/2);
    box(c,slice.color,x-slice.w/2,top,slice.w-2,Math.round(slice.h*0.75));
    box(c,slice.color,x-slice.w/2-1,top+2,slice.w,Math.round(slice.h*0.75)-4);
  }
  for(const dx of [-4,0,4]) box(c,'#182f39',x+dx-1,y-9,2,5);
  box(c,'#a38a60',x-5,y-10,9,1);
}

export function stripCoverSilhouette(wall:Rect):Rect {
  return {...wall,y:wall.y-8,h:wall.h+8};
}

import type {LayoutContext} from './roomSetpieces.ts';

export function stripScenery(seed:number, index:number, first:number, last:number, cover:Rect[], landmark?:'shrine'|'bell'|'descent', scale=1, theme?:StripTheme,h=HEIGHT,depth=false,stage=false,dimensional=false,quietLabels=false,artContext?:LayoutContext) {
  const layer=sceneryLayer(scale,h);
  const c=layer.getContext('2d')!, rand=makeRng(seed,'strip-masonry-'+index);
  if(stage) {
    paintedRoom(c,landmark??theme??'cistern',WIDTH,h,STRIP_BANK_X,cover,seed+index*31,dimensional,artContext);
    if(index!==last) stripThreshold(c,0,1,'#75827b');
    if(index!==first) stripThreshold(c,h,-1,'#75827b');
    if(landmark==='shrine'&&!quietLabels) label(c,WIDTH/2,111,'Tide Shrine',true);
    return layer;
  }
  if(theme==='cistern'&&!landmark) {
    cisternScenery(c,index===last,index===first,cover,h,seed+index*31,depth);
    if(index!==last) stripThreshold(c,0,1,'#626e70');
    if(index!==first) stripThreshold(c,h,-1,'#626e70');
    return layer;
  }
  const material=landmark?undefined:theme;
  const floor = landmark==='bell' ? ['#3a343e','#3c3947','#403846','#3c414c'] :
    landmark==='shrine' ? ['#294b48','#345752','#304d49','#395851'] :
    landmark==='descent' ? ['#403e41','#454548','#474548','#3d4045'] :
    material ? THEMES[material].floor : ['#30434e','#354954','#2e414d','#3a4e58'];
  pavement(c,floor,rand,landmark?0.24:0.12,material,h);
  if(material) themeFloor(c,material,h);
  if(landmark!=='descent') for(const vent of stripWaterVents(h)) {
    box(c,'#152e3e',vent.bankX,0,68,h);
    water(c,{x:vent.bankX,y:0,w:68,h},rand,material?THEMES[material].water:landmark==='shrine'?'#30584f':'#363f4f',true);
    waterVentStack(c,vent.x,vent.y);
    const bank=vent.bankX<WIDTH/2?STRIP_BANK_X-4:WIDTH-STRIP_BANK_X;
    box(c,'#172831',bank,0,4,h);
    for(let y=0;y<h;y+=24) {
      box(c,material?THEMES[material].seam+'60':'#768583',bank+1,y,2,21);
      box(c,'#203541',bank-1,y+21,6,2);
    }
  }
  if(landmark==='descent') for(const x of [105,WIDTH-107]) {
    box(c,'#778c7e56',x,0,2,h);
    for(let y=15;y<h;y+=32) box(c,'#b1a77e62',x-2,y,6,2);
  }
  if(landmark==='descent') for(const x of [350,448]) {
    box(c,'#86978837',x,0,2,h);
    for(let y=24;y<h;y+=40) box(c,'#a0afa03c',x-4,y,10,2);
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
  const wallTint=theme?THEMES[theme].wall:undefined;
  block(c,{x:0,y:0,w:24,h},wallTint); block(c,{x:WIDTH-24,y:0,w:24,h},wallTint);
  for(const [y,end] of [[0,index===last],[h-24,index===first]] as const) {
    if(end) block(c,{x:0,y,w:WIDTH,h:24},wallTint);
    else {
      block(c,{x:0,y,w:352,h:24},wallTint); block(c,{x:448,y,w:WIDTH-448,h:24},wallTint);
      stripThreshold(c,y===0?0:h,y===0?1:-1,material?THEMES[material].seam:'#8b806a');
    }
  }
  for(const footprint of cover) {
    const wall=depth?stripCoverSilhouette(footprint):footprint;
    box(c,'#101d268c',footprint.x+5,footprint.y+7,footprint.w,footprint.h); block(c,wall,wallTint);
    box(c,wallTint?wallTint+'b0':'#817b74',wall.x+1,wall.y+1,wall.w-2,2);
    box(c,'#161b25c0',wall.x,wall.y+wall.h-4,wall.w,3);
    if(footprint.w>32 && footprint.h>28) tile(c,'town-clay-jar',wall.x+wall.w-26,wall.y+7,20,0.75);
  }
  if(material&&material!=='cistern') themeDecor(c,material,h);
  else if(!landmark&&(index===0||index===1)) themeDecor(c,index===0?'boiler':'archive',h);
  else for(const x of [52,WIDTH-52]) for(let y=90;y<h-90;y+=250) {
    if(landmark==='descent') lantern(c,x,y);
    else {
      tile(c,landmark==='shrine'?'dungeon-brazier':'dungeon-rune',x-16,y-16,32,0.9);
      glow(c,x,y,52,landmark==='shrine'?'#80e9c848':'#66bbd832');
    }
  }
  if(landmark==='shrine') {
    for(const x of [260,400,540]) {
      ellipse(c,x,235,43,21,'#244044'); ellipse(c,x,234,41,19,'#638e7b'); ellipse(c,x,233,38,17,'#315353');
      for(const dx of [-34,34]) diamond(c,x+dx,234,3,'#b0966d');
    }
    for(const x of [184,616]) {
      tile(c,'dungeon-brazier',x-13,104,26,0.85); glow(c,x,115,48,'#7ac4a13f');
    }
    if(!quietLabels) label(c,400,118,'Tide Shrine',true);
  }
  if(landmark==='bell') {
    for(const x of [300,500]) {
      box(c,'#262733',x-13,25,26,60); box(c,'#635344',x-11,26,22,5);
      for(let y=33;y<75;y+=9) tile(c,'town-chain',x-7,y,14,0.85);
      box(c,'#96724f',x-12,78,24,4);
    }
    for(const x of [236,564]) glow(c,x,63,70,'#ddaa7134');
  }
  else if(landmark==='descent') {
    for(const x of [264,536]) {
      box(c,'#282a34',x-6,25,12,64); box(c,'#8d6c4f',x-4,25,2,61);
      lantern(c,x,73);
    }
  }
  else if(index===last) {
    glow(c,400,42,60,'#f4bd6355'); diamond(c,400,42,18,gold); diamond(c,400,42,11,dark); diamond(c,400,42,5,tide);
    label(c,400,70,'North marker',true);
  }
  return layer;
}

function cisternTile(c:Ink,row:number,frame:number,x:number,y:number) {
  const key='sprites/tiles-cistern.png';
  let image=tiles.get(key);
  if(!image) {
    image=new Image(); tiles.set(key,image); image.onload=()=>{ loadedTiles++; };
    image.src=(import.meta.env?.BASE_URL??'/')+key;
  }
  if(image.complete&&image.naturalWidth) c.drawImage(image,frame%8*32,row*32,32,32,x,y,32,32);
}
// A coordinate hash used only for painted variation; never advances a game RNG.
function cisternHash(x:number,y:number,seed=0) {
  let n=(x*374761393+y*668265263+seed*1442695041)|0;
  n=Math.imul(n^(n>>>13),1274126177); return ((n^(n>>>16))>>>0)/4294967296;
}
function cisternWall(c:Ink,wall:Rect,north=false,quiet=false) {
  const {x,y,w,h}=wall,face=north?28:Math.min(24,h-8),foot=y+h;
  box(c,'#00000059',x,foot,w,3); box(c,'#0000002e',x,foot+3,w,3);
  box(c,north?'#1c1f2b':'#5a6255',x,y,w,h-face);
  box(c,north?'#333940':'#858a76',x+1,y,w-2,1);
  c.save(); c.beginPath(); c.rect(x,foot-face,w,face); c.clip();
  const torches=north?CISTERN_TORCH_X.filter(tx=>tx>=x&&tx<x+w):quiet?[]:cisternCoverTorchX(wall);
  for(let xx=x;xx<x+w;xx+=4) {
    const near=Math.min(...torches.map(tx=>Math.abs(xx+2-tx)));
    // Neutral face values L*28 between sconces, L*45 at a sconce before room lighting.
    const light=Math.max(0,1-near/80),v=Math.round((north?62:47)+light*(north?(quiet?18:40):18));
    box(c,`rgb(${v+3},${v+5},${v})`,xx,foot-face,4,face);
  }
  for(let yy=foot-face;yy<foot;yy+=10) {
    box(c,'#232b2c',x,yy+9,w,1);
    for(let xx=x-32+((yy-(foot-face))%20?16:0);xx<x+w;xx+=32) {
      box(c,'#232b2c',xx,yy,1,10); box(c,'#a4a58a33',xx+2,yy,28,1);
    }
  }
  c.restore();
  box(c,north?'#92947b':'#83866e',x,foot-face,w,1); box(c,'#263b3c',x,foot-2,w,2);
}
function cisternScenery(c:Ink,northClosed:boolean,southClosed:boolean,cover:Rect[],h:number,seed:number,depth:boolean) {
  box(c,'#3a4544',0,0,WIDTH,h);
  for(let y=0;y<h;y+=32) for(let x=0;x<WIDTH;x+=32) {
    const variation=cisternHash(x/32,y/32,seed);
    cisternTile(c,0,Math.floor(variation*8),x,y);
    if(x<STRIP_BANK_X||x>=WIDTH-STRIP_BANK_X) continue;
    if(cisternHash(x,y,seed+2)<1/12) {
      if(variation<0.5) {
        pixels(c,[['#232b2c',x+9,y+5,1,4],['#232b2c',x+10,y+9,4,1],['#232b2c',x+13,y+10,1,5],['#232b2c',x+14,y+14,4,1],['#53605b',x+15,y+15,4,1]]);
      } else {
        pixels(c,[['#4f6650',x+3,y+25,12,3],['#63775a',x+6,y+23,5,2],['#4f6650',x+14,y+27,7,3],['#738167',x+8,y+24,3,1]]);
      }
    }
  }
  // Small puddles recur after three to five tiles, with a broken reflection from the nearest flame.
  for(let row=1;row<h/32-1;row++) for(let col=3+Math.floor(cisternHash(row,0,seed+4)*3);col<21;col+=3+Math.floor(cisternHash(col,row,seed+8)*3)) {
    const x=col*32+5,y=row*32+19,w=13+Math.floor(cisternHash(col,row,seed)*10);
    pixels(c,[['#2e4848',x+3,y,w-4,1],['#324c4b',x,y+1,w,3],['#5d7570',x+2,y+4,w-4,1]]);
    const near=Math.min(...CISTERN_TORCH_X.map(tx=>Math.hypot(x-tx,y-24)),...(!depth?cover.map(wall=>Math.hypot(x-wall.x-wall.w/2,y-wall.y-wall.h)):[]));
    if(near<112) pixels(c,[[depth?'#816d54':'#b59060',x+3,y+1,Math.max(3,w-8),1],['#806d4e',x+6,y+3,4,1]]);
  }
  for(const x of [24,WIDTH-STRIP_BANK_X]) {
    box(c,'#071a20',x,0,STRIP_BANK_X-24,h);
    const edge=x<WIDTH/2?STRIP_BANK_X-8:x;
    for(let y=0;y<h;y+=24) {
      box(c,'#1c1f2b',edge,y,8,24); box(c,'#3d4252',edge+1,y+1,6,21);
      box(c,'#565c6b',edge+1,y+1,2,20);
      if(y%72===0) box(c,'#134650',edge+2,y+16,4,6);
    }
  }
  // Side walls expose their caps only, with an inner edge catching cool light.
  for(const x of [0,WIDTH-24]) { box(c,'#1c1f2b',x,0,24,h); box(c,'#565c6b',x===0?23:x,0,1,h); }
  for(const [y,closed] of [[0,northClosed],[h-32,southClosed]] as const) {
    if(closed) cisternWall(c,{x:24,y,w:WIDTH-48,h:y===0?36:32},y===0,depth);
    else for(const [x,w] of [[24,328],[448,328]]) cisternWall(c,{x,y,w,h:y===0?36:32},y===0,depth);
  }
  for(const footprint of cover) {
    const wall=depth?stripCoverSilhouette(footprint):footprint;
    cisternWall(c,wall,false,depth);
    if(depth) {
      box(c,'#a4aba0',wall.x+1,wall.y+1,wall.w-2,2);
      box(c,'#7b8980',wall.x+1,wall.y+3,2,wall.h-5);
    }
  }
  // Wall-side groups: drain, bucket and chain. Keep the central route quiet.
  for(const [x,y] of [[122,55],[WIDTH-154,h-56]]) {
    if(cover.some(w=>x+44>w.x&&x-16<w.x+w.w&&y+18>w.y&&y-18<w.y+w.h)) continue;
    box(c,'#0b0a1280',x-10,y+8,53,6);
    box(c,'#1c1f2b',x-12,y-3,27,15); box(c,'#565c6b',x-12,y-3,27,2);
    for(let k=0;k<4;k++) box(c,'#3d4252',x-9+k*6,y,2,10);
    pixels(c,[['#0b0a12',x+22,y-8,17,21],['#3d4252',x+23,y-6,14,16],['#7a8090',x+23,y-6,3,14],
      ['#565c6b',x+21,y-8,19,3],['#0c2d35',x+25,y-5,11,3]]);
    for(let k=0;k<5;k++) { box(c,'#565c6b',x+44,y-28+k*5,3,4); box(c,'#1c1f2b',x+45,y-27+k*5,1,2); }
    box(c,'#134650',x-15,y+13,14,3); box(c,'#134650',x-7,y+16,10,2);
  }
}

export interface CisternRoom { top:number; h:number; dark:boolean; walls:Rect[] }
const CISTERN_TORCH_X=[80,240,560,720];
function cisternCoverTorchX(wall:Rect) {
  const points:number[]=[];
  for(let x=wall.x+Math.min(80,wall.w/2);x<wall.x+wall.w;x+=160) points.push(Math.round(x));
  return points;
}
function cisternTorches(room:CisternRoom,paint:(x:number,y:number)=>void,quiet=false) {
  // The central 96 pixels are the open north doorway.
  for(const x of CISTERN_TORCH_X) paint(x,room.top+26);
  if(quiet) return;
  for(const wall of room.walls) if(wall.w>=32&&wall.h>=24)
    for(const x of cisternCoverTorchX(wall)) paint(x,room.top+wall.y+wall.h-8);
}
/** Channel motion is render-clock only, held on one frame when motion is reduced. */
export function cisternWater(c:Ink,rooms:CisternRoom[],time:number,quiet=false) {
  const drift=Math.floor(time*6);
  for(const room of rooms) for(const x of [24,WIDTH-STRIP_BANK_X+8]) {
    const w=STRIP_BANK_X-32;
    c.save(); c.beginPath(); c.rect(x,room.top+32,w,room.h-64); c.clip();
    box(c,'#0c2d35',x,room.top,w,room.h);
    for(let row=-1;row<room.h/19+1;row++) {
      const y=room.top+((row*19+drift)%(room.h+19)+room.h+19)%(room.h+19)-10;
      const xx=x+4+(row*17+190)%Math.max(1,w-25);
      box(c,row%3?'#1f6b6e':'#3a9a8f',xx,y,8+(row+30)%4*4,1);
      if(row%4===0) box(c,'#1f6b6e',xx+6,y+3,11,1);
    }
    const edge=x<WIDTH/2?x+w-1:x;
    box(c,'#7ad1bf',edge,room.top,1,room.h);
    cisternTorches(room,(tx,ty)=>{
      if(Math.abs(tx-(x+w/2))>112) return;
      for(let i=0;i<9;i++) {
        const xx=x+12+((i+Math.floor(drift/(quiet?12:3)))%3)*4,yy=ty+12+i*7;
        box(c,quiet?(i%3?'#70614e':'#998058'):(i%3?'#a98755':'#d6b174'),xx,yy,11-i%3*3,1);
      }
    },quiet);
    c.restore();
  }
}
const cisternPools=new Map<string,HTMLCanvasElement>();
let cisternVignette:HTMLCanvasElement|undefined;
let cisternFloorMinimum:HTMLCanvasElement|undefined;
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
function cisternPool(step:number,quiet:boolean) {
  const key=quiet?'soft':String(step),scale=quiet?0.85:[0.96,1,1.04][step],radius=Math.ceil(112*scale+2);
  let layer=cisternPools.get(key); if(layer) return layer;
  layer=document.createElement('canvas'); layer.width=layer.height=radius*2;
  const c=layer.getContext('2d')!,data=c.createImageData(radius*2,radius*2);
  for(let y=0;y<radius*2;y++) for(let x=0;x<radius*2;x++) {
    const d=Math.hypot(x-radius,y-radius)/scale,threshold=BAYER[(Math.floor(y/2)%4)*4+Math.floor(x/2)%4]/16;
    let alpha:number;
    if(quiet) {
      const falloff=Math.max(0,1-d/112);
      alpha=Math.floor(33*falloff*falloff+threshold);
    } else {
      let band=0;
      for(const edge of [112,72,36]) if(d<edge-2+threshold*4) band++;
      // Pull the floor-light bands below actor rims and attack warnings.
      alpha=Math.round([0,0.055,0.125,0.21][band]*255);
    }
    if(!alpha) continue;
    const i=(y*radius*2+x)*4;
    data.data[i]=255; data.data[i+1]=160; data.data[i+2]=74;
    data.data[i+3]=alpha;
  }
  c.putImageData(data,0,0); cisternPools.set(key,layer); return layer;
}
/** White outside cistern strips, so a seam never changes a neighbouring theme. */
export function cisternLightMask(layer:HTMLCanvasElement,rooms:CisternRoom[],camera:Point,shake:Point,_time:number) {
  if(layer.width!==WIDTH||layer.height!==HEIGHT) { layer.width=WIDTH; layer.height=HEIGHT; }
  const c=layer.getContext('2d')!;
  c.globalCompositeOperation='source-over'; box(c,'#ffffff',0,0,WIDTH,HEIGHT);
  for(const room of rooms) {
    c.save(); c.beginPath(); c.rect(0,room.top-camera.y+shake.y,WIDTH,room.h); c.clip();
    box(c,'#9aa6a8',0,0,WIDTH,HEIGHT);
    c.restore();
  }
  return layer;
}
/** Live Cistern pools stay still while the flame tips move. */
export function cisternLighting(c:Ink,rooms:CisternRoom[],time:number,quiet=false) {
  c.save(); c.globalCompositeOperation='lighter';
  const step=quiet?0:[0,1,2,1,0,2][Math.floor(time*8)%6],pool=cisternPool(step,quiet),radius=pool.width/2;
  for(const room of rooms) {
    c.save(); c.beginPath(); c.rect(24,room.top,WIDTH-48,room.h); c.clip();
    cisternTorches(room,(x,y)=>c.drawImage(pool,Math.round(x-radius),Math.round(y-radius)),quiet);
    for(const edge of [STRIP_BANK_X,WIDTH-STRIP_BANK_X]) {
      const near=edge<WIDTH/2?edge:edge-20,far=edge<WIDTH/2?edge+20:edge-40;
      box(c,'#5fd0c01f',near,room.top+36,20,room.h-68);
      box(c,'#5fd0c00f',far,room.top+36,20,room.h-68);
    }
    c.restore();
  }
  c.restore();
}
function prepareCisternVignette() {
  if(cisternVignette) return;
  cisternVignette=document.createElement('canvas'); cisternVignette.width=WIDTH; cisternVignette.height=HEIGHT;
  cisternFloorMinimum=document.createElement('canvas'); cisternFloorMinimum.width=WIDTH; cisternFloorMinimum.height=HEIGHT;
  const v=cisternVignette.getContext('2d')!,floor=cisternFloorMinimum.getContext('2d')!;
  // Four quantized levels, central 60% clear, maximum corner opacity 55%.
  for(let y=0;y<HEIGHT;y+=4) for(let x=0;x<WIDTH;x+=4) {
    const edge=Math.hypot((x+2-WIDTH/2)/(WIDTH/2),(y+2-HEIGHT/2)/(HEIGHT/2))/Math.SQRT2;
    const alpha=edge<0.6?0:edge<0.7?0.15:edge<0.8?0.30:edge<0.9?0.45:0.55;
    if(!alpha) continue;
    v.fillStyle=`rgba(0,0,0,${alpha})`; v.fillRect(x,y,4,4);
    // A floor-only ambient lift preserves mortar contrast; its darkest stone stays above L*18.
    const minimum=[37,48,46].map(value=>Math.ceil(value*alpha/(1-alpha)));
    floor.fillStyle=`rgb(${minimum.join(',')})`; floor.fillRect(x,y,4,4);
  }
}
/** The final floor minimum is protected before bodies, contact shadows and the unchanged vignette pass. */
export function cisternFloorReadability(c:Ink,rooms:CisternRoom[],camera:Point,shake:Point) {
  prepareCisternVignette();
  for(const room of rooms) {
    const screenY=room.top-camera.y+shake.y;
    c.save(); c.beginPath(); c.rect(STRIP_BANK_X-camera.x+shake.x,screenY+42,WIDTH-STRIP_BANK_X*2,room.h-74); c.clip();
    const exclude=(x:number,y:number,w:number,h:number)=>{
      c.beginPath(); c.rect(0,0,WIDTH,HEIGHT);
      c.rect(x-camera.x+shake.x,screenY+y,w,h); c.clip('evenodd');
    };
    for(const wall of room.walls) exclude(wall.x,wall.y,wall.w,wall.h+6);
    // These are the same drain/bucket/chain groups painted into the room's scenery layer.
    for(const [x,y] of [[122,55],[WIDTH-154,room.h-56]]) {
      if(room.walls.some(w=>x+44>w.x&&x-16<w.x+w.w&&y+18>w.y&&y-18<w.y+w.h)) continue;
      exclude(x-10,y+8,53,6); // Contact shadow.
      exclude(x-12,y-3,27,15); // Drain.
      exclude(x+22,y-8,17,21); exclude(x+21,y-8,19,3); // Bucket and lip.
      for(let k=0;k<5;k++) exclude(x+44,y-28+k*5,3,4);
      exclude(x-15,y+13,14,3); exclude(x-7,y+16,10,2); // Small wet patches.
    }
    c.globalCompositeOperation='lighter'; c.drawImage(cisternFloorMinimum!,0,0); c.restore();
  }
}
export function cisternRoomVignette(c:Ink,rooms:CisternRoom[],camera:Point,shake:Point) {
  prepareCisternVignette();
  for(const room of rooms) {
    c.save(); c.beginPath(); c.rect(0,room.top-camera.y+shake.y,WIDTH,room.h); c.clip();
    c.drawImage(cisternVignette!,0,0);
    c.restore();
  }
}
export function cisternFlames(c:Ink,rooms:CisternRoom[],time:number,quiet=false) {
  for(const room of rooms) cisternTorches(room,(x,y)=>{
    const frame=quiet?Math.floor(time*1.55+cisternHash(x,y)*6)%6:Math.floor(time*10)%6;
    const lean=[-1,0,1,0,-1,1][frame],tip=(quiet?[0,0,0,1,1,0]:[0,1,0,2,1,0])[frame];
    pixels(c,[['#151c23',x-5,y-12,10,20],['#6c5136',x-4,y-11,2,16],['#b38249',x-3,y-11,1,15],
      ['#3e302a',x+2,y-9,2,13],['#aa7743',x-3,y+5,6,2],['#d49c59',x-5,y-1,10,2],
      ['#ffa04a',x-3,y-9,6,7],['#ffa04a',x-1+lean,y-10+tip,2,2],
      ['#f2c77a',x-2,y-8,4,6],[quiet?'#ffe0a1':'#fff1c4',x-1,y-6,2,4]]);
  },quiet);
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

export function waterSurface(c:Ink,top:number,bottom:number,time:number,batched=false,cistern=false) {
  if(top>=bottom) return;
  const frame=Math.floor(time*(cistern?3:5))%4;
  const y=Math.round(top);
  c.save(); c.beginPath(); c.rect(0,y,WIDTH,bottom-y); c.clip();
  box(c,cistern?'#0c2d35c4':'#174961a8',0,y,WIDTH,bottom-y);
  if(cistern) {
    c.translate(Math.floor(time*6)%53,y);
    for(const [i,{path}] of ripplePaths(0).slice(0,2).entries()) { c.fillStyle=i?'#3a9a8f':'#1f6b6e'; c.fill(path); }
  } else if(spriteFrame('tiles-water','shallow',0)) {
    c.globalAlpha*=0.65;
    for(let yy=y;yy<bottom;yy+=32) for(let x=0;x<WIDTH;x+=32)
      animatedSprite(c,'tiles-water','shallow',Math.round(time*SPRITE_TICK_RATE),x+16,yy+16);
  } else if(batched && bottom-y<=HEIGHT+16) {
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
  for(let x=0;x<WIDTH;x+=32) animatedSprite(c,'fx-tide-front','loop',Math.round(time*SPRITE_TICK_RATE),x+16,y);
}
