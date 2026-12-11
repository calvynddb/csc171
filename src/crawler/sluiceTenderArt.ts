import type { Enemy, Game } from './simulation.ts';
import { sluiceKeys } from './sluiceTender.ts';

type Ink=CanvasRenderingContext2D;
const px=(c:Ink,x:number,y:number,w:number,h:number,color:string)=>{
  c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);
};

/** The Tender has a brass valve crest on its carried pump; it is not a recolored tell. */
export function paintTenderCrest(c:Ink,e:Enemy):void {
  if(!e.sluiceTender)return;
  const x=e.x,y=e.y-30;
  px(c,x-11,y+2,22,10,'#101e2a');px(c,x-8,y-4,16,14,'#4d4738');
  px(c,x-7,y-6,14,4,'#b66c36');px(c,x-3,y-10,6,17,'#dfad60');
  px(c,x-11,y-3,22,4,'#dfad60');px(c,x-7,y-5,14,2,'#f9d17d');
  px(c,x-3,y-3,6,6,'#304f57');px(c,x-1,y-3,3,3,'#a0dcd4');
}
export function paintSluiceGround(c:Ink,game:Game,motion:boolean):void {
  const keys=sluiceKeys(game);
  for(const zone of game.zones)if(zone.sluiceCurrent&&zone.w&&zone.h){
    c.save();c.translate(zone.x,zone.y);c.rotate(zone.angle??0);
    px(c,-zone.w/2,-zone.h/2,zone.w,zone.h,'#2caac654');
    px(c,-zone.w/2,-zone.h/2,zone.w,2,'#88e6e9');
    px(c,-zone.w/2,zone.h/2-2,zone.w,2,'#88e6e9');
    for(const y of [-11,0,11])for(let a=-40;a<=40;a+=20) {
      const offset=motion?((game.tick*2+(y+11)*2)%20)-9:0;
      px(c,a+offset,y,8,2,'#a0f1edac');px(c,a+4+offset,y+2,10,2,'#3599afac');
    }
    c.restore();
  }
  for(const {enemy,key} of keys){
    const s=enemy.sluiceTender!,lane=s.lane;if(!lane)continue;
    const {x,y,w,h}=lane;
    const progress=Math.max(0,Math.min(1,(game.tick-(s.warnTick??0))/Math.max(1,s.until-(s.warnTick??0))));
    const steps=motion?progress:Math.floor(progress*4)/4;
    c.save();c.translate(x,y);c.rotate(lane.angle);
    px(c,-w/2,-h/2,w,h,'#25899832');px(c,-w/2,-h/2,w*steps,h,'#67d6cf40');
    for(let a=-w/2;a<w/2;a+=10){
      px(c,a,-h/2,6,2,'#a0ead9');px(c,a,h/2-2,6,2,'#a0ead9');
    }
    for(const a of [-w/2,w/2-2])px(c,a,-h/2,2,h,'#a0ead9');
    c.restore();
    // Brass heart and dark foot shadow distinguish the breakable key from the cyan floor stencil.
    px(c,key.x-12,key.y+6,24,6,'#13212ebc');px(c,key.x-10,key.y-8,20,15,'#253a40');
    px(c,key.x-8,key.y-8,16,3,'#ffd980');px(c,key.x-8,key.y-4,16,10,'#ae713f');
    px(c,key.x-4,key.y-12,8,13,'#ecc97e');px(c,key.x-2,key.y-7,4,4,'#5b3f36');
    px(c,key.x-8,key.y+3,16,3,'#593e36');
    px(c,key.x-11,key.y-17,22,4,'#142833');
    px(c,key.x-10,key.y-16,20*key.hp/18,2,'#e9bd73');
  }
}
