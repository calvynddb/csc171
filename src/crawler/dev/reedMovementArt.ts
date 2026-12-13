import { DT, PLAYER_SPRINT_SPEED, PLAYER_WALK_SPEED } from '../simulation.ts';
import type { Game } from '../simulation.ts';
import { ATTACK_CLIPS } from '../weaponMotion.ts';
import { reduceMotion } from '../juice.ts';
import atlasUrl from './cistern-art-v3/Reed-03.png?url';
import atlas from './cistern-art-v3/Reed-03.json';
import anchors from './cistern-art-v3/Tick-anchors.json';

import runUrl from './cistern-art-v6/Reed-06.png?url';
import runAtlas from './cistern-art-v6/Reed-06.json';

const runAnchors:Record<string,number[][]>=runAtlas.anchors;
const [width,height]=atlas.cell;
const [anchorX,anchorY]=atlas.anchor;
const tickAnchors:Record<string,number[][]>=anchors;
const octant=(angle:number)=>(Math.round(angle/(Math.PI/4))+8)%8;

export function reedMovementArt(image:HTMLImageElement,motion:boolean,runImage?:HTMLImageElement) {
  let phase=0, facing=0, shotTick=-Infinity, shotAngle=0, hitTick=-Infinity;
  let bank=-1, frame=0;
  const runBank=()=>runImage&&(bank===1||bank===2)?bank-1:-1;
  return {
    sample(game:Game,before:{x:number;y:number;dodging:boolean},hasPointer:boolean) {
      const p=game.player, dx=p.x-before.x, dy=p.y-before.y;
      const distance=Math.hypot(dx,dy);
      const moving=distance/DT>8;
      const sprint=distance/DT>PLAYER_WALK_SPEED+1;
      const dodging=before.dodging||p.dodgeTime>0;
      const validTravel=!dodging&&distance<=PLAYER_SPRINT_SPEED*DT+0.001;
      const gait=sprint?2:1;
      if(validTravel&&distance>0) phase=(phase+distance/(runImage?runAtlas.cyclePixels[gait-1]:atlas.cyclePixels[gait]))%1;
      if(validTravel&&moving) facing=octant(Math.atan2(dy,dx));
      for(const event of game.events) {
        if(event.type==='shot'&&event.tag==='player') {
          shotTick=game.tick;
          shotAngle=p.angle;
        }
        if(event.type==='playerHit') hitTick=game.tick;
      }
      const recovery=game.choreographedKit?ATTACK_CLIPS.reed.recover:.18;
      const kicking=(game.tick-shotTick)*DT<recovery;
      const aiming=game.inputLatch.fire||kicking;
      const crossAim=(octant(kicking?shotAngle:p.angle)-facing+8)%8===atlas.relativeAimOctants[3];
      const supportedAim=moving&&!sprint&&crossAim;
      bank=-1;
      if(p.build?.weapon!=='reed'||game.status==='dead'||dodging||p.attackReleaseTick!==undefined||
        (!moving&&(game.tick-hitTick)*DT<.36)||(aiming&&!supportedAim)) return;
      bank=moving?(supportedAim&&(hasPointer||aiming)?(kicking?4:3):gait):0;
      const posePhase=bank===0?(game.tick*DT/atlas.cycleSeconds[0])%1:phase;
      const run=runBank();
      const count=run>=0?runAtlas.counts[run]:atlas.counts[bank];
      frame=motion&&!reduceMotion()?Math.round(posePhase*count)%count:0;
    },
    paint(context:CanvasRenderingContext2D,x:number,footY:number) {
      if(bank<0) return false;
      context.save();
      context.imageSmoothingEnabled=false;
      const run=runBank();
      if(runImage&&run>=0) {
        const [w,h]=runAtlas.cell;
        const [ax,ay]=runAtlas.anchor;
        const scale=runAtlas.scale;
        context.drawImage(runImage,w*frame,h*(run*8+facing),w,h,
          Math.round(x)-ax*scale,Math.round(footY)-ay*scale,w*scale,h*scale);
      } else context.drawImage(image,width*frame,height*(bank*atlas.dirs.length+facing),width,height,
        Math.round(x)-anchorX*atlas.scale,Math.round(footY)-anchorY*atlas.scale,width*atlas.scale,height*atlas.scale);
      context.restore();
      return true;
    },
    pose() {
      if(bank<0) return {clip:'V2'};
      const run=runBank();
      const clip=run>=0?runAtlas.rows[run]:atlas.rows[bank];
      return {clip,frame,facing:atlas.dirs[facing],anchors:(run>=0?runAnchors:tickAnchors)[clip+frame+'-'+facing]};
    },
  };
}

export async function loadReedMovementArt(image:HTMLImageElement,runImage?:HTMLImageElement) {
  image.src=atlasUrl;
  if(runImage) runImage.src=runUrl;
  await Promise.all([image.decode(),runImage?.decode()]);
}
