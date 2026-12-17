import { abstractRoomDrafts, abstractRoomWalls } from './roomShapeDrafts.ts';
/// <reference types="vite/client" />
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { WIDTH, HEIGHT } from './planner.ts';
import type { Point, Trap } from './planner.ts';
import { drawRenewedWeapon, getRimStyle, glyph, loadSpriteManifest, preloadRenewedWeapon, setRimStyle } from './art.ts';
import type { StripTheme } from './art.ts';
import { trapState } from './traps.ts';
import { ForgePathDialog, ForgeWorkspace, RelicBadge, ShrineOfferList } from './RelicStops.tsx';
import { FORGE_FORMS, FORGE_TUNES, forgeForms, forgeTunes } from './relicCatalog.ts';
import type { ForgeFormId, ForgeTuneId } from './relicCatalog.ts';
import { FORGE_DEPTH, forgePathChoices, forgePathSummary, forgeRank, forgeUltimate } from './forgePath.ts';
import { lightingPreferences, loadGamePreferences, motionPreferences, saveGamePreferences } from './gamePreferences.ts';
import type { GamePreferences } from './gamePreferences.ts';
import { PlayPreferences } from './PlayPreferences.tsx';
import { GameAudioControls, useCrawlerAudioMute } from './GameAudioControls.tsx';
import { SHRINE_REVEAL_MS } from './vfx/shrineOffer.ts';
import { DT, SHRINE_POINTS } from './simulation.ts';
import { damageEnemy } from './combat.ts';
import type { GameEvent } from './combat.ts';
import type { OpeningJob, OpeningReply, PlanWorker, PreparedOpening, StripController } from './stripPlanning.ts';
import { createStripController } from './stripPlanning.ts';
import { exportPairedStudy, finishPairedStage, loadPairedStudy, pairedRewardOptions, pendingPairedStage, savePairedStudy, startPairedStudy } from './pairedStudy.ts';
import type { PairedStudy, PairedStudyStorage, PairedStudyTelemetry } from './pairedStudy.ts';
import { formalProgress, openFormalAssignment, readFormalSchedule, saveFormalCheckpoint } from './formalPairedStudy.ts';
import { pairedRewardChoices, pairedRewardLedger, pairedLimit, PAIRED_REWARD_CONTENT, PAIRED_STARTERS } from './pairedRewards.ts';
import { readAttackEvidence } from './attackEvidence.ts';
import { readFirstKillObservation } from './firstKillObservation.ts';
import { capturePairedScreenshot } from './pairedStudyScreenshots.ts';
import type { PairedScreenshot, PairedScreenshotMoment } from './pairedStudyScreenshots.ts';
import { recordStrip, INTEGRATED_CONTENT, STRIP_CONTENT, DESCENT_CONTENT, ROSTER_CONTENT, EXECUTION_CONTENT, PRIORITY_CONTENT, COORDINATED_CONTENT, PACE_CONTENT, ESCAPE_CONTENT, AREA_CONTENT, TOLL_CONTENT, PACING_CONTENT } from './stripReplay.ts';
import { matchedDecisionOptions, PAIRED_TRACE_CONTENT, EIGHT_CLEAR_CONTENT, SIX_CLEAR_CONTENT, readDecisionTrace } from './decisionTrace.ts';
import { freshMemory, parseStripMemory, rememberRun, MEMORY_KEY } from './stripMemory.ts';
import { SHRINE_REACH, chosenOffering, chunkAt, chunkIndexAt, roomHeight, roomTop, roomPoint, isForgeStop, shrineOptions, shrineRelic, tideEnabled } from './strip.ts';
import type { StripOptions, StripRun, WindowLog } from './strip.ts';
import { STRIP_SETTINGS } from './difficulty.ts';
import { PREDICTOR2_FEATURES } from './planner.ts';
import { BOSS_NAMES, backingPoint, descentPrompt, makeStripRenderer, rewardName, screenToWorld, stripCamera } from './render.ts';
import type { RenderSettings } from './render.ts';
import { paintShopPurchase, SHOP_FX_SECONDS } from './vfx/gateShopArt.ts';
import { WEAPONS, RENEWED_WEAPONS, PERKS, ITEMS } from './content.ts';
import { playAdaptationCue, playChipCue } from '../game/audio/soundFx.ts';
import { MODS, modLabel } from './mods.ts';
import type { WeaponMod } from './mods.ts';
import type { BossId, Perk, Weapon } from './content.ts';
import { spawnBoss } from './bosses.ts';
import type { BossAction } from './champion.ts';
import { canvasViewport } from './viewport.ts';
import { keyboardMovement } from './movementKeys.ts';
import { bankDescent, createDescent, DESCENT_GATE, DESCENT_GATE_REACH, DESCENT_RACKS, DESCENT_SHOP, nearbyDescent,
  purchaseDescent, startDescent, stepDescent, stripEarnings } from './descent.ts';
import type { Descent, DescentTarget } from './descent.ts';
import { loadMeta, parseMeta, saveMeta, UPGRADES } from './meta.ts';
import type { Meta, Upgrade } from './meta.ts';
import { createSessionLog, recordRoom, serializeLog } from './sessionLog.ts';
import type { SessionLog } from './sessionLog.ts';
import { sessionDirector } from './studyOrder.ts';
import { createAdaptationCueTracker } from './adaptationCue.ts';
import type { AdaptationCue } from './adaptationCue.ts';
import { FieldBoss, FieldDispatch, FieldInteraction, FieldTools } from './FieldInterface.tsx';
import { RunHud } from './RunHud.tsx';
import Simulations from './Simulations.tsx';
import TitleScreen, { type FreePlanner } from './TitleScreen.tsx';
import { bundledArt, art10, art11, art12, art13, art14, botCalibration, botTriplet, practiceBoss, art10Url, loadArt10 } from './art10.ts';
import { useGameScore } from '../game/audio/music.ts';

export function GameMenu({label,children}:{label:string;children:ReactNode}) {
  const panel=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const before=document.activeElement as HTMLElement|null;
    const menu=panel.current!;
    const controls=()=>Array.from(menu.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], summary, [tabindex="0"]')).filter(el=>el.getClientRects().length>0);
    controls()[0]?.focus({preventScroll:true});
    const trap=(event:KeyboardEvent)=>{
      if(event.key!=='Tab') return;
      const available=controls(), first=available[0], last=available[available.length-1];
      if(event.shiftKey&&document.activeElement===first) { event.preventDefault(); last?.focus(); }
      else if(!event.shiftKey&&document.activeElement===last) { event.preventDefault(); first?.focus(); }
    };
    menu.addEventListener('keydown',trap);
    return ()=>{ menu.removeEventListener('keydown',trap); if(before?.isConnected) before.focus({preventScroll:true}); };
  },[]);
  const tone=label==='Shopkeeper'?'merchant':label==='Game settings'?'settings':label==='Paused'?'pause':
    label==='Run ended'||label==='Bell Keeper defeated'||label==='Boss defeated'?'result':'study';
  return createPortal(<div className="veil btb-popup-veil game-popup-layer">
    <div ref={panel} role="dialog" aria-modal="true" aria-label={label} className="dialog btb-popup" data-popup={tone}>
      <span className="btb-popup-kicker" aria-hidden="true">{{
        merchant:'Descent quartermaster',settings:'Player options',pause:'Run on hold',result:'Expedition record',study:'Study session',
      }[tone]}</span>
      {children}
    </div>
  </div>,document.fullscreenElement??document.body);
}

function download(controller:StripController) {
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([JSON.stringify(recordStrip(controller))],{type:'application/json'}));
  link.href=url; link.download='below-the-bell-strip-replay.json'; link.click(); URL.revokeObjectURL(url);
}

function downloadLog(log:SessionLog,run?:StripRun) {
  const data=run?.options.nativeRoles?{...log,pacing:run.pacing,rosterRooms:run.game.rosterRooms,nativeRecords:run.researchReinforcement?.records??[]}:log;
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([serializeLog(data)],{type:'application/json'}));
  link.href=url; link.download=`below-the-bell-session-${log.meta.sessionId}.json`; link.click(); URL.revokeObjectURL(url);
}

function persistLog(log:SessionLog) {
  try { localStorage.setItem(`btb-session-${log.meta.sessionId}`,serializeLog(log)); } catch { /* Storage is optional. */ }
}

const OBSERVED_PAIRED_CONTENT='strip-47+btb-pair-director-15';
const ATTACK_EVIDENCE_PAIRED_CONTENT='strip-48+btb-pair-director-16';
const PAIRED_DIRECTOR_CONTENT='strip-47+btb-pair-director-14';
const SPECIALIST_PAIRED_CONTENT='strip-46+btb-pair-director-13';
const SQUAD_PAIRED_CONTENT='strip-45+btb-pair-director-12';
const SINGLE_WAVE_PAIRED_CONTENT='strip-44+btb-pair-director-11';
const CURRENT_ADAPTIVE_COMBAT={liveReinforcement:true,closeControlEvidence:true,tacticControlEvidence:true,
  reinforcementMoves:true,reinforcementFormations:true,reinforcementFallbacks:true,dominanceBudget:true,singleReinforcement:true,tacticalSquads:true,specialistSquads:true,teammateCover:true} as const;
const DOMINANCE_PAIRED_CONTENT='strip-43+btb-pair-director-10';
const FALLBACKS_PAIRED_CONTENT='strip-42+btb-pair-director-9';
const LEGACY_PAIRED_CONTENT='strip-36+btb-pair-presentation-3';
const FLEX_PAIRED_CONTENT='strip-37+btb-pair-director-4';
const CLOSE_PAIRED_CONTENT='strip-38+btb-pair-director-5';
const TACTIC_PAIRED_CONTENT='strip-39+btb-pair-director-6';
const MOVES_PAIRED_CONTENT='strip-40+btb-pair-director-7';
const FORMATIONS_PAIRED_CONTENT='strip-41+btb-pair-director-8';
const STUDY_FIGHT_LIMIT=8;
const STUDY_ACTIVE_TICK_LIMIT=12*60/DT;
import { downloadTriplet, loadTriplet, saveTripletArm, tripletLabels, tripletOrder } from './devTriplet.ts';
import type { TripletAlgorithm, TripletArm } from './devTriplet.ts';
import { exportTrial, finishTrial, loadTrial, saveTrial, trialOptions, trialContent } from './descentTrial.ts';
const formal=import.meta.env.PROD&&import.meta.env.VITE_BTB_PAIRED_LAUNCHER==='1';
import orderCsv from './play-order-template.csv?raw';
import { rehearsalKey, rehearsalPlan, saveRehearsal, readRehearsal, exportRehearsal, surveyIndex, answerRehearsal, complete, archiveRehearsal } from './pairedRehearsal.ts';
const rehearsal=import.meta.env.DEV&&!art10&&new URLSearchParams(location.search).get('pairedRehearsal')==='1';
const trialId=rehearsal||botCalibration?'10':import.meta.env.DEV&&new URLSearchParams(location.search).get('descentTrial');
const tollTrial=trialId==='10'?10:trialId==='9'?9:trialId==='8'?8:trialId==='7'?7:trialId==='6'?6:trialId==='5'?5:trialId==='4'?4:trialId==='3'?3:trialId==='2',trial=trialId==='1'||!!tollTrial;
const storePair=trial?(storage:PairedStudyStorage,pair:PairedStudy)=>saveTrial(storage,pair,tollTrial):formal?saveFormalCheckpoint:savePairedStudy;
const pairStorageKey=(key:string)=>formal?'btb-formal-director-20:'+key:botCalibration?'btb-bot-calibration-v1:'+key:key;
const browserPairStorage:PairedStudyStorage={
  getItem:key=>window.localStorage.getItem(pairStorageKey(key)),
  setItem:(key,value)=>window.localStorage.setItem(pairStorageKey(key),value),
};
function downloadPair(pair:PairedStudy) {
  const data=botCalibration?JSON.stringify({
    mode:'bot-calibration-dev',version:1,purpose:'bot-calibration',contentVersion:trialContent(10),
    presentation:'art-13',weapon:pair.weapon,seed:pair.seed,complete:!pendingPairedStage(pair),pair,
  }):rehearsal?exportRehearsal(pair):trial?exportTrial(pair,tollTrial):exportPairedStudy(pair);
  if(!data) return;
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  link.href=url; link.download=(botCalibration?`below-the-bell-DEV-bot-calibration-${pair.weapon}-${pair.seed}-${pendingPairedStage(pair)?'partial-':''}`:rehearsal?'below-the-bell-DEV-rehearsal-':tollTrial?'descent-trial-'+trialId+'-dev-':trial?'descent-trial-dev-':'below-the-bell-pair-')+pair.pairId+'.json';
  link.click(); window.setTimeout(()=>URL.revokeObjectURL(url),5000);
}
const screenshotLabels:Record<PairedScreenshotMoment,string>={
  opening:'Gate 1 opening','first-clear':'First room clear','reinforcement-warning':'Reinforcement warning',
  'reinforcement-spawn':'Reinforcement arrival','run-end':'Run end',
};
function PairedScreenshotLinks({pair}:{pair:PairedStudy}) {
  const frames=pair.stages.flatMap(stage=>(stage.result?.screenshots??[]).map(frame=>({frame,run:stage.index+1})));
  if(!frames.length) return null;
  return <details className="study-screenshots"><summary>Download screenshots ({frames.length})</summary>
    <ul>{frames.map(({frame,run})=>{
      const extension=frame.dataUrl.startsWith('data:image/webp;')?'webp':frame.dataUrl.startsWith('data:image/jpeg;')?'jpg':'png';
      return <li key={run+':'+frame.moment}><a href={frame.dataUrl}
        download={`below-the-bell-run-${run}-${frame.moment}-tick-${frame.tick}.${extension}`}>
        Run {run}: {screenshotLabels[frame.moment]}</a></li>;
    })}</ul>
  </details>;
}
function drawPairedWaveTell(canvas:HTMLCanvasElement) {
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  const label='REINFORCEMENTS INCOMING', size=Math.max(14,Math.min(24,canvas.width*.023));
  ctx.save();
  ctx.setTransform(1,0,0,1,0,0);
  ctx.font=`600 ${size}px monospace`;
  const wide=Math.min(canvas.width-16,ctx.measureText(label).width+size*1.4);
  const x=(canvas.width-wide)/2, y=Math.max(30,canvas.height*.12), height=size*1.65;
  ctx.fillStyle='#151e20'; ctx.fillRect(x,y,wide,height);
  ctx.strokeStyle='#d8a86b'; ctx.lineWidth=1.5; ctx.strokeRect(x+.5,y+.5,wide-1,height-1);
  ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillStyle='#ffe7bd';
  ctx.fillText(label,canvas.width/2,y+height/2,Math.max(1,wide-12));
  ctx.restore();
}
interface StudySession { playerId:string; sessionIndex:0|1|2; pair?:PairedStudy }
const calibrationLayouts=[
  {name:'Layout A',ordinal:0},
  {name:'Layout B',ordinal:3},
] as const;

