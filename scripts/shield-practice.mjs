import {createGame,spawnEnemy,stepActors} from '../src/crawler/simulation.ts';
import {bindPlantedScreen} from '../src/crawler/strip.ts';

export function practice(){
  const game=createGame(1002);
  game.room='combat';
  game.walls=[];
  game.liveKit=game.tacticalKit=game.renewedKit=game.choreographedKit=game.coordinatedKit=true;
  Object.assign(game.player,{x:365,y:224,angle:0,build:{weapon:'reed',perks:{},item:null,maxHp:100}});
  const guard=spawnEnemy(game,{kind:'warden',x:445,y:224,affix:null});
  const ally=spawnEnemy(game,{kind:'caster',x:550,y:224,affix:null});
  guard.phase=ally.phase='idle';
  guard.timer=ally.timer=0;
  guard.angle=Math.PI;
  bindPlantedScreen(game,[guard,ally]);
  return {game,guard,ally,advance(moveY=0,dodge=false){
    stepActors(game,{fire:true,moveY,dodge,aimX:ally.x,aimY:ally.y});
  }};
}
