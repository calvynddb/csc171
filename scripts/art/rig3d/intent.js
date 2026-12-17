// Intent direction per actor: load, attack and settle angles; asymmetry; three silhouette scales.
// These are authored sprite poses, not game clocks or movement. Positive pitch leans towards aim.
const profiles = {
  'caster': [-6,5,-2,-3,0.04,0.07,0.02,"draw upright, cast through the chest, settle like falling robes"],
  'lamprey': [-9,12,4,7,0.12,0.15,0.07,"coil into an S, lash headfirst, ripple back"],
  'acolyte': [8,-5,3,4,0.08,0.06,0.03,"bow in offering, rise to invoke, dip in reverence"],
  'diver': [-11,12,6,-5,0.13,0.14,0.1,"crouch and rear, spear forward, absorb the landing"],
  'siltMortar': [5,-10,-3,2,0.11,0.05,0.09,"brace low, fire with backward kick, thud onto base"],
  'mirrorCrab': [-3,6,1,-11,0.1,0.05,0.06,"hunker sideways, shear across with the shell, scuttle square"],
  'netWeaver': [-7,8,-2,10,0.06,0.09,0.04,"wind from the hip, fling wide, reel back"],
  'swarmling': [-5,10,-6,-9,0.15,0.13,0.11,"bunch tight, pop forward, bounce off crooked"],
  'barbel': [-4,9,3,6,0.09,0.08,0.06,"swell the belly, shove with the snout, sway to rest"],
  'harrier': [-12,11,-4,-8,0.07,0.12,0.05,"rear tall, slash down on a diagonal, spring back alert"],
  'snapjaw': [-10,12,5,3,0.14,0.11,0.08,"gape back low, clamp forward, chew down the weight"],
  'bellows': [-8,6,2,-2,0.05,0.15,0.14,"inhale tall and back, heave the blast, deflate heavily"],
  'shellDrake': [-6,10,2,-4,0.12,0.08,0.07,"tuck beneath the shell, ram with shoulders, grind to a halt"],
  'keeper': [-5,9,3,4,0.07,0.05,0.06,"gather ponderous authority, drive down, hold the ground"],
  'matron': [-7,7,-3,-7,0.06,0.11,0.04,"draw up maternally, sweep over the brood, curl back protectively"],
  'choir': [-9,4,-1,8,0.08,0.12,0.05,"breathe as one, swell into the note, sway through the echo"],
  'sluiceRegent': [-8,8,2,-6,0.05,0.07,0.04,"rise imperiously, command with a slanted thrust, resume poise"],
  'floodSmith': [-11,-4,-2,5,0.09,0.02,0.13,"heave the hammer back, crash through, sag under the impact"],
  'shopkeeper': [-3,6,1,5,0.04,0.03,0.02,"rock back knowingly, lean in with an offer, settle comfortably"],
  'player-echo': [-6,7,-3,5,0.04,0.09,0.03,"Rear back tall, bark the pulse forward, rebound upright"],
  'player-reed': [-2,4,1,-8,0.02,0.05,0.02,"Slim sidelong set, crisp flick, light settle"],
  'player-fan': [3,6,-4,12,0.09,0.04,0.06,"Gather low and canted, open broad, sway back once"],
  'player-lance': [-10,12,5,-2,0.07,0.14,0.05,"Draw back straight, spear the whole body forward, hold the follow-through"],
  'player-mortar': [8,-11,4,3,0.14,0.08,0.12,"Hunker under the weight, heave, get kicked back, land heavy"],
  'player-chakram': [-5,8,3,-12,0.1,0.11,0.07,"Coil into a deep side lean, sling through, catch balance"],
  'player': [-3,4,-1,0,0.04,0.05,0.03,"Neutral brace, clean push, quiet return; positive pitch means toward aim"],
};
const strikeFrames = {echo:8, reed:6, fan:6, lance:7, mortar:7, chakram:6};
const rad = Math.PI / 180;
const ease = t => { const x = Math.max(0, Math.min(1,t)); return x*x*(3-2*x); };
const between = (t,a,b) => ease((t-a)/(b-a));
const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t);

export function poseIntent(actorId,row,t,strength=1) {
  const p=profiles[actorId], rest=[0,0,0];
  if (!p || !strength) return rest;
  const [load,hit,settle,side,squash,stretch,fold]=p;
  const wind=[-squash,load*rad,-side*rad*.65], impact=[stretch,hit*rad,side*rad];
  const recoil=[-fold,settle*rad,side*rad*.5];
  let value=rest;
  if(row==='telegraph') value=mix(rest,wind,between(t,0,.63));
  else if(row==='active') value=t<.26 ? mix(wind,impact,between(t,.03,.26)) : mix(impact,recoil,between(t,.29,1));
  else if(row==='recover') value=mix(recoil,rest,between(t,.20,1));
  else if(row==='aim') value=mix(rest,wind,between(t,0,.66));
  else if(row==='shoot') value=t<.20 ? mix(wind,impact,between(t,0,.2)) : mix(impact,rest,between(t,.23,1));
  else if(row==='talk') {
    // The closed talk loop rocks back, emphatically leans in, and withdraws.
    value=t<.33 ? mix(rest,wind,between(t,0,.33)) : t<.68
      ? mix(wind,impact,between(t,.33,.68)) : mix(impact,rest,between(t,.7,1));
  } else if(row==='walk' || row==='walk_empty') {
    // Read the weight transfer at two distinct plants without disturbing world position.
    const a=t*Math.PI*2;
    value=[-Math.abs(squash)*.30*Math.cos(2*a), Math.abs(hit)*rad*.26, side*rad*.35*Math.sin(a)];
  } else if(row==='dodge' || row==='dodge_empty') {
    const a=Math.sin(Math.PI*t), x=Math.sin(Math.PI*Math.min(1,t*1.55));
    value=[-.12*a,.13*x,side*rad*.33*a];
  } else if(row==='hit' || row==='hit_empty') {
    value=[-.12*Math.sin(Math.PI*t),-.14*Math.sin(Math.PI*t),side*rad*.38*Math.sin(Math.PI*t)];
  } else if(row==='land' || row==='hop') {
    const a=row==='land'?Math.exp(-4*t)*Math.cos(8*t):Math.sin(Math.PI*t);
    value=[(row==='land'?-squash*.65:stretch*.56)*a,hit*rad*.35*a,side*rad*.22*a];
  } else if(row==='death') {
    // The actor already owns the fall; emphasize the moment of giving way, not the final corpse.
    const a=between(t,.03,.35)*(1-between(t,.43,.83));
    value=[-fold*.75*a,settle*rad*.68*a,side*rad*.7*a];
  } else if(row==='catch_chakram') {
    const a=Math.sin(Math.PI*t);
    value=[-fold*a,-Math.abs(settle)*rad*a,-side*rad*a*.74];
  } else if(row==='fire' || row.startsWith('attack_') || row.startsWith('fire_')) {
    const weapon=row.split('_')[1], strike=(strikeFrames[weapon]??5)/11;
    const split=strike*.69;
    value=t<split ? mix(rest,wind,between(t,0,split)) : t<strike
      ? mix(wind,impact,between(t,split,strike)) : t<strike+.14
      ? mix(impact,recoil,between(t,strike,strike+.14)) : mix(recoil,rest,between(t,strike+.14,1));
  }
  return value.map(v=>v*strength);
}
