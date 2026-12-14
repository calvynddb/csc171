/** Node-only source hooks for the reduced-allowance DEV comparison. */
export function allowanceEdits(observer) {
  return [
    ['const legality=new WeakMap', 'const allowances=new WeakMap<RoomPlan,number>();\nconst legality=new WeakMap'],
    ['return {...room,features,predictedLoss,score:', 'const stamped:RoomPlan={...room,features,predictedLoss,score:'],
    ["flank during recovery and keep a clear route around cover.'};", `flank during recovery and keep a clear route around cover.'};
  const allowance=allowances.get(room);
  if(allowance!==undefined) allowances.set(stamped,allowance);
  return stamped;`],
    ['return {...room,waves:room.waves.map(wave => ({...wave,spawns:wave.spawns.map(spawn => ({...spawn}))}))};', `const cloned={...room,waves:room.waves.map(wave => ({...wave,spawns:wave.spawns.map(spawn => ({...spawn}))}))};
  const allowance=allowances.get(room);
  if(allowance!==undefined) allowances.set(cloned,allowance);
  return cloned;`],
    ['  const propose=(current:Stretch,rng:()=>number):Stretch => {', `  const allowanceSlot=(req.revision%3) as 0|1|2;
  const flexible=${observer}?.adjustable && req.revision>0 && req.executionPlan && mutable.includes(allowanceSlot);
  const floor=fightDepth(req,allowanceSlot)===3?6:5;
  const anchor=flexible?budgetFor(req,allowanceSlot):0,native=flexible?nativeBudgetFor(req,allowanceSlot):0;
  const lower=Math.min(native,Math.max(floor,anchor-1)),upper=Math.min(native,anchor+1);
  const edits=new WeakMap<Stretch,number>();
  const audit={anchor,lower,upper,attempted:[0,0],legal:[0,0]};
  const propose=(current:Stretch,rng:()=>number):Stretch => {
    if(flexible && lower<upper && rng()<0.15){
      const room=cloneRoom(current.rooms[allowanceSlot]),before=allowances.get(room)??anchor;
      const allowed=[lower,anchor,upper].filter((value,i,values)=>value!==before&&values.indexOf(value)===i);
      const allowance=allowed[Math.floor(rng()*allowed.length)],delta=allowance-before;
      const trial:Stretch={rooms:[...current.rooms],offers:current.offers};
      const direction=delta<0?0:1;
      audit.attempted[direction]++;
      // Spend each one-point change in reserve slots. An infeasible edit counts as an invalid proposal.
      for(let step=0;step<Math.abs(delta);step++){
        const candidates=room.waves.slice(1).flatMap(wave=>delta<0
          ? wave.spawns.flatMap((spawn,index)=>wave.spawns.length>1&&spawnCost(spawn)===1?[{wave,index}]:[])
          : wave.spawns.length<9?wave.altPads.flatMap(pad=>wave.spawns.every(spawn=>distance(spawn,pad)>=48)
              ? [{wave,pad}]:[]):[]);
        if(!candidates.length){ edits.set(trial,-1); return trial; }
        const choice=candidates[Math.floor(rng()*candidates.length)];
        if('index' in choice) choice.wave.spawns.splice(choice.index,1);
        else choice.wave.spawns.push({...choice.pad,kind:'mudskipper',affix:null});
      }
      room.budget+=delta;
      allowances.set(room,allowance);
      trial.rooms[allowanceSlot]=stampRoom(room,req);
      edits.set(trial,direction);
      return trial;
    }`],
    ['const budget=budgetFor(req,i as 0|1|2),spend=', 'const budget=allowances.get(room)??budgetFor(req,i as 0|1|2),spend='],
    ['  const evaluate=(candidate:Stretch) => repeatedTutorial(candidate)', '  const score=(candidate:Stretch) => repeatedTutorial(candidate)'],
    ['  return {key,counters,initial,fallback,mutable,evaluate,propose};', `  const evaluate=(candidate:Stretch) => {
    const edit=edits.get(candidate);
    if(edit===-1) return null;
    const value=score(candidate);
    if(edit!==undefined&&value!==null&&Number.isFinite(value)){
      audit.legal[edit]++;
      if(${observer}?.scheduled)edits.delete(candidate); // A terrain no-op can return an already-scored incumbent.
    }
    return value;
  };
  if(flexible)${observer}?.captureAllowance?.(req.revision,audit,(winner:Stretch)=>({
    choice:allowances.get(winner.rooms[allowanceSlot])??anchor,planned:winner.rooms[allowanceSlot].budget,
  }));
  return {key,counters,initial,fallback,mutable,evaluate,propose};`],
  ];
}