function BotCalibrationMenu({onPlay}:{onPlay:(pair:PairedStudy)=>void}) {
  const [checkpoint]=useState(()=>loadTrial(browserPairStorage,10));
  const saved=checkpoint.ok?checkpoint.value:null;
  const pending=saved&&pendingPairedStage(saved);
  const [weapon,setWeapon]=useState<Weapon>(saved?.weapon??'reed');
  const [layout,setLayout]=useState(saved?.ordinal??calibrationLayouts[0].ordinal);
  const [error,setError]=useState(checkpoint.ok?'':checkpoint.error);
  return <GameMenu label="DEV bot calibration">
    <h2>Bot calibration</h2>
    <p>Development only. Choose a starter and layout for both runs. The second run repeats compatible reward choices.</p>
    <p>New calibration pairs automatically save game screenshots in their JSON.</p>
    <p>WASD move · Shift sprint · Mouse aim and fire · Space dodge · E interact · Q item · Esc pause.</p>
    <p>Reload restarts the unfinished run at the gate and preserves saved rewards. Download the JSON before starting another pair.</p>
    {pending?<><p>{WEAPONS[saved.weapon].name} · {calibrationLayouts.find(option=>option.ordinal===saved.ordinal)?.name}</p>
      <button className="primary" onClick={()=>onPlay(saved)}>{pending.index===0?'Restart run 1':'Continue to run 2'}</button>
      {pending.index===1&&<button onClick={()=>downloadPair(saved)}>Download partial pair</button>}</>
      :<form className="study-form" onSubmit={event=>{
        event.preventDefault();
        if(!checkpoint.ok||!calibrationLayouts.some(option=>option.ordinal===layout)||!PAIRED_STARTERS.includes(weapon))return;
        const latest=loadTrial(browserPairStorage,10);
        if(!latest.ok||latest.value&&pendingPairedStage(latest.value)){
          setError('A calibration pair is already in progress or could not be read. Reload to continue.');
          return;
        }
        const result=saveTrial(browserPairStorage,startPairedStudy('DEV-01',weapon,layout,true),10);
        if(result.ok)onPlay(result.value);else setError(result.error);
      }}>
        <label>Starter weapon<select value={weapon} onChange={e=>setWeapon(e.target.value as Weapon)}>
          {PAIRED_STARTERS.map(id=><option key={id} value={id}>{WEAPONS[id].name}</option>)}
        </select></label>
        <label>Development layout<select value={layout} onChange={e=>setLayout(Number(e.target.value))}>
          {calibrationLayouts.map(option=><option key={option.ordinal} value={option.ordinal}>{option.name}</option>)}
        </select></label>
        <button className="primary" disabled={!checkpoint.ok} type="submit">Start run 1</button>
      </form>}
    {saved&&!pending&&<button onClick={()=>downloadPair(saved)}>Download completed calibration pair</button>}
    {saved&&<PairedScreenshotLinks pair={saved}/>}
    {error&&<p role="alert">{error}</p>}
    <a href="/?pairedRehearsal=1">Back to paired rehearsal</a>
  </GameMenu>;
}

function PairedSetup({onStart,onCancel}:{onStart:(pair:PairedStudy)=>void;onCancel:()=>void}) {
  const [checkpoint]=useState(()=>trial?loadTrial(browserPairStorage,tollTrial):loadPairedStudy(browserPairStorage));
  const existing=checkpoint.ok?checkpoint.value:null;
  const [code,setCode]=useState(trial?'DEV-01':''), [slot,setSlot]=useState(String((existing?.ordinal??-1)+2));
  const [weapon,setWeapon]=useState<Weapon>('echo'), [accepted,accept]=useState(false), [screenshots,setScreenshots]=useState(false);
  const [error,setError]=useState(checkpoint.ok?'':checkpoint.error);
  const unfinished=existing&&pendingPairedStage(existing);
  return <GameMenu label="Paired study">
    <h2>{trial?`Development only / Descent Trial ${trialId}`:'Paired study'}</h2>
    {import.meta.env.DEV&&!trial&&<button onClick={()=>location.assign('/?descentTrial=10')}>Play Trial 10 · coordinated reserve (development only)</button>}
    {unfinished&&!existing?.rewardProtocol
      ? <p>Your saved pair uses its original eight-fight limit and reward rules.</p>
      : <><p>Each run ends after {unfinished&&(existing?.decisionProtocol??0)<2?'six':'eight'} ordinary combat rooms, twelve active minutes, defeat or manual stop.</p>
        <p>Choose or skip shrine and Forge rewards in run 1. Run 2 repeats compatible choices at the same stops.</p>
        <p>Reloading restarts the unfinished run and keeps saved reward choices.</p></>}
    {trial?<p>Slots 1–48 use development seeds only. Odd slots start with depth, even slots with full Descent. Separate local checkpoint.</p>:<p>Use an assigned code, not your name. Combat measurements stay in this browser or the downloaded file. This setup does not submit data. Use with participants only under your approved study protocol.</p>}
    {unfinished&&existing ? <button className="primary" onClick={()=>onStart(existing)}>Resume saved pair</button>
      : <form className="study-form" onSubmit={e=>{e.preventDefault();
        if(!accepted||!checkpoint.ok) return;
        try {
          const pair=startPairedStudy(code,weapon,Number(slot)-1,screenshots);
          const result=storePair(browserPairStorage,pair);
          if(!result.ok) {setError(result.error);return;}
          onStart(result.value);
        } catch(e) {setError(e instanceof Error?e.message:'Could not start study.');}
      }}>
      <label>Assigned participant code<input required readOnly={trial} value={code} onChange={e=>setCode(e.target.value)} autoComplete="off" placeholder="P-01"/></label>
      <label>Allocation slot<input required type="number" min={1} max={trial?48:undefined} step={1} value={slot} onChange={e=>setSlot(e.target.value)}/></label>
      <label>Weapon<select value={weapon} onChange={e=>setWeapon(e.target.value as Weapon)}>
        {PAIRED_STARTERS.map(id=><option key={id} value={id}>{WEAPONS[id].name}</option>)}</select></label>
      <label><input type="checkbox" checked={screenshots} onChange={e=>setScreenshots(e.target.checked)}/> Save automatic game screenshots with this pair.</label>
      <label><input type="checkbox" checked={accepted} onChange={e=>accept(e.target.checked)}/> I am ready for both runs and local study logging.</label>
      <button className="primary" disabled={!accepted||!checkpoint.ok} type="submit">Start at Gate 1</button>
    </form>}
    {existing&&!unfinished&&<><button onClick={()=>downloadPair(existing)}>Download last completed pair</button>
      <PairedScreenshotLinks pair={existing}/></>}
    {error&&<p role="alert">{error}</p>}
    <button onClick={onCancel}>Cancel</button>
  </GameMenu>;
}
function FormalPairedSetup({onStart}:{onStart:(pair:PairedStudy)=>void}) {
  const [error,setError]=useState('');
  const [allocation]=useState(()=>{
    const raw=import.meta.env.VITE_BTB_PAIRED_SCHEDULE;
    if(!raw) return null;
    const schedule=readFormalSchedule(raw);
    if(!schedule.ok) return schedule;
    const progress=formalProgress(browserPairStorage,schedule.value);
    return progress.ok ? {ok:true as const,schedule:schedule.value,...progress.value} : progress;
  });
  return <GameMenu label="Paired study">
    <h2>Below the Bell Paired Study</h2>
    <p>Protocol 2 / director-20. Each run ends after eight ordinary clears, twelve active minutes, defeat or manual stop.</p>
    {!allocation?<p>Collection locked. This launcher needs the final authorized schedule.</p>
      :!allocation.ok?<p role="alert">{allocation.error}</p>
      :<>
        {allocation.next?<><p>{allocation.resume?'Saved pair':'Next assigned pair'}: {WEAPONS[allocation.next.weapon].name}. Pair {allocation.schedule.assign.findIndex(pair=>pair.pairId===allocation.next?.pairId)+1} of 48.</p>
          <button className="primary" onClick={()=>{
            const assigned=allocation.next;
            if(!assigned) return;
            const result=openFormalAssignment(browserPairStorage,allocation.schedule,assigned);
            if(result.ok) onStart(result.value);
            else setError(result.error);
          }}>{allocation.resume?'Resume saved pair':'Start assigned pair and log locally'}</button>
          {allocation.resume&&<p>Reloading restarts the unfinished run and keeps saved reward choices.</p>}
        </>:<p>All 48 pairs are complete.</p>}
        {allocation.last&&<button onClick={()=>downloadPair(allocation.last!)}>Download last completed pair</button>}
      </>}
    {error&&<p role="alert">{error}</p>}
  </GameMenu>;
}
function studyFromUrl():StudySession|null {
  const query=new URLSearchParams(location.search), id=query.get('player')?.trim() || 'test', number=query.get('session') ?? '1';
  // Plain local play is free play. Keep old explicit participant links and the study menu working.
  if(query.get('study')==='0' || (query.get('study')!=='1' && !query.has('player') && !query.has('session'))) return null;
  return id && number && /^[1-3]$/.test(number) ? {playerId:id,sessionIndex:(Number(number)-1) as 0|1|2} : null;
}

