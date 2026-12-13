import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import {paintRelicIcon} from "./vfx/relicArt.ts";
import type {RelicIconKind,RelicIconStyle,RelicPalette} from "./vfx/relicArt.ts";
import "./relicStops.css";
import "./gamePopups.css";

export interface RelicChoice {
  id: string;
  name: string;
  description: string;
  palette?: RelicPalette;
  category?: string;
}

type ForgeStep = "form" | "tuning";

export function ForgeWorkspace({
  weaponLabel,
  forms,
  tunings,
  onInstall,
  onLeave,
}: {
  weaponLabel: string;
  forms: readonly RelicChoice[];
  tunings: readonly RelicChoice[];
  onInstall: (form: string, tuning: string) => void;
  onLeave?:()=>void;
}) {
  const [step, setStep] = useState<ForgeStep>("form");
  const [formId, setFormId] = useState<string | null>(null);
  const [tuningId, setTuningId] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const hintId = useId();

  const form = forms.find((item) => item.id === formId);
  const tuning = tunings.find((item) => item.id === tuningId);
  const activeStep: ForgeStep = form ? step : "form";

  useEffect(() => {
    if (!form && step !== "form") setStep("form");
  }, [form, step]);

  useLayoutEffect(() => {
    const previous = document.activeElement;
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const column = dialog.querySelector<HTMLElement>(`[data-step="${activeStep}"]`);
    const target =
      column?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]') ??
      column?.querySelector<HTMLButtonElement>("button:not(:disabled)");
    (target ?? dialog).focus();
  }, [activeStep]);

  const select = (kind: ForgeStep, id: string) => {
    if (kind !== activeStep) return;
    if (kind === "form") setFormId(id);
    else setTuningId(id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (event.key === "Tab") {
      event.preventDefault();
      event.stopPropagation();
      const buttons = Array.from(dialog.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
      if (buttons.length === 0) {
        dialog.focus();
        return;
      }
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        current === -1
          ? event.shiftKey ? buttons.length - 1 : 0
          : (current + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
      buttons[next].focus();
      return;
    }

    if (event.altKey || event.ctrlKey || event.metaKey) return;

    if (event.repeat && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      return;
    }

    if (event.key === "Escape" && (activeStep === "tuning" || onLeave)) {
      event.preventDefault();
      event.stopPropagation();
      if(activeStep==="tuning") setStep("form");
      else onLeave?.();
      return;
    }

    if (/^[1-9]$/.test(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      const index = Number(event.key) - 1;
      const choice = (activeStep === "form" ? forms : tunings)[index];
      if (!choice) return;
      select(activeStep, choice.id);
      dialog
        .querySelectorAll<HTMLButtonElement>(`[data-step="${activeStep}"] button`)
        [index]?.focus();
    }
  };

  const renderColumn = (
    kind: ForgeStep,
    title: string,
    choices: readonly RelicChoice[],
    selectedId: string | undefined,
  ) => (
    <section
      className={`relic-column${activeStep === kind ? " relic-column-active" : ""}`}
      data-step={kind}
      aria-label={title}
      aria-current={activeStep === kind ? "step" : undefined}
    >
      <h3 className="relic-column-title">{title}</h3>
      {activeStep!==kind&&<p className="relic-column-lock">{kind==="tuning"?"Unlock after Form":"Locked while tuning"}</p>}
      {choices.length === 0 && <p className="relic-empty">No choices available.</p>}
      {choices.map((item, index) => (
        <button
          key={item.id}
          type="button"
          className="relic-choice"
          disabled={activeStep !== kind}
          aria-pressed={selectedId === item.id}
          aria-keyshortcuts={activeStep === kind && index < 9 ? String(index + 1) : undefined}
          onClick={() => select(kind, item.id)}
        >
          {index < 9 && <kbd className="relic-key" aria-hidden="true">{index + 1}</kbd>}
          <span className="relic-badge" aria-hidden="true">
            <RelicBadge choice={item} kind={kind} />
          </span>
          <span className="relic-copy">
            <strong className="relic-name">{item.name}{selectedId===item.id&&<small className="relic-selected">Selected</small>}</strong>
            {item.category && <small className="relic-category">{item.category}</small>}
            <span className="relic-description">{item.description}</span>
          </span>
        </button>
      ))}
    </section>
  );

  return (
    <div
      className="relic-overlay btb-popup-veil game-popup-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) event.preventDefault();
      }}
    >
      <div
        ref={dialogRef}
        className="relic-dialog btb-popup"
        data-popup="forge"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={hintId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="relic-header">
          <span className="relic-kicker">Fitting bench / forge stop</span>
          <h2 id={titleId} className="relic-title btb-popup-title">Sewer Forge</h2>
          <div className="relic-loadout"><RelicBadge choice={tuning??form??{id:"forge",name:"Forge",description:""}} kind={tuning?"tuning":form?"form":"forge"}/>
            <div><strong>{weaponLabel}</strong><small>{[form?.name,tuning?.name].filter(Boolean).join(" / ")||"No fittings selected"}</small></div>
          </div>
          <p id={hintId} className="relic-hint" aria-live="polite">
            {activeStep === "form"
              ? "Choose a form with 1–9 or a button, then continue."
              : "Choose a tuning with 1–9 or a button, then confirm. Escape returns to form."}
          </p>
        </header>
        <div className="relic-columns">
          {renderColumn("form", "01 Form", forms, form?.id)}
          {renderColumn("tuning", "02 Tuning", tunings, tuning?.id)}
        </div>
        <footer className="relic-actions">
          {onLeave&&<button type="button" className="relic-action relic-leave" onClick={onLeave}>Leave forge</button>}
          {activeStep === "form" ? (
            <button
              key="continue"
              type="button"
              className="relic-action relic-continue"
              disabled={!form}
              onClick={() => {
                if (form) setStep("tuning");
              }}
            >
              Continue to Tuning
            </button>
          ) : (
            <>
              <button
                key="back"
                type="button"
                className="relic-action relic-back"
                onClick={() => setStep("form")}
              >
                Back
              </button>
              <button
                key="confirm"
                type="button"
                className="relic-action relic-confirm"
                disabled={!form || !tuning}
                onClick={(event) => {
                  // Ignore the second click of a double-click carried over from Continue.
                  if (event.detail > 1) return;
                  if (form && tuning) onInstall(form.id, tuning.id);
                }}
              >
                Install Form + Tuning
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

/** Claude Sonnet's 24px badge grammar is shared with the world pedestal, not a UI-only approximation. */
export function RelicBadge({choice,kind="shrine",physical,finish}:{choice:RelicChoice;kind?:RelicIconKind;physical?:boolean;finish?:RelicIconStyle["finish"]}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const {id,palette,category}=choice;
  useLayoutEffect(()=>{
    const c=canvas.current?.getContext("2d");
    if(!c) return;
    c.clearRect(0,0,24,24);
    paintRelicIcon(c,id,12,12,1,{palette,category,kind,physical,finish});
  },[id,palette,category,kind,physical,finish]);
  return <canvas className="relic-badge-canvas" width={24} height={24} ref={canvas} aria-hidden="true"/>;
}

export function ShrineOfferList({offers,selectedIndex=-1}:{offers:readonly RelicChoice[];selectedIndex?:number}) {
  if(!offers.length)return null;
  return <ul className="relic-shrine-list" aria-label="Tide Shrine powers">
    {offers.map((choice,index)=><li key={choice.id} className="relic-shrine-offer" aria-current={index===selectedIndex?true:undefined}>
      <RelicBadge choice={choice}/>
      <span><strong>{choice.name}</strong><small>{choice.description}</small></span>
    </li>)}
  </ul>;
}


// Claude Sonnet's two-slot toggle never replaces a selected card in secret.
export function toggleForgeCard(selected:readonly string[],id:string):readonly string[] {
  if(selected.includes(id)) return selected.filter(item=>item!==id);
  return selected.length<2?[...selected,id]:selected;
}

// Claude Sonnet authored the modal and key handling; the copy follows the four live Forge visits.
export function ForgePathDialog({ short=false, weaponName, level, locked, options, pathSummary, samePath, onPick, onLeave }: {
  short?:boolean; weaponName: string; level: number; locked: boolean;
  options: readonly { id: string; name: string; description: string; icon?: string; ultimate?: boolean; bonus?:string; path?:string }[];
  pathSummary?:string; samePath?:boolean;
  onPick: (ids:readonly [string,string]) => void; onLeave: () => void;
}) {
  const root=useRef<HTMLDivElement>(null),done=useRef(false),titleId=useId(),hintId=useId();
  const [picked,setPicked]=useState<readonly string[]>([]);
  const [confirming,setConfirming]=useState(false);
  const total=short?3:4,filled=Math.max(0,Math.min(total,level)),slot=Math.min(total,filled+1),complete=filled===total;
  const [reviewPath,setReviewPath]=useState<string>();
  const paths=samePath?[...new Set(options.map(o=>o.path).filter((p):p is string=>!!p))]:[];
  const activePath=reviewPath??paths[0];
  const choices=complete?[]:activePath?options.filter(o=>o.path===activePath):options;
  const track=short?["Invest","Form","Ascendant"]:["Start","Invest","Lock","Ultimate"];
  const hints=short?["Choose two perks.","Choose a form and two perks.","Free weapon tune plus two ultimate perks."]:[
    "Fit two upgrades. You can mix both paths.",
    "Fit two more upgrades. You can still mix both paths.",
    "Choose two. The path with more investments locks.",
    samePath?"Paths tied. Choose a path, then fit two upgrades.":"Fit two upgrades to finish your locked path.",
  ];
  const pathOf=(id:string)=>choices.find(o=>o.id===id)?.path;
  const allows=(id:string)=>picked.includes(id) || picked.length<2 && (!samePath || !picked.length || pathOf(picked[0])===pathOf(id));
  const badge=(o:typeof options[number])=>!o.id.startsWith("stock-")?o.icon??o.id:
    Number(o.id.at(-1))%2===0?"forgeForce":o.id.startsWith("stock-1-")?"forgeTune":"forgeCadence";
  useLayoutEffect(()=>{
    const previous=document.activeElement;
    (root.current?.querySelector("button")??root.current)?.focus({preventScroll:true});
    return ()=>{if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});};
  },[]);
  const pick=(id:string)=>{
    if(done.current||!allows(id))return;
    setPicked(before=>samePath&&before.length&&!before.includes(id)&&pathOf(before[0])!==pathOf(id)?before:toggleForgeCard(before,id));
  };
  const confirm=()=>{
    if(done.current||picked.length!==2||samePath&&pathOf(picked[0])!==pathOf(picked[1]))return;
    done.current=true;setConfirming(true);onPick([picked[0],picked[1]]);
  };
  const leave=()=>{
    if(done.current)return;
    done.current=true; onLeave();
  };
  const keyDown=(e:KeyboardEvent<HTMLDivElement>)=>{
    e.stopPropagation();
    if(e.key==="Tab"){
      e.preventDefault();
      const buttons=Array.from(root.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[]);
      const at=buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next=at<0 ? (e.shiftKey?buttons.length-1:0) : (at+(e.shiftKey?-1:1)+buttons.length)%buttons.length;
      buttons[next]?.focus();
    }else if(e.repeat)e.preventDefault();
    else if(e.key==="Escape"){e.preventDefault();leave();}
    else if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&/^[1-9]$/.test(e.key)){
      const choice=choices[Number(e.key)-1];
      if(choice&&allows(choice.id)){e.preventDefault();root.current?.querySelectorAll<HTMLButtonElement>(".relic-path-option")[Number(e.key)-1]?.focus();pick(choice.id);}
    }
  };
  return (
    <div className="relic-overlay btb-popup-veil game-popup-layer" onMouseDown={e=>{if(e.target===e.currentTarget)e.preventDefault();}}>
      <div ref={root} className="relic-dialog relic-path-dialog btb-popup" data-popup="forge" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={hintId} tabIndex={-1} onKeyDown={keyDown}>
        <header className="relic-path-head">
          <div><span className="relic-path-kicker btb-popup-kicker">Sewer Forge</span><h2 id={titleId} className="btb-popup-title">Forge {weaponName}</h2></div>
          <span className="relic-path-visit">{complete?total+" / "+total+" forged":"Visit "+slot+" / "+total}</span>
        </header>
        <ol style={short?{gridTemplateColumns:"repeat(3,1fr)"}:undefined} className="relic-path-track" aria-label="Forge progress">
          {track.map((name,i)=>{
            const n=i+1,active=!complete&&n===slot;
            return <li className="relic-path-node" key={name} data-state={n<=filled?"done":active?"active":"next"} aria-current={active?"step":undefined}>
              <b aria-hidden="true">{n<=filled?"✓":String(n).padStart(2,"0")}</b><span>{name}{n<=filled&&<span className="sr-only"> complete</span>}</span>
            </li>;
          })}
        </ol>
        <p id={hintId} className="relic-path-hint">{complete?"All upgrades are forged.":hints[slot-1]}</p>
        {short&&choices[0]?.bonus&&<p className="relic-path-status">{choices[0].bonus}</p>}
        {!short&&(pathSummary||locked)&&<p className="relic-path-status">{pathSummary??"Form locked."}</p>}
        {paths.length>1&&<div className="forge-path-switch" aria-label="Choose your ultimate path" role="group">{paths.map(path=><button type="button" key={path} aria-pressed={activePath===path} onClick={()=>{if(path!==activePath){setReviewPath(path);setPicked([]);}}}>{path}</button>)}</div>}
        <div className="relic-path-options" data-final={slot===total&&choices.length===3||undefined}>
          {choices.map((o,i)=><button key={o.id} type="button" className="relic-path-option" data-ultimate={o.ultimate||slot===total||undefined} data-branch={o.path&&o.path===choices[0]?.path?"first":"second"}
            disabled={confirming||!allows(o.id)} aria-pressed={picked.includes(o.id)} aria-keyshortcuts={i<9?String(i+1):undefined} onClick={()=>pick(o.id)}>
              <RelicBadge choice={{id:badge(o),name:o.name,description:o.description}} kind={o.id.endsWith("-tune")?"tuning":"form"} physical finish={o.id.endsWith("-speed")?"cadence":o.id.endsWith("-force")?"force":o.id.endsWith("-tune")?"tune":badge(o)==="forgeCadence"?"cadence":badge(o)==="forgeTune"?"tune":"force"}/>
              <span className="relic-path-copy">
                {o.path&&<span className="relic-path-option-path">{o.path}</span>}
                <strong>{o.name}</strong><span className="relic-path-description">{o.description}</span>
                {picked.includes(o.id)&&<span className="relic-path-install">Selected</span>}
              </span>
              {i<9&&<kbd className="relic-path-key" aria-hidden="true">{i+1}</kbd>}
            </button>)}
        </div>
        <footer className="relic-path-actions">
          <button type="button" className="relic-action" aria-keyshortcuts="Escape" onClick={leave}>Leave forge <kbd aria-hidden="true">Esc</kbd></button>
          {!complete&&<>
            <span className="relic-path-count" role="status">{picked.length} / 2 selected</span>
            <button type="button" className="relic-action relic-confirm" disabled={picked.length!==2||confirming} onClick={confirm}>
              {confirming?"Installing…":picked.length===0?"Choose 2":picked.length===1?"Choose 1 more":slot===total?"Forge ultimate":"Confirm picks"}
            </button>
          </>}
        </footer>
      </div>
    </div>
  );
}

