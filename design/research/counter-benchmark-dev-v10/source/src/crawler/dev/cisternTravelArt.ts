import type { Weapon } from '../content.ts';
import { reduceMotion } from '../juice.ts';
import { DT, PLAYER_SPRINT_SPEED, PLAYER_WALK_SPEED } from '../simulation.ts';
import atlas from './cistern-art-v7/banks/reed.json';
import reedAttack from './cistern-art-v9/reed-atlas.json';
import mortarAttack from './cistern-art-v9/mortar-atlas.json';
import reedAttackUrl from './cistern-art-v9/reed.png?url';
import mortarAttackUrl from './cistern-art-v9/mortar.png?url';

const urls=import.meta.glob<string>('./cistern-art-v7/banks/*.png',{eager:true,import:'default',query:'?url'});
const [width,height]=atlas.cell;
const [anchorX,anchorY]=atlas.anchor;
type Position={x:number;y:number};
const attacks={reed:{atlas:reedAttack,url:reedAttackUrl},mortar:{atlas:mortarAttack,url:mortarAttackUrl}};
type AttackWeapon=keyof typeof attacks;
const east=(angle:number)=>Math.abs(angle)<Math.PI/8;

async function decodeImage(url:string) {
  const image=new Image();
  image.src=url;
  await image.decode();
  return image;
}

function decodeBank(bank:Weapon|'empty') {
  return decodeImage(urls[`./cistern-art-v7/banks/${bank}.png`]);
}

export function cisternTravelArt(motion:boolean,movingAttack=false) {
  let selected:{weapon:Weapon;held?:HTMLImageElement;empty?:HTMLImageElement;attack?:HTMLImageElement;loading?:Promise<void>}|undefined;
  let phase=0,facing=0,gait=0;
  let eastRun=false;
  let pose:{bank:Weapon|'empty';clip:string;facing:string;frame:number;actionFrame?:number}|null=null;
  function attackCell(angle:number) {
    if(!eastRun||!east(angle)||!motion||reduceMotion()||!selected?.attack) return;
    const weapon=selected.weapon as AttackWeapon;
    const data=attacks[weapon].atlas;
    return {weapon,data,image:selected.attack,frame:Math.round(phase*data.columns)%data.columns};
  }
  return {
    equip(weapon:Weapon) {
      if(selected?.weapon===weapon) return selected.loading??Promise.resolve();
      const selection:NonNullable<typeof selected>={weapon};
      selected=selection;
      const attack=movingAttack&&(weapon==='reed'||weapon==='mortar')?attacks[weapon]:undefined;
      selection.loading=Promise.all([
        decodeBank(weapon),weapon==='chakram'?decodeBank('empty'):undefined,
        attack?decodeImage(attack.url).catch(error=>{ console.warn('Could not load moving attack art',error); }):undefined,
      ])
        .then(([held,empty,image])=>{
          if(selected===selection) { selection.held=held; selection.empty=empty; selection.attack=image||undefined; }
        }).catch(error=>{
          if(selected!==selection) return;
          selected=undefined;
          throw error;
        });
      return selection.loading;
    },
    reset() { phase=0; facing=0; gait=0; eastRun=false; },
    sample(player:Position&{dodgeTime:number},before:Position&{dodging:boolean},sprint:boolean) {
      const dx=player.x-before.x,dy=player.y-before.y;
      const distance=Math.hypot(dx,dy);
      eastRun=false;
      if(before.dodging||player.dodgeTime>0||distance>PLAYER_SPRINT_SPEED*DT+.001||distance===0) return;
      gait=distance/DT>PLAYER_WALK_SPEED+1?1:0;
      phase=(phase+distance/atlas.cyclePixels[gait])%1;
      if(distance/DT>8) {
        const angle=Math.atan2(dy,dx);
        facing=(Math.round(angle/(Math.PI/4))+8)%8;
        eastRun=!sprint&&gait===0&&east(angle);
      }
    },
    paintAttack(context:CanvasRenderingContext2D,x:number,footY:number,row:number,angle:number) {
      const cell=attackCell(angle);
      if(!cell) return false;
      const {data,frame,image,weapon}=cell;
      const [w,h]=data.cell,[ax,ay]=data.anchor,{scale}=data;
      context.save();
      context.imageSmoothingEnabled=false;
      context.drawImage(image,w*frame,h*row,w,h,
        Math.round(x)-ax*scale,Math.round(footY)-ay*scale,w*scale,h*scale);
      context.restore();
      pose={bank:weapon,clip:'movingAttack',facing:'E',frame,actionFrame:row};
      return true;
    },
    attackMuzzle(player:Position&{angle:number}) {
      const cell=attackCell(player.angle);
      if(!cell) return;
      const {data,frame,weapon}=cell;
      const index=data.strike*data.columns+frame;
      const [x,y]=weapon==='reed'?(data.tips[index]??data.grips[index]):data.grips[index];
      return {x:Math.round(player.x)+(x-data.anchor[0])*data.scale,
        y:Math.round(player.y+10)+(y-data.anchor[1])*data.scale};
    },
    paint(context:CanvasRenderingContext2D,x:number,footY:number,discOut:boolean) {
      const image=discOut?selected?.empty:selected?.held;
      if(!selected||!image) return false;
      const frame=motion&&!reduceMotion()?Math.round(phase*atlas.counts[gait])%atlas.counts[gait]:0;
      const scale=atlas.scale;
      context.save();
      context.imageSmoothingEnabled=false;
      context.drawImage(image,width*frame,height*(gait*atlas.dirs.length+facing),width,height,
        Math.round(x)-anchorX*scale,Math.round(footY)-anchorY*scale,width*scale,height*scale);
      context.restore();
      pose={bank:discOut?'empty':selected.weapon,clip:atlas.rows[gait],facing:atlas.dirs[facing],frame};
      return true;
    },
    clearPose() { pose=null; },
    pose() { return pose; },
  };
}
