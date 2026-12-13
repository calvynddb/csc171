import {distance,move} from '../src/crawler/geometry.ts';
import {RESEARCH_REINFORCEMENT_TELL} from '../src/crawler/researchReinforcement.ts';
import {DT,PLAYER_RADIUS} from '../src/crawler/simulation.ts';
import {squadPadGeometry} from '../src/crawler/squadPlanner.ts';
import {chunkAt,squadViable} from '../src/crawler/strip.ts';

// Prefer an existing legal placement that survives ordinary movement during the tell.
// The forecast ranks pads; the live scheduler still decides whether they are safe.
export function placementPreference(run,request){
  const {game}=run,{vx,vy}=game.player,chunk=chunkAt(run,request.room);
  if(!chunk||!Number.isFinite(vx)||!Number.isFinite(vy)||Math.hypot(vx,vy)<1)return undefined;
  const samples=[];
  const position={...request.player};
  for(let i=0;i<2;i++){
    const seconds=RESEARCH_REINFORCEMENT_TELL*DT/2;
    move(position,vx*seconds,vy*seconds,PLAYER_RADIUS,game.walls,game.arena);
    samples.push({...position});
  }
  if(distance(request.player,position)<1)return undefined;
  return (spawns,roles,pads)=>samples.every(at=>
    // Matches the live reinforcement minimum distance in strip admission.
    pads.every(p=>!p||distance(at,p)>=180)&&squadPadGeometry(roles,pads,at)&&
    squadViable({...run,game:{...game,player:{...game.player,...at}}},chunk,spawns,pads,roles));
}
