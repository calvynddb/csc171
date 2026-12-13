import type { Game } from './simulation.ts';
import type { Spawn, Point } from './planner.ts';
import type { SquadDraft, SquadRoles } from './squadPlanner.ts';
import type { ResearchDetection } from './researchReinforcement.ts';
import type { Enemy } from './simulation.ts';
import type { Projectile } from './combat.ts';

export interface PilotRequest {
  room:number; wave:number; tick:number; start:Spawn[]; player:Point; depth:number;
  maxBodies:number; pads:readonly Point[]; detection:ResearchDetection;
  rangeEvidence?:{ticks:number;samples:number;close:number;strength:number;original:ResearchDetection['signals']};
  ready?:(spawns:Spawn[],roles:SquadRoles,pads:readonly Point[])=>boolean;
  place:(spawns:Spawn[],roles:SquadRoles,accepts:(pads:readonly Point[])=>boolean)=>Point[]|undefined;
}

export interface ShieldPilotHooks {
  select(request:PilotRequest):SquadDraft|undefined;
  admit?(draft:SquadDraft,home:number):boolean;
  baitReentry?:true;
  harrierReacquire?:true;
  reservePriority?:true;
  reserveCoordinationV6?:true;
  reserveCoordinationV7?:boolean;
  roleEvent?(game:Game,actor:Enemy,reason:string):void;
  reseat?(attempt:{room:number;wave:number;tick:number;family:SquadRoles['family'];original:readonly Point[];
    outcome:'reseated'|'pressure'|'no-legal-pads';replacement?:readonly Point[]}):void;
  frame?(game:Game):void;
  frameEnd?(game:Game):void;
  contact?(game:Game,shot:Projectile,target:Enemy,result:string,remaining:number,stopped:boolean,from:Point):void;
}

// Only the offline development harness installs observers. No browser flag or saved option.
export const shieldPilotHooks=new WeakMap<Game,ShieldPilotHooks>();
