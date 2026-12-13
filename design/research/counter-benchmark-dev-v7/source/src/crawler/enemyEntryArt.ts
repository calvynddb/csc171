import { STRIP_SETTINGS } from './difficulty.ts';
import type { Kind } from './content.ts';

const {splashTicks,hopTicks,landingTicks,edgeX}=STRIP_SETTINGS.entry;
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const height:Partial<Record<Kind,number>>={
  harrier:80, lamprey:57, barbel:59, acolyte:64, caster:68, diver:73,
  warden:47, shellDrake:43, siltMortar:46, mirrorCrab:50, bellows:50, netWeaver:65,
  snapjaw:58, mudskipper:57, swarmling:55,
};

/** Screen choreography only: the deterministic enemy remains on its reserved pad. */
export function enemyEntryPose(kind:Kind,side:'left'|'right',tick:number,padX:number,width:number,motion:boolean) {
  const right=side==='right', origin=right?width-edgeX:edgeX, facing=right?Math.PI:0;
  const flight=clamp((tick-splashTicks)/hopTicks);
  const travel=1-Math.pow(1-flight,1.3);
  const lift=(motion?(height[kind]??57):19)*4*flight*(1-flight);
  // The first quarter reads as an explosive push-off, not a suspended stand.
  const pose=motion?clamp(.13+flight*.87):.44;
  return {
    stage:tick<splashTicks?'warn':tick<splashTicks+hopTicks?'flight':'land',
    origin,facing,right,flight,pose,lift,x:origin+(padX-origin)*travel,
    warning:clamp(tick/splashTicks),land:clamp((tick-splashTicks-hopTicks)/landingTicks),
  } as const;
}

const alternateKinds=new Set<Kind>(['caster','mirrorCrab','warden','acolyte','lamprey','netWeaver','mudskipper','diver','siltMortar','swarmling','barbel','harrier','snapjaw','bellows','shellDrake']);
const isAttackRow=(row:string)=>row==='telegraph'||row==='active'||row==='recover';
/** Keep one attack silhouette from windup to recovery, without saved state or a random draw. */
export function alternateEnemyRow(kind:Kind,id:number,row:string,live:boolean) {
  return live && alternateKinds.has(kind) && isAttackRow(row) ? row+(id%4===0?'Alt2':'Alt') : undefined;
}
export function alternateBossRow(sheet:string,action:string,decisions:number,row:string,live:boolean) {
  if (!live || !isAttackRow(row)) return;
  // Preserve bespoke shots, traversal and directional attacks that need their original tells.
  const fits=sheet==='choir'&&['canon','chord','pulse','toll','ringIn'].includes(action)
    || (sheet==='floodSmith'||sheet==='keeper')&&['slam','quake'].includes(action)
    || sheet==='matron'&&['summon','ringIn','toll'].includes(action)
    || sheet==='sluiceRegent'&&action==='sweep';
  return fits ? row+(decisions%3===0?'Alt2':'Alt') : undefined;
}