function StudySetup({onStart,onCancel}:{onStart:(study:StudySession)=>void;onCancel:()=>void}) {
  const [id,setId]=useState(''), [number,setNumber]=useState('1');
  return <GameMenu label="Study session">
    <h2>Study session</h2>
    <p>Play until eight fight rooms close, or your descent ends. Then answer two questions.</p>
    <form className="study-form" onSubmit={event=>{ event.preventDefault(); if(id.trim()) onStart({playerId:id.trim(),sessionIndex:(Number(number)-1) as 0|1|2}); }}>
      <label>Player id<input required value={id} onChange={event=>setId(event.target.value)} autoComplete="off"/></label>
      <label>Session number<select value={number} onChange={event=>setNumber(event.target.value)}>{[1,2,3].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
      <button className="primary" disabled={!id.trim()} type="submit">Start session</button>
    </form>
    <button onClick={onCancel}>Cancel</button>
  </GameMenu>;
}

function RehearsalMenu({onPlay}:{onPlay:(pair:PairedStudy)=>void}){
  const [plan]=useState(()=>rehearsalPlan(orderCsv));
  const [saved,setSaved]=useState(()=>{
    try{
      const raw=browserPairStorage.getItem(rehearsalKey);
      const p=raw===null?null:readRehearsal(raw);
      if(p&&!plan.some(a=>a.pairId===p.pairId&&a.weapon===p.weapon))throw Error();
      return p;
    }catch{return undefined;}
  });
  const [screens,setScreens]=useState(false),[ready,setReady]=useState(false);
  const [archived,setArchived]=useState(false),[error,setError]=useState('');
  const done=saved&&complete(saved);
  useEffect(()=>{
    if(!saved||!done)return;
    archiveRehearsal(saved).then(()=>setArchived(true),()=>setError('Archive unavailable. Download the pair and reload before continuing.'));
  },[saved,done]);
  if(saved===undefined)return <GameMenu label="DEV save unavailable"><h2>Cannot verify this DEV save</h2><p>Check browser storage access before reloading. Keep the existing save.</p><a href="/?botCalibration=1">Bot calibration &#183; choose weapon</a><a href="/">Return to title</a></GameMenu>;
  function save(next:PairedStudy,play=false){
    const result=saveRehearsal(browserPairStorage,next,saved??null);
    if(!result.ok){setError(result.error);return;}
    setError('');setSaved(result.value);
    if(play)onPlay(result.value);
    else if(complete(result.value))try{downloadPair(result.value);}catch{ /* Manual download remains available. */ }
  }
  if(saved&&surveyIndex(saved)>=0)return <StudySurvey onSubmit={values=>save(answerRehearsal(saved,values))}
    onSkip={()=>save(answerRehearsal(saved))} error={error} backup={()=>downloadPair(saved)}/>;
  const index=saved?plan.findIndex(p=>p.pairId===saved.pairId)+(done?1:0):0;
  const next=plan[index];
  return <GameMenu label="DEV paired rehearsal">
    <h2>{done?'Both runs recorded':'DEV paired rehearsal'}</h2>
    <p>Development only. Formal collection is locked.</p>
    {saved&&done&&<><p role="status">{archived?'Pair archived in this browser. Keep a JSON backup.':'Saving local archive...'}</p>
      <button onClick={()=>downloadPair(saved)}>Download completed pair</button><PairedScreenshotLinks pair={saved}/></>}
    {next&&<><p>Pair {index+1} of {plan.length} · {next.weapon.toUpperCase()} · Same starter and seed for both runs.</p>
      <p>Stop at 8 ordinary clears, 12 active minutes, defeat or manual end. Reward choices repeat at matching stops.</p>
      <p>Keyboard and mouse required. WASD move · Shift sprint · Mouse aim and fire · Space dodge · E interact · Q item · Esc pause.</p>
      <p>Reload restarts unfinished combat at the gate. Saved choices and completed runs stay here.</p>
      {saved&&!done?<><button className="primary" onClick={()=>onPlay(saved)}>{saved.stages[0].result?'Continue to run 2':'Restart run 1'}</button>
        {saved.stages[0].result&&<details><summary>Operator backup (reveals conditions)</summary><button onClick={()=>downloadPair(saved)}>Download partial pair</button></details>}</>
        :<><label><input type="checkbox" checked={screens} onChange={e=>setScreens(e.target.checked)}/> Include game screenshots in this pair</label>
        <label><input type="checkbox" checked={ready} onChange={e=>setReady(e.target.checked)}/> Ready for a local DEV rehearsal</label>
        <button className="primary" disabled={!ready||!!done&&!archived}
          onClick={()=>save(startPairedStudy('DEV-01',next.weapon,next.ordinal,screens),true)}>Start run 1</button></>}
    </>}
    {error&&<p role="alert">{error}</p>}
    <a href="/">Return to title</a>
    <a href="/?botCalibration=1">Bot calibration · choose weapon</a>
    <a href="/?legacyPair=1">Open earlier DEV setup</a>
  </GameMenu>;
}

function StudySurvey({onSubmit,onSkip,error,backup}:{onSkip?:()=>void;error?:string;backup?:()=>void;onSubmit:(survey:NonNullable<SessionLog['survey']>)=>void}) {
  const [adapted,setAdapted]=useState(0), [fair,setFair]=useState(0);
  return <GameMenu label="Session survey">
    <h2>{onSkip?'DEV run survey':'Session survey'}</h2>
    <p>1 = strongly disagree · 5 = strongly agree</p>
    {([{question:'The dungeon felt like it adapted to how I play',value:adapted,set:setAdapted},
      {question:'The fights felt fair',value:fair,set:setFair}]).map(({question,value,set})=><fieldset className="survey-question" key={question}>
      <legend>{question}</legend>
      <div className="survey-ratings">{[1,2,3,4,5].map(rating=><button key={rating} aria-pressed={value===rating} onClick={()=>set(rating)}>{rating}</button>)}</div>
    </fieldset>)}
    <button className="primary" disabled={!adapted||!fair} onClick={()=>onSubmit({adapted,fair})}>Save answers</button>
    {onSkip&&<button onClick={onSkip}>Skip survey</button>}
    {error&&<><p role="alert">{error}</p><button onClick={backup}>Download backup</button></>}
    {rehearsal&&<a href="/?botCalibration=1">Bot calibration &#183; choose weapon</a>}
  </GameMenu>;
}

function playerId():string {
  let id:string|null=null;
  try { id=localStorage.getItem('btb-player-id'); } catch { /* Storage is optional. */ }
  if (id) return id;
  id=crypto.randomUUID();
  try { localStorage.setItem('btb-player-id',id); } catch { /* Storage is optional. */ }
  return id;
}

// Window rows from finished runs, kept so human play can be scored against the predictor.
const WINDOW_KEY='btb-strip-windows';
const logged=new WeakSet<StripRun>();
function storedWindows():WindowLog[] { try { const rows=JSON.parse(localStorage.getItem(WINDOW_KEY)??'[]'); return Array.isArray(rows)?rows:[]; } catch { return []; } }
function downloadWindows(run:StripRun) {
  const data={version:1,strip:run.options.hunterFirst?INTEGRATED_CONTENT:run.options.reservePriority?PRIORITY_CONTENT:run.options.reserveCoordination?COORDINATED_CONTENT:run.options.keeperPace?PACE_CONTENT:run.options.keeperEscape?ESCAPE_CONTENT:run.options.keeperAreas?AREA_CONTENT:run.options.keeperToll?TOLL_CONTENT:run.options.pressurePacing?PACING_CONTENT:run.options.executionPlan?EXECUTION_CONTENT:run.options.rosterSafety?ROSTER_CONTENT:run.options.nativeRoles?DESCENT_CONTENT:STRIP_CONTENT,predictor:STRIP_SETTINGS.version,featureNames:PREDICTOR2_FEATURES,
    coefficients:STRIP_SETTINGS.predictor,windows:[...storedWindows(),...(logged.has(run)?[]:run.windows)]};
  const link=document.createElement('a'), url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
  link.href=url; link.download='below-the-bell-windows.json'; link.click(); URL.revokeObjectURL(url);
}

const stations:DescentTarget[] = [
  {...DESCENT_SHOP,type:'shop'},...DESCENT_RACKS.map(point=>({...point,type:'weapon' as const})),
];
interface WalkTarget { at:Point; station?:DescentTarget; throughGate?:boolean }

function clickedDestination(world:Point, armed:boolean):WalkTarget {
  const station=stations.find(({x,y})=>Math.abs(world.x-x)<=48 && world.y>=y-36 && world.y<=y+31);
  if(station) return {at:station,station};
  if(Math.abs(world.x-DESCENT_GATE.x)<=56 && world.y>=HEIGHT-24 && world.y<=DESCENT_GATE.y+40) {
    return {at:{x:DESCENT_GATE.x,y:armed?HEIGHT-48:DESCENT_GATE.y+34},throughGate:armed};
  }
  return {at:{x:Math.min(WIDTH-36,Math.max(36,world.x)),y:Math.min(2*HEIGHT-36,Math.max(HEIGHT+36,world.y))}};
}

interface PurchaseReceipt { id:Upgrade; serial:number; spent:number }
interface PlaySession {
  lobby:Descent; controller:StripController|null; bossWon:boolean; log:SessionLog|null; studySetup:boolean; studyEnded:boolean;
  adaptation?:AdaptationCue; openedGate?:{room:number;until:number}; modRevealAt?:number;
  purchaseReceipt?:PurchaseReceipt;
  pairedError?:string; retryPair?():void; backupPair?():void; finishPair?(reason:NonNullable<PairedStudyTelemetry['reason']>):void;
  pickPairedReward?(picks:readonly string[]):void; continuePairedReward?():void;
  togglePause():void; leaveShop():void; purchase(id:Upgrade):void; descendAgain():void; continueNorth():void;
  pickForge(form:ForgeFormId,tune:ForgeTuneId):void; pickForgePath(picks:readonly [string,string]):void; leaveForge():void;
  pickMod(index:number):void; openStudy():void; closeStudy():void; submitSurvey(survey:NonNullable<SessionLog['survey']>):void; returnToDescent():void;
}

function ShopPurchaseFx({flash}:{flash:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const node=canvas.current!, c=node.getContext('2d');
    if(!c) return;
    let frame=0, start:number|undefined;
    const draw=(time:number)=>{
      start??=time;
      const seconds=(time-start)/1000;
      if(seconds>=SHOP_FX_SECONDS) { c.clearRect(0,0,node.width,node.height); return; }
      paintShopPurchase(c,node.width,node.height,seconds,flash);
      frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return ()=>cancelAnimationFrame(frame);
  },[flash]);
  return <canvas className="shop-purchase-fx" width={108} height={62} ref={canvas} aria-hidden="true"/>;
}

function DescentShop({session,motion,flash}:{session:PlaySession;motion:boolean;flash:boolean}) {
  const {lobby:{meta},leaveShop,purchase,purchaseReceipt}=session;
  return <GameMenu label="Shopkeeper">
    <div className="shop-heading"><h2>Shopkeeper</h2><p role="status">{meta.shards} shards</p></div>
    <div className="shop descent-shop">
      {(Object.keys(UPGRADES) as Upgrade[]).map(id=>{
        const {name,effect,costs}=UPGRADES[id], level=meta.upgrades[id], cost=costs[level];
        const unavailable=cost===undefined||meta.shards<cost;
        return <button key={id} type="button" aria-disabled={unavailable} onClick={()=>purchase(id)}>
          <span className="btb-shop-product">
            <RelicBadge choice={{id:({vigor:'deepBreath',edge:'heavyStrike',stride:'quickStep',mending:'mendingSalts'})[id],name,description:effect}}/>
            <span><strong>{name}</strong><small>{effect}</small></span>
          </span>
          <span className="btb-shop-price"><small>{level}/{costs.length} owned</small><strong>{cost===undefined?'Max level':`${cost} shards`}</strong></span>
          {motion&&purchaseReceipt?.id===id&&<ShopPurchaseFx key={purchaseReceipt.serial} flash={flash}/>}
        </button>;
      })}
    </div>
    <p className="shop-receipt" role="status">
      {purchaseReceipt&&<>Purchased {UPGRADES[purchaseReceipt.id].name} · −{purchaseReceipt.spent} shards</>}
    </p>
    <button className="primary" onClick={leaveShop}>Leave shop <kbd>Esc</kbd></button>
  </GameMenu>;
}

type StripPlayProps = {seed:number;tide:boolean;memory:boolean;settings:RenderSettings;reduced:boolean};

type TripletRun = {
  algorithm:TripletAlgorithm;
  index:number;
  mate?:ReturnType<typeof pairedRewardChoices>;
  onResult:(arm:TripletArm)=>Promise<void>;
};

function DevTripletMenu(props:StripPlayProps&{prefs:GamePreferences;onPrefs:(value:GamePreferences)=>void}) {
  const [arms,setArms]=useState<TripletArm[]>();
  const [error,setError]=useState(false), [playing,setPlaying]=useState(false);
  const [pair]=useState(()=>startPairedStudy('DEV-01','reed',3));
  useEffect(()=>{void loadTriplet().then(setArms,()=>setError(true));},[]);
  const algorithm=arms&&tripletOrder[arms.length];
  if(playing&&arms&&algorithm) return <StripSession {...props} initialPair={pair}
    onRunSaved={()=>setPlaying(false)} devTriplet={{algorithm,index:arms.length,
      ...(arms.length?{mate:pairedRewardChoices(arms[0].telemetry.rewardLedger?.entries??[])}:{}),
      onResult:async arm=>{await saveTripletArm(arm);setArms([...arms,arm]);setPlaying(false);}}}/>;
  return <GameMenu label="DEV Reed triplet">
    <h2>DEV Reed triplet</h2>
    <p>Play the same layout with Reed in three fresh runs. Each ends at eight ordinary clears, 12 active minutes, defeat, or an early stop.</p>
    <p>Choose rewards in run 1. Later runs repeat those choices at matching milestones.</p>
    <p>Completed arms save in this browser. Reloading during a fight restarts that arm.</p>
    {error&&<p role="alert">The triplet save could not load. Check browser storage and reload.</p>}
    {!arms&&!error&&<p>Loading saved arms…</p>}
    {arms&&<ol>{tripletOrder.map((id,index)=><li key={id}>{tripletLabels[id]}{arms[index]? ' · Saved':''}</li>)}</ol>}
    {algorithm&&<button className="primary" onClick={()=>setPlaying(true)}>Play {tripletLabels[algorithm]}</button>}
    {!!arms?.length&&<button onClick={()=>downloadTriplet(arms)}>{algorithm?'Download partial triplet':'Download complete triplet'}</button>}
    <a href="/">Return to title</a>
  </GameMenu>;
}

export default function StripPlay(props:StripPlayProps) {
  useCrawlerAudioMute();
  const [started,setStarted]=useState(false), [showSettings,setShowSettings]=useState(false);
  const [planner,setPlanner]=useState<FreePlanner>('hill');
  const [simulations,setSimulations]=useState(false);
  const [artReady,setArtReady]=useState(!art10&&!bundledArt), [artError,setArtError]=useState(false);
  useEffect(()=>{
    if(!art10&&!bundledArt) return;
    let active=true;
    void loadArt10(loadSpriteManifest).then(()=>{if(active) setArtReady(true);},error=>{
      console.error(error);
      if(active) setArtError(true);
    });
    return ()=>{active=false;};
  },[]);
  const [prefs,setPrefs]=useState(loadGamePreferences);
  const [showPaired,setShowPaired]=useState(trial||import.meta.env.DEV&&location.search==='?legacyPair=1'), [initialPair,setInitialPair]=useState<PairedStudy>();
  const settings=useRef<RenderSettings>({flash:!props.reduced,motion:!props.reduced});
  Object.assign(settings.current,motionPreferences(prefs,props.reduced),lightingPreferences(prefs));
  useEffect(()=>{setRimStyle(prefs.contrast?'contrast':'material');},[prefs.contrast]);
  const update=(next:GamePreferences)=>{if(!art10)saveGamePreferences(next);setPrefs(next);};
  const titleBlocked=useGameScore(formal||started||simulations||studyFromUrl() ? undefined : 'title');
  if(!artReady) return <main className="crawler"><img src={art10Url('interface/loading.png')} alt="" style={{width:'min(100%,480px)',imageRendering:'pixelated'}}/><p>{artError?'Game art could not load.':'Loading the cistern…'}</p><a href="/">Retry</a></main>;
  if(botTriplet) return <DevTripletMenu {...props} settings={settings.current} prefs={prefs} onPrefs={update}/>;
  if(formal&&!started) return <FormalPairedSetup onStart={pair=>{setInitialPair(pair);setStarted(true);}}/>;
  if(rehearsal&&!started)return <RehearsalMenu onPlay={pair=>{setInitialPair(pair);setStarted(true);}}/>;
  if(botCalibration&&!started)return <BotCalibrationMenu onPlay={pair=>{setInitialPair(pair);setStarted(true);}}/>;
  if(simulations) return <Simulations onBack={()=>setSimulations(false)} settings={settings.current}/>;
  return started ? <StripSession {...props} freePlanner={planner} onRunSaved={()=>setStarted(false)} initialPair={initialPair} settings={settings.current} prefs={prefs} onPrefs={update}/> : <>
    <TitleScreen musicBlocked={titleBlocked} reduced={props.reduced||!prefs.effects} onStart={()=>setStarted(true)} onSettings={()=>setShowSettings(true)} planner={planner} onPlanner={setPlanner} onSimulate={()=>setSimulations(true)}/>
    {showPaired&&<PairedSetup onStart={pair=>{setInitialPair(pair);setStarted(true);setShowPaired(false);}} onCancel={()=>setShowPaired(false)}/>}
    {showSettings&&createPortal(<div className="crawler play-settings-modal" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();setShowSettings(false);}}}>
      <GameMenu label="Game settings"><h2>Settings</h2><button className="primary" onClick={()=>setShowSettings(false)}>Back to title</button>
        <PlayPreferences value={prefs} reduced={props.reduced} onChange={update}/>
      </GameMenu>
    </div>,document.body)}
  </>;
}

