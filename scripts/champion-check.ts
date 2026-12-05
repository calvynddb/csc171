// Same chamber states, actions and cooldowns; only the champion policy differs. node scripts/champion-check.ts [--quick]
import { cover, dodgy, mobile } from '../src/crawler/bots.ts';
import type { BossId, Weapon } from '../src/crawler/content.ts';
import { spawnBoss } from '../src/crawler/bosses.ts';
import { chooseBossAction, mctsBossAction, scriptedBossAction, MCTS, ROLLOUTS } from '../src/crawler/champion.ts';
import type { BossSnapshot } from '../src/crawler/champion.ts';
import type { Profile } from '../src/crawler/profile.ts';
import { CHAMBER_WALLS, createGame, step } from '../src/crawler/simulation.ts';
import type { Game, Input } from '../src/crawler/simulation.ts';

const quick = process.argv.includes('--quick');
const stand = (game:Game):Input => ({aimX:game.boss!.x,aimY:game.boss!.y,fire:true});
const bots:Record<string,(game:Game)=>Input> = {mobile,dodgy,cover,stand};
const weapons:Weapon[] = ['echo','reed','fan'];
const xs = quick ? [200,600] : [120,200,280,360,440,520,600,680];
const quantile = (v:number[],q:number) => [...v].sort((a,b) => a-b)[Math.floor(q*(v.length-1))];

const policies = {minimax:chooseBossAction,script:(s:BossSnapshot) => scriptedBossAction(s),mcts:mctsBossAction};
for (const policy of ['minimax','script','mcts'] as const) {
  const captured:{snapshot:BossSnapshot;profile:Profile}[] = [], rollouts:number[] = [];
  let counted = ROLLOUTS.count;
  const lost:Record<string,number[]> = {}, wins:Record<string,number[]> = {}, actions = new Map<string,number>();
  for (const id of ['keeper','matron','choir'] as BossId[]) for (const depth of quick ? [1] : [1,4])
  for (const weapon of weapons) for (const x of xs) for (const [name,bot] of Object.entries(bots)) {
    const game = createGame(171);
    game.player.build = {weapon,perks:{},item:null,maxHp:100};
    Object.assign(game.player,{x,y:340});
    Object.assign(game,{depth,room:'boss',walls:CHAMBER_WALLS,doorOpen:false,boss:spawnBoss(id,depth)});
    if (policy !== 'minimax') game.bossPolicy = policy;
    game.onBossDecision = (snapshot,decision) => {
      actions.set(decision.action,(actions.get(decision.action) ?? 0)+1);
      rollouts.push(ROLLOUTS.count-counted); counted = ROLLOUTS.count;
      captured.push({snapshot:structuredClone(snapshot),profile:structuredClone(game.profile)});
    };
    while (game.tick < 9000 && game.status === 'playing' && !game.doorOpen) step(game,bot(game));
    (lost[name] ??= []).push(game.grossDamage);
    (wins[weapon] ??= []).push(Number(game.doorOpen));
  }
  const mean = (v:number[]) => v.reduce((a,b) => a+b,0)/v.length;
  const total = [...actions.values()].reduce((a,b) => a+b,0);
  const entropy = -[...actions.values()].reduce((sum,n) => sum+n/total*Math.log2(n/total),0);
  console.log(`\n${policy}`);
  console.log('win rate by weapon:',Object.entries(wins).map(([w,v]) => `${w} ${(100*mean(v)).toFixed(0)}%`).join(', '));
  console.log('HP lost by player bot:',Object.entries(lost).map(([n,v]) => `${n} ${mean(v).toFixed(1)}`).join(', '));
  console.log(`repeated-tactic vulnerability (stand - dodgy HP lost): ${(mean(lost.stand)-mean(lost.dodgy)).toFixed(1)}`);
  console.log(`attack variety: ${entropy.toFixed(2)} bits over ${total} decisions`);
  console.log(`rollouts per decision: p50 ${quantile(rollouts,0.5)}, p95 ${quantile(rollouts,0.95)}, mean ${mean(rollouts).toFixed(1)}${policy === 'script' ? ' (no-search reference)' : ''}`);
  const times = captured.map(({snapshot,profile}) => { const from = performance.now(); policies[policy](snapshot,profile); return performance.now()-from; });
  console.log(`decision latency: p50 ${quantile(times,0.5).toFixed(2)} ms, p95 ${quantile(times,0.95).toFixed(2)} ms, n ${times.length}`);
  if (policy === 'minimax') { MCTS.rollouts = Math.round(mean(rollouts)); console.log(`mcts budget set to ${MCTS.rollouts} rollouts`); }
}