function StripSession({freePlanner,seed,tide,memory,settings,reduced,prefs,onPrefs,initialPair,onRunSaved,devTriplet}:StripPlayProps&{freePlanner?:FreePlanner;onRunSaved:()=>void;prefs:GamePreferences;onPrefs:(value:GamePreferences)=>void;initialPair?:PairedStudy;devTriplet?:TripletRun}) {
  const playPrefs=useRef(prefs); playPrefs.current=prefs;
  const canvas=useRef<HTMLCanvasElement>(null);
  const host=useRef<HTMLElement>(null);
  const current=useRef<PlaySession|null>(null), carried=useRef<Meta|null>(null);
  const [attempt,setAttempt]=useState(0);
  const [fullscreen,setFullscreen]=useState(false);
  const [study,setStudy]=useState<StudySession|null>(()=>initialPair?{playerId:initialPair.participantCode,sessionIndex:pendingPairedStage(initialPair)?.index??0,pair:initialPair}:studyFromUrl());
  const [,refresh]=useState(0);
  useEffect(()=>{
    const update=()=>setFullscreen(document.fullscreenElement===host.current);
    document.addEventListener('fullscreenchange',update);
    return ()=>document.removeEventListener('fullscreenchange',update);
  },[]);
  function toggleFullscreen() {
    if(document.fullscreenElement) { void document.exitFullscreen?.().catch(()=>{}); return; }
    const target=host.current as (HTMLElement & {webkitRequestFullscreen?:()=>Promise<void>})|null;
    const request=target?.requestFullscreen ?? target?.webkitRequestFullscreen;
    if(request) void request.call(target)?.catch(()=>{});
  }
  const lastOffer=useRef<{name:string;text:string}|null>(null), usedPrev=useRef(false), toastRef=useRef<{name:string;text:string;until:number}|null>(null);

  useEffect(()=>{
    const surface=canvas.current!;
    let stored:string|null=null;
    try { stored=localStorage.getItem(MEMORY_KEY); } catch { /* Storage is optional. */ }
    const pair=study?.pair, stage=pair&&pendingPairedStage(pair);
    const modernControls=!study||!!pair;
    const pairContent=devTriplet?trialContent(10):trial&&pair?trialContent(tollTrial):pair?.decisionProtocol===3?PAIRED_TRACE_CONTENT:pair?.decisionProtocol===2?EIGHT_CLEAR_CONTENT:pair?.decisionProtocol?SIX_CLEAR_CONTENT:pair?.rewardProtocol?PAIRED_REWARD_CONTENT:pair?.stages.find(s=>s.result)?.result?.contentVersion??
      (pair?.stages.some(s=>s.result)?LEGACY_PAIRED_CONTENT:ATTACK_EVIDENCE_PAIRED_CONTENT);
    const matchedRewards=devTriplet?{ordinaryLimit:8 as const,mate:devTriplet.mate}:pair&&pairedRewardOptions(pair);
    const tripletOptions=devTriplet&&stage&&matchedRewards?trialOptions('adaptive',matchedRewards,stage.seed,10):undefined;
    if(tripletOptions&&devTriplet?.algorithm==='depth') delete tripletOptions.dominanceBudget;
    const attackEvidence=pairContent===ATTACK_EVIDENCE_PAIRED_CONTENT||pairContent===PAIRED_REWARD_CONTENT;
    const observed=attackEvidence||pairContent===OBSERVED_PAIRED_CONTENT;
    const pairCombatContent=observed?PAIRED_DIRECTOR_CONTENT:pairContent;
    const director=stage ? (stage.director==='adaptive'?'adaptive':'neutral') : study ? sessionDirector(study.playerId,study.sessionIndex) : 'adaptive';
    const options:StripOptions=tripletOptions&&devTriplet?{...tripletOptions,devTripletPlanner:devTriplet.algorithm}:trial&&stage&&matchedRewards?trialOptions(stage.director,matchedRewards,stage.seed,tollTrial):pair ? {tide:false,living:true,gated:true,memory:null,
        ...(stage&&pair.decisionProtocol?{...matchedDecisionOptions(stage.director),...(pair.decisionProtocol===3?{plantedScreen:true as const}:{}),matchedRewards}:stage?{pairedResearch:stage.director,...(observed?{firstKillObservation:true as const}:{}),
        ...(attackEvidence?{attackEvidence:true as const}:{}),...(matchedRewards?{matchedRewards}:{}),
        ...([PAIRED_DIRECTOR_CONTENT,SPECIALIST_PAIRED_CONTENT,SQUAD_PAIRED_CONTENT,SINGLE_WAVE_PAIRED_CONTENT,DOMINANCE_PAIRED_CONTENT,FALLBACKS_PAIRED_CONTENT,FORMATIONS_PAIRED_CONTENT,MOVES_PAIRED_CONTENT,TACTIC_PAIRED_CONTENT,CLOSE_PAIRED_CONTENT,FLEX_PAIRED_CONTENT].includes(pairCombatContent)?{liveReinforcement:true as const}:{}),
        ...([PAIRED_DIRECTOR_CONTENT,SPECIALIST_PAIRED_CONTENT,SQUAD_PAIRED_CONTENT,SINGLE_WAVE_PAIRED_CONTENT,DOMINANCE_PAIRED_CONTENT,FALLBACKS_PAIRED_CONTENT,FORMATIONS_PAIRED_CONTENT,MOVES_PAIRED_CONTENT,TACTIC_PAIRED_CONTENT,CLOSE_PAIRED_CONTENT].includes(pairCombatContent)?{closeControlEvidence:true as const}:{}),
        ...([PAIRED_DIRECTOR_CONTENT,SPECIALIST_PAIRED_CONTENT,SQUAD_PAIRED_CONTENT,SINGLE_WAVE_PAIRED_CONTENT,DOMINANCE_PAIRED_CONTENT,FALLBACKS_PAIRED_CONTENT,FORMATIONS_PAIRED_CONTENT,MOVES_PAIRED_CONTENT,TACTIC_PAIRED_CONTENT].includes(pairCombatContent)?{tacticControlEvidence:true as const}:{}),
        ...([PAIRED_DIRECTOR_CONTENT,SPECIALIST_PAIRED_CONTENT,SQUAD_PAIRED_CONTENT,SINGLE_WAVE_PAIRED_CONTENT,DOMINANCE_PAIRED_CONTENT,FALLBACKS_PAIRED_CONTENT,FORMATIONS_PAIRED_CONTENT,MOVES_PAIRED_CONTENT].includes(pairCombatContent)?{reinforcementMoves:true as const}:{}),
        ...([PAIRED_DIRECTOR_CONTENT,SPECIALIST_PAIRED_CONTENT,SQUAD_PAIRED_CONTENT,SINGLE_WAVE_PAIRED_CONTENT,DOMINANCE_PAIRED_CONTENT,FALLBACKS_PAIRED_CONTENT,FORMATIONS_PAIRED_CONTENT].includes(pairCombatContent)?{reinforcementFormations:true as const}:{}),
        ...([PAIRED_DIRECTOR_CONTENT,SPECIALIST_PAIRED_CONTENT,SQUAD_PAIRED_CONTENT,SINGLE_WAVE_PAIRED_CONTENT,DOMINANCE_PAIRED_CONTENT,FALLBACKS_PAIRED_CONTENT].includes(pairCombatContent)?{reinforcementFallbacks:true as const}:{}),
        ...([PAIRED_DIRECTOR_CONTENT,SPECIALIST_PAIRED_CONTENT,SQUAD_PAIRED_CONTENT,SINGLE_WAVE_PAIRED_CONTENT,DOMINANCE_PAIRED_CONTENT].includes(pairCombatContent)&&stage.director==='adaptive'?{dominanceBudget:true as const}:{}),
        ...(pairCombatContent===SINGLE_WAVE_PAIRED_CONTENT&&stage.director==='adaptive'?{singleReinforcement:true as const}:{}),
        ...(pairCombatContent===SQUAD_PAIRED_CONTENT&&stage.director==='adaptive'?{singleReinforcement:true as const,tacticalSquads:true as const}:{}),
        ...(pairCombatContent===SPECIALIST_PAIRED_CONTENT&&stage.director==='adaptive'?{singleReinforcement:true as const,tacticalSquads:true as const,specialistSquads:true as const}:{}),
        ...(pairCombatContent===PAIRED_DIRECTOR_CONTENT&&stage.director==='adaptive'?CURRENT_ADAPTIVE_COMBAT:{})}:{})}
      : {tide:study?tide:false,living:true,gated:true,mods:true as const,memory:memory && !study ? parseStripMemory(stored) ?? freshMemory() : null,
      ...(study ? {director} : {...(art14?{art14:true as const,practiceBoss}:art10?{}:{...(freePlanner==='depth'?{director:'neutral' as const}:{hunterFirst:true as const,...(freePlanner==='rules'?{rulesOnly:true as const}:{})}),reserveCoordination:true as const,reservePriority:true as const}),...CURRENT_ADAPTIVE_COMBAT,keeperPace:true as const,keeperEscape:true as const,keeperAreas:true as const,keeperToll:true as const,pressurePacing:true as const,executionPlan:true as const,rosterSafety:true as const,nativeRoles:true as const,plantedScreen:true as const,counterLearning:true as const,roomier:true as const,hookDisk:true as const,combatPacing:true as const,keeperNavigation:true as const,warningCleanup:true as const,relics:true as const,simpleKit:true as const,dryRun:true as const,evolvedForge:true as const}),
      ...(!study && new URLSearchParams(location.search).get('peakRelief')==='1' ? {peakRelief:true as const} : {})};
    const lobby=createDescent(stage?.seed??seed,pair?parseMeta(null):carried.current??loadMeta());
    let saved=false;
    const draw=makeStripRenderer(surface,settings,!study||!!pair);
    // Startup planning shares the same worker that serves the rest of this run.
    const newPlanner=()=>new Worker(new URL('./planning.worker.ts',import.meta.url),{type:'module'});
    let starter:Worker|undefined, prepared:PreparedOpening|undefined, ticket=0, pendingSince=0, requested='';
    if(!study) try {
      starter=newPlanner();
      starter.onerror=()=>{starter?.terminate();starter=undefined;};
      starter.onmessage=({data}:MessageEvent<OpeningReply>)=>{
        if(!data.opening||data.ticket!==ticket) return;
        draw.warmOpening(seed,data.opening.initial[0]);
        prepared=data.opening;
      };
    } catch { /* Use the synchronous fallback if workers are unavailable. */ }
    const requestOpening=()=>{
      const weapon=lobby.game.player.build?.weapon;
      if(!starter||!weapon)return;
      const key=JSON.stringify([weapon,lobby.meta.upgrades]);
      if(key===requested)return;
      if(requested)draw.clearOpening();
      requested=key; prepared=undefined; pendingSince=performance.now();
      const job:OpeningJob={opening:{seed,options:{...options,weapon,upgrades:{...lobby.meta.upgrades}},ticket:++ticket}};
      try { starter.postMessage(job); } catch {starter.terminate();starter=undefined;}
    };
    const takePlanner=()=>{
      if(starter) { const worker=starter;starter=undefined;return worker as unknown as PlanWorker; }
      return newPlanner() as unknown as PlanWorker;
    };
    const adaptationTracker=createAdaptationCueTracker();
    const keys=new Set<string>(), tapped=new Set<string>();
    let mouseDown=false, fireTap=false, sprintHeld=false, pointer:Point|undefined, walk:WalkTarget|undefined, modOpen=false;
    let last=performance.now(), debt=0, frame=0, lastHud=0, lastGateRoom=-1, lastGateOpen:boolean|undefined, renderTick=0;
    let purchaseSerial=0;
    const session:PlaySession={lobby,controller:null,bossWon:false,log:null,studySetup:false,studyEnded:false,togglePause,leaveShop,
      purchase(id) {
        const before=lobby.meta.shards;
        if(!purchaseDescent(lobby,id,art10?{getItem:()=>null,setItem:()=>{}}:undefined)) return;
        carried.current=lobby.meta;
        requestOpening();
        session.purchaseReceipt={id,serial:++purchaseSerial,spent:before-lobby.meta.shards};
        playChipCue('shopBuy');
        repaint();
      },
      descendAgain() { saveRun(); setAttempt(n=>n+1); },
      continueNorth() { session.bossWon=false; togglePause(); },
      pickForge(form,tune) {
        const controller=session.controller;
        if(!controller?.run.forgeChoice) return;
        controller.step({forgeForm:form,forgeTune:tune});
        if(!controller.run.forgeChoice) { playChipCue('modPick'); clear(); surface.focus({preventScroll:true}); }
        repaint();
      },
      pickForgePath(picks) {
        const controller=session.controller;
        if(!controller?.run.forgeChoice) return;
        controller.step({forgePicks:picks});
        if(!controller.run.forgeChoice) { playChipCue('modPick'); clear(); surface.focus({preventScroll:true}); }
        repaint();
      },
      leaveForge() {
        const controller=session.controller;
        if(!controller?.run.forgeChoice) return;
        controller.step({forgeLeave:true}); clear(); repaint(); surface.focus({preventScroll:true});
      },
      pickMod(index) {
        const controller=session.controller;
        if(!controller?.run.modChoice) return;
        controller.step({pick:index});
        if(!controller.run.modChoice) playChipCue('modPick');
        mouseDown=false; repaint();
      },
      openStudy() { if(art10)return; if(!active().paused) togglePause(); session.studySetup=true; repaint(); },
      closeStudy() { session.studySetup=false; repaint(); },
      submitSurvey(survey) { session.log={...session.log!,survey:{...survey}}; persistLog(session.log); repaint(); },
      returnToDescent() { saveRun(); setStudy(null); setAttempt(n=>n+1); },
    };
    const active=()=>session.controller?.run.game??lobby.game;
    const over=()=>session.studyEnded||active().status==='dead'||!!session.controller?.run.finished;
    let bounds=surface.getBoundingClientRect(), density=window.devicePixelRatio;
    function resize() {
      if(!host.current)return;
      const available=host.current.getBoundingClientRect();
      density=window.devicePixelRatio;
      const size=canvasViewport(available.width,available.height,density);
      if(size.scale>0) {
        if(surface.width!==size.pixelWidth) surface.width=size.pixelWidth;
        if(surface.height!==size.pixelHeight) surface.height=size.pixelHeight;
        bounds=surface.getBoundingClientRect();
      }
    }
    const observer=new ResizeObserver(resize);
    observer.observe(host.current!);
    window.addEventListener('resize',resize);
    resize();
    current.current=session;
    const evCount:Record<string,number>={}, pairEvents:Record<string,number>={};
    let finishedPair:PairedStudy|undefined, pendingPairEnd:NonNullable<PairedStudyTelemetry['reason']>|undefined;
    let finishedTriplet:TripletArm|undefined, savingTriplet=false;
    let checkpoint=pair, pendingRewardSave:PairedStudy|undefined;
    const screenshots:PairedScreenshot[]=[], attemptedScreenshots=new Set<PairedScreenshotMoment>();
    const pairedBehavior:Record<string,unknown>[]=[];
    const pairedShrinePicks=new Map<number,{slot:number;tick:number}>();
    let lastSampleTick=-1;
    let visualPreview:StripRun|undefined,visualSerial=0,visualTick=120,visualStep=0;
    const visualEvents:GameEvent[]=[];
    // DEV-only screenshot-script hook (scripts/screenshot.ts). state() is read-only; dev.* mutate the sim and are for capture scripts only.
    if(import.meta.env.DEV) (window as any).__btb={
      evCount,
      // Read-only inputs for the DEV browser rehearsal. No director or future roster.
      rehearsalView(){
        const r=session.controller?.run;
        if(!rehearsal||!r||session.studyEnded)return null;
        const {player,enemies,boss,walls,arena,projectiles,tick,depth}=r.game;
        const b=surface.getBoundingClientRect();
        return structuredClone({game:{player,enemies,boss,walls,arena,projectiles,tick,depth},
          chunks:r.chunks.map(({index,top,plan,gateOpen,landmark})=>({index,top,plan:{h:plan.h},gateOpen,landmark})),
          descentOpen:r.descentOpen,clears:r.pairedRewards?.ordinaryClears,reward:r.pairedRewards?.current,
          events:evCount,view:{x:b.left,y:b.top,w:b.width,h:b.height,top:stripCamera(player.y,true,surface.width/WIDTH,true).y}});
      },
      state() {
        const g=active(), p=g.player, r=session.controller?.run, index=r?chunkIndexAt(p.y,true,r.chunks):-1, ch=r?chunkAt(r,index):undefined;
        const cam=stripCamera(p.y,true,surface.width/WIDTH,true), b=surface.getBoundingClientRect();
        const toScreen=(x:number,y:number)=>({x:b.left+(x-cam.x)*b.width/WIDTH,y:b.top+(y-cam.y)*b.height/HEIGHT});
        return {lobby:!r,paused:g.paused,status:g.status,weapon:p.build?.weapon??null,x:p.x,y:p.y,hp:p.hp,tick:g.tick,
          room:index,tideEnabled:r?tideEnabled(r.options):null,landmark:ch?.landmark??null,gateOpen:ch?.gateOpen??null,used:ch?.used??null,rooms:g.profile.rooms,
          roomTop:ch?roomTop(ch):null,roomHeight:ch?roomHeight(ch):null,roomWalls:ch?.plan.walls.map(w=>({...w}))??[],
          theme:ch?.plan.theme??null,quirk:ch?.plan.quirk??null,traps:ch?.plan.traps?.map(t=>({...t}))??[],trapTicks:[...(ch?.trapTicks??[])],
          windows:r?.windowsClosed??0,chunks:r?.chunks.length??0,shrinePoints:SHRINE_POINTS.map(pt=>ch?roomPoint(ch,pt):pt),
          relics:[...(g.simpleKit?p.build?.simpleRelics:p.build?.relics)??[]],forgeRank:forgeRank(p.build),forgePath:p.build?.forgePath&&structuredClone(p.build.forgePath),forgeUltimate:forgeUltimate(p.build),forgeForm:p.build?.forgeForm??null,forgeTune:p.build?.forgeTune??null,
          forgeOpen:!!r?.forgeChoice,legacyModOpen:!!r?.modChoice,forgeStop:!!(g.relicKit&&ch&&isForgeStop(ch)),
          boss:g.boss?{id:g.boss.variant??g.boss.id,phase:g.boss.phase,hp:g.boss.hp,x:g.boss.x,y:g.boss.y,action:g.boss.action,timer:g.boss.timer,escapeRoute:g.boss.escapeRoute&&structuredClone(g.boss.escapeRoute),repulse:g.boss.repulse?{...g.boss.repulse}:null}:null,
          hookDisc:g.hookDisc?{x:g.hookDisc.x,y:g.hookDisc.y,phase:g.hookDisc.phase,id:g.hookDisc.id,screen:toScreen(g.hookDisc.x,g.hookDisc.y)}:null,
          discProjectiles:g.projectiles.filter(p=>p.owner==='player'&&p.source==='chakram').length,
          enemies:g.enemies.filter(e=>e.hp>0).map(e=>({x:e.x,y:e.y,hp:e.hp,kind:e.kind,screen:toScreen(e.x,e.y)})),events:{...evCount}};
      },
      dev:{
        /** A frozen render-only copy. Neither fixtures nor drawing write back into the run. */
        visualFixture(theme:StripTheme,kind?:Trap['kind'],state:'warn'|'active'='warn',quirk?:'dark'|'lowTide'|'echo',scenery:boolean|'abstract'=false) {
          const r=session.controller?.run,ch=r&&chunkAt(r,chunkIndexAt(r.game.player.y,true,r.chunks));
          if(!r||!ch) return false;
          const tick=120,top=roomTop(ch),traps:Trap[]=[]; let stored=0;
          const shape=scenery==='abstract';
          const walls=shape?abstractRoomWalls(theme,HEIGHT):scenery?[{x:176,y:114,w:112,h:35},{x:510,y:206,w:76,h:53},{x:254,y:326,w:70,h:32}]:[];
          const pockets=shape?[...abstractRoomDrafts[theme].clearance].sort((a,b)=>Math.abs(a[1]-224)-Math.abs(b[1]-224)):[];
          const [px,py]=shape?(theme==='boiler'?[400,224]:pockets[0]):[400,224];
          const actors=shape?[{kind:'harrier' as const,x:pockets[1][0],y:pockets[1][1]},{kind:'snapjaw' as const,x:pockets[2][0],y:pockets[2][1]}]:
            ([{kind:'harrier',x:540,y:160},{kind:'snapjaw',x:270,y:315}] as const);
          if(kind) {
            const trap:Trap=kind==='jet'?{kind,x:60,y:245,phase:0,side:'west'}:{kind,x:400,y:245,phase:0};
            if(kind==='clapper') trap.phase=0.2-tick*DT*STRIP_SETTINGS.traps.clapper.speed;
            else if(kind==='crumble') stored=tick-Math.round((state==='warn'?STRIP_SETTINGS.traps.crumble.crack/2:STRIP_SETTINGS.traps.crumble.crack+0.6)/DT)+1;
            else {
              const timing=STRIP_SETTINGS.traps[kind];
              trap.phase=-tick+Math.round((state==='warn'?timing.warn/2:timing.warn+timing.active/2)/DT);
            }
            traps.push(trap);
          }
          const enemies=actors.map((enemy,id)=>({
            ...enemy,y:enemy.y+top,id:900+id,affix:null,hp:40,maxHp:40,phase:quirk==='echo'?'idle' as const:'telegraph' as const,timer:0.25,
            angle:Math.atan2(py-enemy.y,px-enemy.x),aimX:px,aimY:py+top,lock:0.2,
            hit:false,vx:0,vy:0,hitFlash:0,stun:0,slow:0,marked:0,scratch:0,born:0,
          }));
          const game={...r.game,seed:r.game.seed+(++visualSerial),runId:r.game.runId+visualSerial,tick,time:2,roomTime:2,boss:null,enemies,message:'',
            walls:shape?walls.map(w=>({...w,y:w.y+top})):[],zones:[],effects:[],events:[],
            player:{...r.game.player,x:px,y:py+top,vx:0,vy:0,hitFlash:0,dodgeTime:0},
            projectiles:[{id:999,x:490,y:290+top,vx:-160,vy:0,life:1,bounces:0,bounced:false,damage:0,
              owner:'enemy' as const,source:'harrier' as const,motion:'shot' as const,pierce:0,hitIds:[]}],
          };
          visualPreview={...r,game,notice:undefined,tideY:quirk==='lowTide'?top+350:top+roomHeight(ch)*2,chunks:[{...ch,landmark:undefined,
            encounterTicks:0,gateOpen:false,plan:{...ch.plan,theme,quirk,traps,walls,...(shape?{h:HEIGHT}:{})},trapTicks:traps.map(()=>stored)}]};
          visualTick=tick; visualStep=0; visualEvents.length=0;
          if(quirk==='echo') visualEvents.push({type:'shot',x:400,y:224+top,tag:'reed'});
          return {kind:kind??null,requested:state,states:traps.map(t=>trapState(t,tick,t.kind==='crumble'?stored-1:undefined)),simulationTick:r.game.tick};
        },
        /** Exercise the real rendering paths using only the frozen fixture copy. */
        effectFixture(kind:string,detail='echo') {
          const result=(window as any).__btb.dev.visualFixture('cistern');
          if(!result||!visualPreview) return false;
          const g=visualPreview.game,p=g.player,top=roomTop(visualPreview.chunks[0]);
          const fixtureEnemies=g.enemies;
          g.enemies=[]; g.projectiles=[]; g.effects=[]; g.time=0.25;
          visualStep=kind==='weapon'?DT:kind==='item'?0.5:kind==='clear'?1.4:0.12;
          if(kind==='weapon') {
            p.build={...p.build!,weapon:detail as Weapon}; p.angle=-0.35; p.shotCooldown=0.1; p.shots++;
            visualEvents.push({type:'shot',x:p.x,y:p.y,tag:'player'});
            g.projectiles=[{id:998,x:520,y:180+top,vx:300,vy:-110,life:1,bounces:0,bounced:false,damage:0,
              owner:'player',source:detail as Weapon,motion:detail==='chakram'?'boomerang':detail==='mortar'?'lob':'shot',pierce:0,hitIds:[],
              ...(detail==='mortar'?{t:0.2,flight:0.5,tx:600,ty:150+top,radius:40}:{})}];
          } else if(kind==='item') visualEvents.push({type:'item',x:p.x,y:p.y,tag:detail});
          else if(kind==='impact') {
            visualEvents.push({type:'hit',x:300,y:200+top,tag:'warden',amount:14},{type:'hit',x:510,y:200+top,tag:'warden',amount:40},
              {type:'reflect',x:400,y:300+top});
            g.effects=[{kind:'wake',x:280,y:290+top,radius:40,life:0.25,maxLife:0.3},{kind:'wake',x:530,y:290+top,radius:74,life:0.25,maxLife:0.45}];
          } else if(kind==='hurtEnemy') {
            const e={...fixtureEnemies[0],phase:'idle' as const,hp:25,hitFlash:.12}; g.enemies=[e];
            visualEvents.push({type:'hit',x:e.x,y:e.y,tag:e.kind,amount:15});
          } else if(kind==='hurtPlayer') {
            p.hitFlash=.12; p.hp=Math.max(1,p.hp-15);
            visualEvents.push({type:'playerHit',x:p.x,y:p.y,tag:'harrier'});
          } else if(kind==='death') visualEvents.push({type:'death',x:400,y:200+top,tag:detail});
          else if(kind==='clear') visualEvents.push({type:'clear',x:p.x,y:p.y});
          else if(kind==='entry') {
            const e={...session.controller!.run.game.enemies[0]};
            Object.assign(e,{id:999,kind:'warden',x:270,y:230+top,hp:40,maxHp:40,phase:'idle',timer:1,vx:0,vy:0,hitFlash:0,affix:null,
              entry:{tick:detail==='land'?50:detail==='apex'?28:detail==='launch'?15:8,side:detail==='splash-right'?'right':'left'}});
            g.enemies=[e];
          } else if(kind==='bossRepulse') {
            const [name,stage]=detail.split(':');
            const variant=name==='sluiceRegent'||name==='floodSmith'?name:undefined;
            const boss=spawnBoss(name==='choir'?'choir':name==='matron'||name==='floodSmith'?'matron':'keeper',1,1,variant);
            Object.assign(boss,{x:400,y:178+top,phase:'recover' as const});
            boss.bodies=boss.bodies.map((b,i)=>({...b,x:285+i*115,y:178+top}));
            const phase=stage==='release'||stage==='recover'?stage:'brace';
            const duration=phase==='brace'?43:phase==='release'?10:44;
            boss.repulse={phase,x:400,y:178+top,angle:Math.PI/2,since:g.tick-Math.floor(duration*.64),until:g.tick+Math.ceil(duration*.36),...(boss.id==='choir'?{body:1}:{})};
            g.boss=boss; g.combatPacingKit=true;
          } else if(kind==='boss'||kind==='bossRecovery') {
            const boss=spawnBoss(detail==='riptide'||detail==='spit'?'matron':detail==='chord'||detail==='canon'?'choir':'keeper',1);
            Object.assign(boss,{x:400,y:180+top,action:detail as BossAction,phase:kind==='boss'?'active':'recover',timer:0.2,angle:Math.PI/2,aimX:400,aimY:330+top});
            boss.bodies=boss.bodies.map((b,i)=>({...b,x:260+i*140,y:180+top})); g.boss=boss;
          } else if(kind==='bossDeath') visualEvents.push({type:'death',x:400,y:220+top,tag:detail as BossId});
          return result;
        },
        endVisualFixture() { visualPreview=undefined; visualEvents.length=0; debt=0; },
        setRooms(n:number) { active().profile.rooms=n; },
        goto(i:number) {
          const r=session.controller?.run, ch=r&&Number.isInteger(i)?chunkAt(r,i):undefined;
          if(!r||!ch) return false;
          Object.assign(r.game.player,roomPoint(ch,{x:400,y:386+roomHeight(ch)-HEIGHT}),{vx:0,vy:0,invulnerable:1,dodgeTime:0});
          return true;
        },
        /** DEV isolated boss pressure, stepped by the normal combat loop. */
        bossPressureFixture(pillar?:'west'|'east') {
          const r=session.controller?.run, g=r?.game;
          const ch=r&&g&&chunkAt(r,chunkIndexAt(g.player.y,true,r.chunks));
          if(!ch?.entered||!g?.combatPacingKit||r?.modChoice) return false;
          if(pillar) {
            const boss=g.boss;if(ch.landmark!=="bell"||!g.keeperNavigation||boss?.id!=="keeper"||boss.variant)return false;
            const x=pillar==="west"?272:528, top=roomTop(ch);
            Object.assign(boss,{x,y:top+132,phase:"recover",timer:.8,cooldowns:{pulse:20,shield:20},lastActions:[]});
            Object.assign(g.player,{x,y:top+330,vx:0,vy:0,invulnerable:0});
            g.bossPolicy="script";return true;
          }
          const x=400,y=roomTop(ch)+260;
          g.enemies.length=0; g.projectiles.length=0; g.zones.length=0;
          ch.plan.waves.forEach((w,i)=>{ch.cursors[i]=w.spawns.length;ch.activated[i]=true;});
          const boss=spawnBoss('keeper',1,2.5);
          Object.assign(boss,{x,y,phase:'recover' as const,timer:.22});
          Object.assign(g.player,{x,y:y+71,invulnerable:0,vx:0,vy:0,dodgeTime:0});
          g.boss=boss;
          damageEnemy(g,boss,boss.maxHp*.12,null);
          return true;
        },
        /** Marks the current fight room's waves spawned and its enemies dead so the gate opens. */
        clearRoom() {
          const r=session.controller?.run; if(!r) return;
          const ch=chunkAt(r,chunkIndexAt(r.game.player.y,true,r.chunks)); if(!ch||ch.landmark) return;
          ch.plan.waves.forEach((w,i)=>{ ch.cursors[i]=w.spawns.length; ch.activated[i]=true; });
          for(const e of [...r.game.enemies,...r.parked]) e.hp=0;
        },
      },
    };
    const repaint=()=>refresh(n=>n+1);
    const clear=()=>{ keys.clear(); tapped.clear(); mouseDown=false; fireTap=false; sprintHeld=false; walk=undefined; };
    function creditRun(run:StripRun) {
      if(pair||art10) return;
      carried.current=lobby.meta=bankDescent(lobby.meta,run);
      saveMeta(lobby.meta);
    }
    function saveRun() {
      const controller=session.controller;
      if(pair||art10||saved||!controller) return;
      saved=true;
      const {run,options}=controller;
      creditRun(run);
      if(options.memory) try { localStorage.setItem(MEMORY_KEY,JSON.stringify(rememberRun(options.memory,run))); } catch { /* Storage is optional. */ }
      try { localStorage.setItem(WINDOW_KEY,JSON.stringify([...storedWindows(),...run.windows].slice(-STRIP_SETTINGS.stream.windowLogs))); logged.add(run); } catch { /* Storage is optional. */ }
    }
    function persistPair() {
      if(finishedTriplet&&devTriplet) {
        if(savingTriplet) return;
        savingTriplet=true;
        void devTriplet.onResult(finishedTriplet).catch(()=>{
          savingTriplet=false;session.pairedError='The DEV arm could not save. Keep this tab open and retry.';repaint();
        });
        return;
      }
      if(!finishedPair) return;
      const result=rehearsal?saveRehearsal(browserPairStorage,finishedPair,checkpoint??null):storePair(browserPairStorage,finishedPair);
      if(!result.ok) {session.pairedError=result.error;repaint();return;}
      session.pairedError=undefined;
      if(rehearsal){onRunSaved();return;}
      if(!pendingPairedStage(result.value)) try {downloadPair(result.value);} catch { /* Local copy remains available. */ }
      if(botCalibration){onRunSaved();return;}
      setStudy({playerId:result.value.participantCode,sessionIndex:pendingPairedStage(result.value)?.index??0,pair:result.value});
    }
    function persistRewardProgress() {
      if(!pendingRewardSave) return;
      const result=rehearsal?saveRehearsal(browserPairStorage,pendingRewardSave,checkpoint??null):storePair(browserPairStorage,pendingRewardSave);
      if(result.ok) {
        checkpoint=result.value;
        pendingRewardSave=undefined;
      }
      session.pairedError=result.ok?undefined:result.error;
      repaint();
    }
    if(pair) {
      if(rehearsal||botCalibration)session.backupPair=()=>downloadPair(finishedPair??pendingRewardSave??checkpoint??pair);
      session.retryPair=()=>pendingRewardSave?persistRewardProgress():persistPair();
      session.pickPairedReward=picks=>{
        const controller=session.controller, rewards=controller?.run.pairedRewards;
        if(!controller||!rewards?.current||rewards.current.name||controller.run.game.paused||session.studyEnded) return;
        controller.step({pairedRewardPicks:picks});
        const [choice]=pairedRewardChoices(rewards.entries.slice(-1));
        if(choice&&!devTriplet&&stage?.index===0&&checkpoint) {
          pendingRewardSave={...checkpoint,rewardProgress:[...(checkpoint.rewardProgress??[]),choice]};
          persistRewardProgress();
        } else repaint();
      };
      session.continuePairedReward=()=>{
        const controller=session.controller;
        if(!controller?.run.pairedRewards?.current?.name||pendingRewardSave||controller.run.game.paused||session.studyEnded)return;
        controller.step({pairedRewardContinue:true});
        clear();
        debt=0;
        surface.focus({preventScroll:true});
        repaint();
      };
      session.finishPair=reason=>{
        if(!stage||!session.controller||finishedPair||finishedTriplet||pendingPairEnd) return;
        pendingPairEnd=reason; session.studyEnded=true; clear();
      };
      if(!stage) session.studyEnded=true;
      else {
        session.controller=createStripController(stage.seed,takePlanner,undefined,{...options,weapon:pair.weapon},entry=>{
          session.log=recordRoom(session.log!,entry);
        });
        session.log=createSessionLog({sessionId:crypto.randomUUID(),playerId:pair.participantCode,director,
          weapon:pair.weapon,seed:stage.seed,contentVersion:pairContent,startedAt:Date.now()});
      }
    }
    function finishRenderedPair(reason:NonNullable<PairedStudyTelemetry['reason']>) {
        const controller=session.controller;
        if(!pair||!stage||!controller||finishedPair||finishedTriplet) return;
        const {run}=controller;
        const committed=[...controller.initial.map(commit=>({...commit,afterInput:-1})),...controller.commits].map(({index,afterInput,landmark,plan,offers})=>({
          index,committedAfterStep:afterInput+1,landmark:landmark??null,target:plan.target,predicted:plan.predictedLoss,budget:plan.budget,counters:plan.counters,
          ...(offers&&!matchedRewards?{offers,shrinePick:pairedShrinePicks.get(index)??null}:{}),
          waves:plan.waves.map(({trigger,side,spawns})=>({trigger,side,spawns:spawns.map(({kind,x,y,approach,affix})=>({kind,x,y,approach,affix}))})),
        }));
        try {
          const telemetry:PairedStudyTelemetry={reason,status:reason==='defeat'?'dead':'finished',
            rooms:session.log?.rooms,windows:run.windows,contentVersion:pairContent,
            openFirstKill:readFirstKillObservation(run.game,run.windowsClosed),
            openAttackEvidence:readAttackEvidence(run.game,run.windowsClosed),
            decisionTrace:readDecisionTrace(run.game),
            reinforcements:run.researchReinforcement?.records??[],behavior:pairedBehavior,committed,screenshots,
            ...(run.pairedRewards&&matchedRewards?{rewardLedger:pairedRewardLedger(run.pairedRewards,matchedRewards)}:{}),
            metrics:{ticks:run.game.tick,roomsClosed:run.windowsClosed,fightLogs:session.log?.rooms.length??0,
              ...(run.pairedRewards?{ordinaryClears:run.pairedRewards.ordinaryClears}:{}),
              kills:run.game.kills,remainingHp:run.game.player.hp,...pairEvents}};
          if(devTriplet) {
            finishedTriplet={index:devTriplet.index,algorithm:devTriplet.algorithm,seed:stage.seed,endedAt:Date.now(),
              telemetry,pacing:run.pacing,replay:controller.replayAvailable?recordStrip(controller):null};
            persistPair();
            return;
          }
          finishedPair=trial?finishTrial(checkpoint??pair,stage.index,telemetry,run.pacing,tollTrial):finishPairedStage(checkpoint??pair,stage.index,telemetry);
          persistPair();
        } catch {session.pairedError='The study record could not be assembled. Keep this tab open.';repaint();}
    }
    function leaveShop() {
      lobby.shopOpen=false; session.purchaseReceipt=undefined; clear(); repaint();
    }
    // Pause goes through recorded inputs, never a direct write, so playback sees it.
    function togglePause() {
      if(over()||lobby.shopOpen||session.bossWon) return;
      clear();
      if(session.controller) session.controller.step({pause:true});
      else stepDescent(lobby,{pause:true});
      repaint();
    }
    const autoPause=()=>{ clear(); debt=0; last=performance.now(); if((study||playPrefs.current.pauseOnBlur)&&!active().paused) togglePause(); };
    const visibility=()=>{ if(document.hidden) autoPause(); };
    function down(e:KeyboardEvent) {
      if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey) return;
      if(session.studySetup || session.studyEnded || (e.code!=='Escape'&&(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement))) return;
      if(session.controller?.run.forgeChoice) {
        if(e.code==='Escape'&&!e.repeat) {e.preventDefault(); session.leaveForge();}
        return;
      }
      if(e.code==='Escape' && document.fullscreenElement===host.current) return;
      if(e.code==='Escape'||e.code==='KeyP') {
        e.preventDefault();
        if(!e.repeat) {
          if(lobby.shopOpen && e.code==='Escape') leaveShop();
          else togglePause();
        }
        return;
      }
      if(session.controller?.run.modChoice) {
        const slot=/^(?:Digit|Numpad)([1-3])$/.exec(e.code);
        if(slot) { e.preventDefault(); if(performance.now()>=(session.modRevealAt??0)) session.pickMod(Number(slot[1])-1); }
        return;
      }
      if(session.controller?.run.pairedRewards?.current) return;
      if(!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','KeyE','KeyQ','Space','ShiftLeft','ShiftRight'].includes(e.code)) return;
      if(active().paused||over()||lobby.shopOpen) return;
      if(e.code==='Space' && e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      if(!keys.has(e.code) && !e.repeat) {
        tapped.add(e.code);
        if(modernControls&&playPrefs.current.toggleSprint&&e.code.startsWith('Shift')&&!keys.has('ShiftLeft')&&!keys.has('ShiftRight')) sprintHeld=!sprintHeld;
      }
      keys.add(e.code);
    }
    function up(e:KeyboardEvent) { keys.delete(e.code); }
    function aim(e:PointerEvent) { pointer={x:e.clientX,y:e.clientY}; }
    function press(e:PointerEvent) {
      if(e.button!==0||active().paused||over()||lobby.shopOpen||session.controller?.run.forgeChoice||session.controller?.run.pairedRewards?.current) return;
      aim(e); surface.focus({preventScroll:true});
      if(!session.controller) {
        walk=clickedDestination(worldPoint(pointer!),!!lobby.game.player.build);
        return;
      }
      mouseDown=true;
      if(modernControls) fireTap=true;
      surface.setPointerCapture(e.pointerId);
    }
    function release() { mouseDown=false; }
    function worldPoint(point:Point) {
      return screenToWorld(backingPoint(point.x,point.y,bounds),stripCamera(active().player.y,true,surface.width/WIDTH,true));
    }
    function movement() {
      const {moveX,moveY}=keyboardMovement(keys);
      if(moveX||moveY) walk=undefined;
      if(!walk) return {moveX,moveY};
      const {player}=active(), dx=walk.at.x-player.x, dy=walk.at.y-player.y;
      if(Math.hypot(dx,dy)>=4) return {moveX:dx,moveY:dy};
      walk=undefined;
      return {moveX:0,moveY:0};
    }
    function loop(now:number) {
      if(density!==window.devicePixelRatio) resize();
      const elapsed=Math.min(0.1,Math.max(0,(now-last)/1000)); debt+=elapsed; last=now;
      if(import.meta.env.DEV&&visualPreview) {
        let previewEvents=visualEvents.splice(0);
        debt=0;
        // Sample a fixed cosmetic age, then hold it for capture. The live run is never stepped.
        while(visualStep>1e-8) {
          const step=Math.min(DT,visualStep); draw(lobby,visualPreview,previewEvents,step,visualTick++);
          previewEvents=[]; visualStep-=step;
        }
        draw(lobby,visualPreview,previewEvents,0,visualTick);
        // Hold a readable effect age regardless of screenshot latency or monitor refresh rate.
        if(previewEvents.length) visualTick+=12;
        frame=requestAnimationFrame(loop); return;
      }
      const events:GameEvent[]=[];
      while(debt>=DT) {
        if(!active().paused && !lobby.shopOpen && !session.studyEnded) renderTick++;
        // Resolved against this step's camera, so a still mouse keeps its screen position.
        const world=pointer&&worldPoint(pointer), controller=session.controller;
        if(controller && !session.studyEnded) {
          const {run,run:{game}}=controller, recorded=controller.inputCount, rewardOpen=!!run.pairedRewards?.current;
          const sprint=modernControls && (playPrefs.current.toggleSprint?sprintHeld:keys.has('ShiftLeft')||keys.has('ShiftRight'));
          controller.step({...movement(),...(sprint ? {sprint:true} : {}),aimX:world?.x,aimY:world?.y,fire:mouseDown||fireTap,
            dodge:tapped.has('Space'),interact:tapped.has('KeyE')||keys.has('KeyE'),item:tapped.has('KeyQ')});
          if(!rewardOpen&&run.pairedRewards?.current) { clear(); repaint(); }
          if(controller.inputCount>recorded) {
            events.push(...game.events);
            if(pair) {
              for(const ev of game.events) pairEvents[ev.type]=(pairEvents[ev.type]??0)+1;
              if(game.inputLatch.interact) {
                const ch=chunkAt(run,chunkIndexAt(game.player.y,true,run.chunks));
                const slot=ch?.landmark==='shrine'?chosenOffering(ch):undefined;
                if(ch&&slot!==undefined&&!pairedShrinePicks.has(ch.index)) pairedShrinePicks.set(ch.index,{slot,tick:game.tick});
              }
              if(game.tick!==lastSampleTick&&game.tick%90===0) {
                lastSampleTick=game.tick;
                const room=chunkAt(run,chunkIndexAt(game.player.y,true,run.chunks));
                if(room&&!room.landmark&&!room.gateOpen) {
                  const live=game.live;
                  pairedBehavior.push({tick:game.tick,chunk:room.index,ticks:live.ticks,hp:game.player.hp,
                    shots:live.shots,firing:live.firing,dodges:live.dodges,rangeSamples:live.rangeSamples,
                    range:{...live.range},still:live.still,coverShots:live.coverShots,coverOpportunities:live.coverOpportunities,
                    damageTaken:live.damageTaken,enemyCount:game.enemies.filter(e=>e.homeChunk===room.index&&e.hp>0).length});
                }
              }
              if(game.status==='dead') session.finishPair?.('defeat');
              else if(run.finished||!run.pairedRewards&&(session.log?.rooms.length??0)>=STUDY_FIGHT_LIMIT) session.finishPair?.('limit');
              else if(game.tick>=STUDY_ACTIVE_TICK_LIMIT) session.finishPair?.('timeLimit');
            }
            if(!pair&&!over()&&game.boss&&game.boss.hp<=0&&game.events.some(event=>event.type==='clear')) {
              creditRun(run);
              togglePause();
              session.bossWon=true;
            }
          }
        } else if(!controller&&!pair) {
          let interact=tapped.has('KeyE');
          if(walk?.station) {
            const near=nearbyDescent(lobby), target=walk.station;
            if(near?.type===target.type && (near.type==='shop'||(target.type==='weapon'&&target.weapon===near.weapon))) {
              walk=undefined; interact=true;
            }
          }
          const moving=movement();
          const wasShop=lobby.shopOpen, wasWeapon=lobby.game.player.build?.weapon;
          stepDescent(lobby,{...moving,interact,
            aimX:moving.moveX||moving.moveY ? lobby.game.player.x+moving.moveX : undefined,
            aimY:moving.moveX||moving.moveY ? lobby.game.player.y+moving.moveY : undefined});
          if(!wasShop && lobby.shopOpen) clear();
          requestOpening();
          const atGate=Math.hypot(lobby.game.player.x-DESCENT_GATE.x,lobby.game.player.y-DESCENT_GATE.y)<=DESCENT_GATE_REACH;
          if(atGate && !lobby.gateOpen && !lobby.game.paused && !lobby.shopOpen && (!starter||prepared||now-pendingSince>5000)) {
            if(starter&&!prepared&&lobby.game.player.build) {starter.terminate();starter=undefined;}
            session.controller=startDescent(lobby,options,takePlanner,undefined,prepared);
            if(session.controller) {
              session.log=createSessionLog({sessionId:crypto.randomUUID(),playerId:study?.playerId ?? playerId(),director,
                weapon:session.controller.run.game.player.build!.weapon,seed,contentVersion:session.controller.run.options.hunterFirst?INTEGRATED_CONTENT:session.controller.run.options.reservePriority?PRIORITY_CONTENT:session.controller.run.options.reserveCoordination?COORDINATED_CONTENT:session.controller.run.options.keeperPace?PACE_CONTENT:session.controller.run.options.keeperEscape?ESCAPE_CONTENT:session.controller.run.options.keeperAreas?AREA_CONTENT:session.controller.run.options.keeperToll?TOLL_CONTENT:session.controller.run.options.pressurePacing?PACING_CONTENT:session.controller.run.options.executionPlan?EXECUTION_CONTENT:session.controller.run.options.rosterSafety?ROSTER_CONTENT:session.controller.run.options.nativeRoles?DESCENT_CONTENT:STRIP_CONTENT,startedAt:Date.now(),
                ...(options.peakRelief ? {peakRelief:true} : {})});
              persistLog(session.log);
              session.controller.onRoom=entry=>{
                session.log=recordRoom(session.log!,entry);
                persistLog(session.log);
                if(study && (entry.died || session.log.rooms.length>=8)) { session.studyEnded=true; clear(); saveRun(); repaint(); }
              };
            }
          }
          if(session.controller && !walk?.throughGate) walk=undefined;
          if(session.controller||lobby.shopOpen!==wasShop||lobby.game.player.build?.weapon!==wasWeapon) repaint();
        }
        fireTap=false; tapped.clear(); debt-=DT;
      }
      const controller=session.controller, run=controller?.run, game=active();
      if(!!run?.modChoice!==modOpen) {
        modOpen=!!run?.modChoice;
        if(modOpen) { mouseDown=false; keys.clear(); session.modRevealAt=!study ? now+(settings.motion&&!reduced ? SHRINE_REVEAL_MS : 320) : 0; }
        else session.modRevealAt=0;
        repaint();
      }
      if(import.meta.env.DEV) for(const ev of events) evCount[ev.type]=(evCount[ev.type]??0)+1;
      const present=run&&chunkAt(run,chunkIndexAt(game.player.y,true,run.chunks));
      if(!study&&run&&present) {
        const cue=adaptationTracker.observe(run,present,now);
        if(cue) { session.adaptation=cue; if(!game.paused&&!lobby.shopOpen) playAdaptationCue(); repaint(); }
        if(present.index===lastGateRoom&&lastGateOpen===false&&present.gateOpen===true&&!present.landmark) {
          session.openedGate={room:present.index,until:now+2900}; repaint();
        }
        lastGateRoom=present.index; lastGateOpen=present.gateOpen;
      }
      const cue=present&&session.adaptation?.room===present.index&&session.adaptation.until>now?session.adaptation:undefined;
      draw(lobby,run,events,game.paused||lobby.shopOpen?0:elapsed,renderTick,cue);
      const waveTell=run?.researchReinforcement?.records.at(-1);
      const waveWarningVisible=!!(waveTell&&waveTell.chunk===present?.index&&game.tick>=waveTell.announcedTick&&(game.tick<waveTell.admitAfterTick||!!waveTell.budgetSplit&&waveTell.firstSpawnTick===undefined));
      if(waveWarningVisible)drawPairedWaveTell(surface);
      if(pair?.captureScreenshots&&run&&present) {
        const record=waveTell;
        const firstClear=run.windows.find(w=>!w.landmark&&!w.died);
        const capture=(moment:PairedScreenshotMoment)=>{
          if(attemptedScreenshots.has(moment)) return false;
          attemptedScreenshots.add(moment);
          const frame=capturePairedScreenshot(surface,moment,game.tick,present.index);
          if(frame) screenshots.push(frame);
          return true;
        };
        // Copy only the just-rendered game canvas. One encode per frame and one capture per event type.
        if(pendingPairEnd) capture('run-end');
        else if(record?.chunk===present.index&&record.firstSpawnTick!==undefined
          &&game.tick-record.firstSpawnTick<=30&&capture('reinforcement-spawn')) { /* This frame is already captured. */ }
        else if(waveWarningVisible&&record?.firstSpawnTick===undefined
          &&capture('reinforcement-warning')) { /* This frame is already captured. */ }
        else if(firstClear?.index===present.index&&game.tick-firstClear.endTick<=30
          &&capture('first-clear')) { /* This frame is already captured. */ }
        else if(present.index===0&&game.tick>=40) capture('opening');
      }
      if(pendingPairEnd) {
        const reason=pendingPairEnd; pendingPairEnd=undefined;
        finishRenderedPair(reason);
      }
      if(study&&over()) session.studyEnded=true;
      if(!saved&&over()) { saveRun(); repaint(); }
      if(now-lastHud>80) {
        lastHud=now; repaint();
        if(import.meta.env.DEV) surface.dataset.state=JSON.stringify({status:game.status,paused:game.paused,finished:run?.finished??false,
          x:game.player.x,y:game.player.y,chunks:run?.chunks.length??0,windows:run?.windowsClosed??0,tick:game.tick,commits:controller?.commits.length??0,
          lobby:!run,gateOpen:run?.descentOpen??lobby.gateOpen,weapon:game.player.build?.weapon??null,shards:lobby.meta.shards});
      }
      frame=requestAnimationFrame(loop);
    }
    window.addEventListener('keydown',down); window.addEventListener('keyup',up);
    surface.addEventListener('pointermove',aim); surface.addEventListener('pointerdown',press);
    surface.addEventListener('lostpointercapture',release); window.addEventListener('pointerup',release);
    window.addEventListener('blur',autoPause); document.addEventListener('visibilitychange',visibility);
    draw(lobby,undefined,[],0);
    repaint();
    surface.focus({preventScroll:true});
    frame=requestAnimationFrame(loop);
    return ()=>{
      cancelAnimationFrame(frame); clear();
      window.removeEventListener('keydown',down); window.removeEventListener('keyup',up);
      surface.removeEventListener('pointermove',aim); surface.removeEventListener('pointerdown',press);
      surface.removeEventListener('lostpointercapture',release); window.removeEventListener('pointerup',release);
      window.removeEventListener('blur',autoPause); document.removeEventListener('visibilitychange',visibility);
      observer.disconnect(); window.removeEventListener('resize',resize);
      draw.dispose();
      starter?.terminate(); session.controller?.dispose(); current.current=null;
    };
  },[seed,tide,memory,attempt,study]);

  const session=current.current, controller=session?.controller, run=controller?.run;
  const paired=study?.pair, pairedStage=paired&&pendingPairedStage(paired);
  const presentation=!study||!!paired;
  const announce=run?.researchReinforcement?.records.at(-1);
  const showReinforcements=!!(announce&&run&&run.game.tick>=announce.announcedTick&&(run.game.tick<announce.admitAfterTick||!!announce.budgetSplit&&announce.firstSpawnTick===undefined));
  const lobby=session?.lobby, game=run?.game??lobby?.game, p=game?.player;
  const over=!!run && (run.finished || run.game.status==='dead'), bossWon=!!session?.bossWon;
  const result=over||bossWon||!!session?.studyEnded, shopping=!!lobby?.shopOpen;
  const here=run && p ? chunkAt(run,chunkIndexAt(p.y,true,run.chunks)) : undefined;
  const liveRelicStop=!!game?.relicKit&&here?.landmark==='shrine';
  const forgeStop=!!(liveRelicStop&&here&&isForgeStop(here));
  const offered=liveRelicStop&&here&&run&&!forgeStop ? shrineOptions(run,here) : [];
  const near=here?.landmark==='shrine' && !here.used ? SHRINE_POINTS.findIndex(point=>{ const at=roomPoint(here,point); return Math.hypot(at.x-p!.x,at.y-p!.y)<SHRINE_REACH; }) : -1;
  useGameScore(presentation?(run?'combat':'descent'):undefined,!!game?.paused&&!shopping&&!result);
  const build=p?.build;
  const weaponDefs=game?.renewedKit?RENEWED_WEAPONS:WEAPONS;
  const hookDisk=!!game?.hookDiskKit || (!run&&!study);
  const weaponHelp=build?.weapon==='chakram'&&hookDisk ? 'Throw one disc. It cuts on both legs. Move to line up the return and catch it to throw again.' : build&&weaponDefs[build.weapon].description;
  const nearOffer=near>=0&&!liveRelicStop&&!run?.pairedRewards?here!.offers![near]:null;
  const nearRelic=near>=0&&!forgeStop?offered[near]:undefined;
  const nearForge=forgeStop&&near===1;
  const fieldRelics=((game?.simpleKit?build?.simpleRelics:build?.relics)??[]).map(id=>({id,...shrineRelic(id)}));
  const rankedForge=!!game?.simpleKit&&!!build;
  const completeForge=rankedForge&&forgeRank(build)>=(run?.options.art14?3:FORGE_DEPTH);
  const vitality=liveRelicStop&&!forgeStop&&offered.length===0&&near===1;
  const rewardText=(o:NonNullable<typeof nearOffer>)=>o.type==='perk'?PERKS[o.perk].description:o.type==='item'?ITEMS[o.item].description:'Restore health.';
  const pairedReward=run?.pairedRewards?.current, rewardEntry=run?.pairedRewards?.entries.at(-1);
  const rewardLabel=pairedReward?.kind==='forge'?'Weapon Forge':'Shrine reward';
  if(nearOffer) lastOffer.current={name:rewardName(nearOffer),text:rewardText(nearOffer)};
  const usedNow=!!here?.used&&here.landmark==='shrine';
  if(usedNow&&!usedPrev.current) {
    const chosenId=here?.simpleTaken??here?.relicTaken;
    const chosen=chosenId&&shrineRelic(chosenId);
    const note=chosen?{name:chosen.name,text:chosen.description}:liveRelicStop?null:lastOffer.current;
    if(note) toastRef.current={...note,until:performance.now()+4500};
  }
  usedPrev.current=usedNow;
  const toast=toastRef.current;
  const now=performance.now(), visible=!game?.paused&&!result&&!shopping&&!run?.forgeChoice&&!session?.studySetup;
  const cue=here&&session?.adaptation?.room===here.index&&session.adaptation.started+250<=now&&session.adaptation.until>now?session.adaptation:undefined;
  const dominanceNotice=here?.dominanceBoost&&game&&game.tick-here.dominanceBoost.appliedTick<165;
  const gateNotice=here&&session?.openedGate?.room===here.index&&session.openedGate.until>now;
  const atLobby=!run&&lobby?nearbyDescent(lobby):undefined;
  const boss=game?.boss&&game.boss.hp>0&&here?.landmark==='bell'?game.boss:undefined;
  return <main ref={host} className={'crawler'+(presentation?' field-view':'')}><div className={'viewport strip-viewport'+(presentation?' field-viewport':'')}>
    <canvas ref={canvas} className="world" width={WIDTH} height={HEIGHT} tabIndex={0} aria-label={run
      ?`Northbound descent. WASD to move,${study&&!paired?'':' Shift to sprint,'} mouse to aim and fire, Space to dodge, E to interact, Escape to pause.`
      :'Descent room. WASD, arrows, or click to move. Walk up and press E or click to speak to the shopkeeper and equip weapons.'}/>
    {study&&!paired&&game&&!game.paused&&!result&&!shopping && <><button className="pause-button" onClick={session?.togglePause}><span aria-hidden="true">Ⅱ</span> Pause <kbd>Esc</kbd></button><button className="fullscreen-button" onClick={toggleFullscreen}>{fullscreen?'Exit fullscreen':'Fullscreen'}</button></>}
    {study&&!paired&&session&&!run&&!game?.paused&&!shopping && <button className="pause-button study-button" onClick={session.openStudy}>Study session</button>}
    {(!study||pairedStage)&&p&&visible&&<RunHud hp={p.hp} maxHp={p.maxHp} weapon={build?.weapon} form={build?.forgeForm} tune={build?.forgeTune} weaponName={build?weaponDefs[build.weapon].name:undefined} passage={here?here.index+1:undefined} inRun={!!run&&!run.descentOpen} motion={settings.motion&&!reduced}/>}
    {presentation&&game&&visible&&session&&<FieldTools fullscreen={fullscreen} toggleFullscreen={toggleFullscreen} onPause={session.togglePause}/>}
    {presentation&&visible&&boss&&<FieldBoss name={BOSS_NAMES[boss.variant??boss.id]} hp={boss.hp} maxHp={boss.maxHp}/>}
    {!study&&visible&&!boss&&(gateNotice?<FieldDispatch kind="arrival" title="North gate open"/>:dominanceNotice?<FieldDispatch kind="adaptation" title="The dungeon pushes back" detail="A stronger reinforcement wave is coming."/>:cue?<FieldDispatch kind="adaptation" title={cue.title} detail={cue.detail}/>:null)}
    {!study&&visible&&lobby&&!run&&(!atLobby&&!build?<FieldInteraction above name="Choose a weapon" detail="Click a rack or walk up with WASD and press E."/>:
      atLobby?.type==='weapon'?<FieldInteraction name={weaponDefs[atLobby.weapon].name} detail={build?.weapon===atLobby.weapon?'Equipped. Head north past the bell.':weaponDefs[atLobby.weapon].description} action={build?.weapon===atLobby.weapon?undefined:'Equip'}/>:
      atLobby?.type==='shop'?<FieldInteraction name="The Lantern Shop" detail={lobby.meta.shards+' shards'} action="Browse"/>:
      build?<FieldInteraction name="Head north" detail="Follow the passage past the bell."/>:null)}
    {nearRelic&&visible&&<FieldInteraction name={shrineRelic(nearRelic).name} detail={shrineRelic(nearRelic).description} action="Claim"/>}
    {nearForge&&visible&&<FieldInteraction name="Sewer Forge" detail={completeForge?'Ultimate weapon complete.':'Choose two fittings.'} action={completeForge?undefined:'Open'}/>}
    {vitality&&visible&&<FieldInteraction name="Vitality" detail="Restore 10 HP." action="Claim"/>}
    {pairedReward&&rewardEntry&&build&&!game?.paused&&!result&&!session?.pairedError&&(
      pairedReward.name ? <GameMenu key="paired-reward-review" label={rewardLabel}>
        <h2>{rewardLabel}</h2>
        <p role="status">{pairedReward.name}</p>
        {rewardEntry.status==='matched'&&<p>Choice matched from run 1.</p>}
        {rewardEntry.status==='resumed'&&<p>Saved choice restored.</p>}
        {rewardEntry.status==='unmatched'&&<p>Run 1 ended before making a choice at this stop.</p>}
        {rewardEntry.status==='incompatible'&&<p>The saved choice is incompatible with this stop.</p>}
        <button className="primary" onClick={session?.continuePairedReward}>Continue</button>
      </GameMenu> : pairedReward.kind==='forge' ? createPortal(<ForgePathDialog key={pairedReward.index}
        weaponName={weaponDefs[build.weapon].name} level={forgeRank(build)} locked={build.forgePath?.locked!==undefined}
        samePath={forgeRank(build)===3&&build.forgePath?.locked===undefined} pathSummary={forgePathSummary(build)}
        options={forgePathChoices(build.weapon,build)} onLeave={()=>session?.pickPairedReward?.([])}
        onPick={picks=>session?.pickPairedReward?.(picks)}/>,document.fullscreenElement??document.body)
        : <GameMenu key="paired-reward-choose" label={rewardLabel}>
          <h2>{rewardLabel}</h2>
          {pairedReward.shrine?.map((offer,i)=><button key={rewardEntry.offered[i]} onClick={()=>session?.pickPairedReward?.([rewardEntry.offered[i]])}>
            <strong>{rewardName(offer)}</strong> <span>{offer.type==='heart'?'Increase maximum health and heal.':rewardText(offer)}</span>
          </button>)}
          <button onClick={()=>session?.pickPairedReward?.([])}>Skip reward</button>
        </GameMenu>)}
    {run?.forgeChoice&&!game?.paused&&!result&&createPortal(rankedForge&&build ? <ForgePathDialog key={run.forgeChoice.index}
      weaponName={weaponDefs[build.weapon].name} level={forgeRank(build)} locked={build.forgePath?.locked!==undefined}
      short={run.options.art14} samePath={run.options.art14?forgeRank(build)===1:forgeRank(build)===3&&build.forgePath?.locked===undefined} pathSummary={forgePathSummary(build)} options={forgePathChoices(build.weapon,build,!!run.options.evolvedForge,run.options.art14)}
      onLeave={()=>session!.leaveForge()} onPick={picks=>session!.pickForgePath(picks)}/> : <ForgeWorkspace key={run.forgeChoice.index}
      weaponLabel={weaponDefs[run.forgeChoice.weapon].name} forms={forgeForms(run.forgeChoice.weapon)} tunings={forgeTunes(run.forgeChoice.weapon)}
      onLeave={()=>session!.leaveForge()} onInstall={(form,tune)=>session!.pickForge(form as ForgeFormId,tune as ForgeTuneId)}/>,document.fullscreenElement??document.body)}
    {paired&&nearOffer&&visible&&<FieldInteraction name={rewardName(nearOffer)} detail={rewardText(nearOffer)} action="Take"/>}
    {!paired&&nearOffer&&!game?.paused&&!result && <aside className="offer-card" role="status">
      <h3>{rewardName(nearOffer)}</h3>
      <p>{rewardText(nearOffer)}</p>
      <kbd>E</kbd> take
    </aside>}
    {toast&&toast.until>now&&visible&&!nearRelic&&!nearForge&&!vitality&&<FieldDispatch kind="loot" title={toast.name+' claimed'} detail={toast.text}/>}
    {run?.modChoice&&performance.now()>=(session?.modRevealAt??0)&&!game?.paused&&!result && createPortal(<div className="mod-pick" role="dialog" aria-modal="true" aria-label="Choose a weapon mod">
      <section className="mod-deck">
        <header className="mod-heading"><span>{weaponDefs![build!.weapon].name}</span><h2>Choose an upgrade</h2></header>
        <div className="mod-cards">{run.modChoice.choices.map((mod,i)=><button key={mod} className="mod-card" onClick={()=>session!.pickMod(i)} autoFocus={i===0}>
          <WeaponModPreview mod={mod} owned={build?.mods} renewed={game?.renewedKit}/>
          <span className="mod-card-copy"><kbd>{i+1}</kbd><h3>{modLabel(mod,hookDisk).name}</h3><p>{modLabel(mod,hookDisk).description}</p></span>
        </button>)}</div>
        <footer>Press 1, 2 or 3 · choose with Enter</footer>
      </section>
    </div>,document.fullscreenElement??document.body)}
    {study&&<p className="sr-only" role="status">{run
      ? `Health ${Math.ceil(p!.hp)} of ${p!.maxHp}. Passage ${chunkIndexAt(p!.y,true,run.chunks)+1}. ${here?.gateOpen===false?'Clear every wave to open the north gate.':here?.gateOpen===true?'North gate open.':''} ${nearRelic?`E to claim ${shrineRelic(nearRelic).name}`:nearForge?'E to open the weapon forge':nearOffer?`E to take ${rewardName(nearOffer)} and heal`:`A ${run.options.art14?'boss':'Bell Keeper'} every ${STRIP_SETTINGS.rooms.bossEvery} rooms.`}`
      : lobby&&`${lobby.meta.shards} shards. ${build?weaponDefs![build.weapon].name+' equipped.':'Unarmed.'} ${descentPrompt(lobby)}.`}</p>}
    {session&&shopping && <DescentShop session={session} motion={settings.motion&&!reduced} flash={settings.flash}/>}
    {devTriplet&&!session?.studyEnded&&<div className="paired-study-status paired-trial-status" role="status">
      <strong>{tripletLabels[devTriplet.algorithm]}</strong>
      <div>DEV run {devTriplet.index+1} of 3 · {run?.pairedRewards?.ordinaryClears??0}/8 ordinary rooms</div>
    </div>}
    {pairedStage&&!devTriplet&&!session?.studyEnded&&(!rehearsal&&!botCalibration&&(tollTrial===8||tollTrial===9||tollTrial===10)?<div className="paired-study-status paired-trial-status" role="status">
      <strong>Director: {pairedStage.director==='adaptive'?'Adaptive (Hill Climbing)':'Depth-only'}</strong>
      <div>Run {pairedStage.index+1} of 2</div>
      <div>Rooms cleared: {run?.options.pairedResearch===pairedStage.director?(run.pairedRewards?.ordinaryClears??0):0}/{pairedLimit(run?.options.matchedRewards??{ordinaryLimit:8})}</div>
      {showReinforcements&&<span className="sr-only">Reinforcements incoming.</span>}
    </div>:<p className="paired-study-status" role="status">
      {trial?'Dev · ':''}Run {pairedStage.index+1} of 2 · {run?.pairedRewards
        ? `${run.pairedRewards.ordinaryClears}/${pairedLimit(run.options.matchedRewards)} ordinary rooms`
        : `${Math.min(STUDY_FIGHT_LIMIT,session?.log?.rooms.length??0)}/${STUDY_FIGHT_LIMIT} fights`}
      {showReinforcements&&<span className="sr-only">. Reinforcements incoming.</span>}
    </p>)}
    {!formal&&session?.studySetup && (study&&!paired
      ? <StudySetup onStart={next=>{setStudy(next);setAttempt(n=>n+1);}} onCancel={session.closeStudy}/>
      : <PairedSetup onStart={pair=>{setStudy({playerId:pair.participantCode,sessionIndex:pendingPairedStage(pair)?.index??0,pair});}} onCancel={session.closeStudy}/>)}
    {paired&&session?.pairedError&&<GameMenu label="Study save needs attention">
      <h2>Study save needs attention</h2><p role="alert">{session.pairedError}</p>
      <button className="primary" onClick={session.retryPair}>Retry save</button>
      {session.backupPair&&<button onClick={session.backupPair}>Download backup</button>}
    </GameMenu>}
    {paired&&!pairedStage&&<GameMenu label="Paired study complete">
      <h2>Both runs complete</h2><p>The paired record is saved in this browser. If the automatic download did not appear, download it below.</p>
      <button className="primary" onClick={()=>downloadPair(paired)}>{trial?'Download development data':'Download paired study data'}</button>
      <PairedScreenshotLinks pair={paired}/>
      {formal?<button onClick={()=>location.reload()}>Return to study schedule</button>
        :<button onClick={()=>session?.returnToDescent()}>Return to descent</button>}
    </GameMenu>}
    {!paired&&session?.studyEnded && !session.log?.survey && <StudySurvey onSubmit={session.submitSurvey}/>}
    {!paired&&session?.studyEnded && session.log?.survey && <GameMenu label="Study session complete">
      <h2>Session complete</h2>
      <p>Your answers are saved. Export your log before leaving.</p>
      <button className="primary" onClick={()=>downloadLog(session.log!)}>Export log</button>
      {run&&<details><summary>Study data</summary><button onClick={()=>downloadWindows(run)}>Download window data</button></details>}
      <button onClick={session.returnToDescent}>Return to descent</button>
    </GameMenu>}
    {session&&game&&!shopping&&!session.studySetup&&!session.studyEnded&&(game.paused||result) && <GameMenu label={bossWon?(art14?'Boss defeated':'Bell Keeper defeated'):over?'Run ended':'Paused'}>
      {art10&&result&&<img src={art10Url(bossWon||!over?'interface/clear.png':'interface/defeat.png')} alt="" style={{width:'100%',imageRendering:'pixelated'}}/>}
      <h2>{bossWon?(art14?'Boss defeated':'Bell Keeper defeated'):run?.finished?'The bell is silent':over?'The bell falls silent':'Paused'}</h2>
      <p>{result?`Passage ${run!.furthestChunk+1} · ${game.kills} defeated · ${stripEarnings(run!)} shards earned this run`:run?'Catch your breath.':'Lantern Landing'}</p>
      <button className="primary" onClick={bossWon?session.continueNorth:over?session.descendAgain:session.togglePause}>{bossWon?'Continue north':over?'Descend again':'Resume'}</button>
      {bossWon && <button onClick={session.descendAgain}>Descend again</button>}
      {study&&!paired&&session.log && <button onClick={()=>downloadLog(session.log!)}>Export study log</button>}
      {pairedStage&&!result&&<button onClick={()=>{if(window.confirm('End this paired study attempt early? The record will mark it as an early end.')) session.finishPair?.('explicitEnd');}}>End this attempt early</button>}
      {art10&&!botCalibration&&!devTriplet&&<a href="/">Exit Art {art14?14:art13?13:art12?12:art11?11:10} preview</a>}
      {!art10&&!formal&&!run&&import.meta.env.MODE!=='portable' && <button onClick={session.openStudy}>Study session</button>}
      {!study&&!devTriplet&&<button onClick={()=>{
        if(!run||over||window.confirm('Return to the main menu? This will end your current run.')) onRunSaved();
      }}>Return to main menu</button>}
      {!result && study && !paired && <div className="settings" aria-label="Game settings">
        <button onClick={()=>{ settings.flash=!settings.flash; refresh(n=>n+1); }} aria-pressed={settings.flash}>Flashing {settings.flash?'on':'off'}</button>
        <button disabled={reduced} onClick={()=>{ settings.motion=!settings.motion; refresh(n=>n+1); }} aria-pressed={settings.motion}>Motion {settings.motion?'on':'off'}</button>
        <button onClick={()=>{ setRimStyle(getRimStyle()==='contrast'?'material':'contrast'); refresh(n=>n+1); }}
          aria-pressed={getRimStyle()==='contrast'}>High-contrast player edge</button>
      </div>}
      {!result && study && !paired && <GameAudioControls/>}
      {!result && presentation && <details><summary className="play-settings-summary">Settings</summary><PlayPreferences value={prefs} reduced={reduced} onChange={onPrefs}/></details>}
      {reduced&&!result&&study && <p className="menu-note">Reduced motion follows your device setting.</p>}
      {!result && <details className="field-kit"><summary>Field kit & controls</summary>
        <p>{build?weaponDefs![build.weapon].name:'Unarmed'} · {weaponHelp??''}</p>
        {(Object.entries(build?.perks??{}) as [Perk,number][]).map(([perk,stacks])=><p key={perk}>{PERKS[perk].name}{stacks>1?` ×${stacks}`:''} · {PERKS[perk].description}</p>)}
        {build?.item && <p>{ITEMS[build.item].name} · {p!.itemCooldown>0?`${p!.itemCooldown.toFixed(1)}s`:'Q ready'}</p>}
        {fieldRelics.length>0&&<ShrineOfferList offers={fieldRelics}/>}
        {(rankedForge||run?.pairedRewards)&&build&&forgeRank(build)>0&&<p>{forgeUltimate(build)??'Forge '+forgeRank(build)+ (run?.options.art14?'/3':'/4 • '+forgePathSummary(build))}</p>}
        {build?.forgeForm&&<p>Forge form: {FORGE_FORMS[build.forgeForm].name}</p>}
        {build?.forgeTune&&<p>Tuning: {FORGE_TUNES[build.forgeTune].name}</p>}
        {here?.landmark==='shrine'&&!here.used&&!liveRelicStop&&!run?.pairedRewards && here.offers?.map((offer,i)=><p key={i}>{rewardName(offer)} · {offer.type==='perk'?PERKS[offer.perk].description:offer.type==='item'?ITEMS[offer.item].description:'Restore health'}</p>)}
        <p>{run&&(!study||paired) && <><kbd>Shift</kbd> sprint. </>}{run?'WASD or arrows move · Mouse aim & fire · Space dodge · E interact · Q item · Esc pause':'WASD or click to move · E or click to interact · Esc pause'}</p>
      </details>}
      {result && <details className="run-report"><summary>Run record</summary>
        {controller!.replayAvailable ? <button onClick={()=>download(controller!)}>Download replay</button> : <p>Replay recording limit reached.</p>}
        {session.log&&<button onClick={()=>downloadLog(session.log!,run??undefined)}>Export session data</button>}
      </details>}
    </GameMenu>}
  </div></main>;
}

function WeaponModPreview({mod,owned,renewed}:{mod:WeaponMod;owned?:readonly WeaponMod[];renewed?:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const surface=canvas.current, ctx=surface?.getContext('2d');
    if(!surface || !ctx) return;
    const weapon=MODS[mod].weapon, parts=[...(owned??[]),mod];
    let active=true;
    const paint=()=>{
      if(!active) return;
      ctx.clearRect(0,0,surface.width,surface.height);
      if(!renewed) {
        glyph(ctx,weapon,60,33,1.8);
        return;
      }
      ctx.save();
      ctx.translate(47,35);
      if(weapon!=='echo') ctx.rotate(-.24); // the sling is baked art: keep its pixels square
      drawRenewedWeapon(ctx,weapon,0,0,weapon==='echo'?2:2.1,parts);
      ctx.restore();
    };
    paint();
    if(renewed) void preloadRenewedWeapon(weapon,parts).then(paint);
    return ()=>{ active=false; };
  },[mod,owned,renewed]);
  return <span className="mod-preview" aria-hidden="true"><canvas ref={canvas} width={120} height={66}/></span>;
}
