import { useRef, type ReactNode } from "react";
import { defaultGameplayRegions, gameplayButtonRegion, testimonyShortcutOptions, type TestimonyNote, type TestimonyAction, type TestimonyChoiceDisplay, type TestimonyShortcut } from "@world-studio/project-domain";
import { GameplayActionButton, detachedGameplayButton } from "./GameplayActionButton";
import { GameplayRegionWindow, useGameplayLayout } from "./GameplayRegionGrid";
import "./witness-stand.css";
import type { PlayerMediaAssetSourceV1 } from "./player-presentation-adapter";

export interface TestimonyChoiceControl {
  readonly index: number;
  readonly option: {
    readonly optionId: string;
    readonly label: string;
    readonly disabled?: boolean | undefined;
    readonly disabledReason?: string | undefined;
  };
}

export function TestimonyMeter({ display, values }: {
  readonly display: TestimonyChoiceDisplay;
  readonly values: Readonly<Record<string, unknown>>;
}) {
  const meter = display.meter;
  const value = meter && values[meter.variableId];
  const remaining = typeof value === "number" && Number.isFinite(value) && meter
    ? Math.min(meter.maximum, Math.max(0, value)) : undefined;
  return meter && remaining !== undefined ? <span className="player-testimony-meter">
    <span>{meter.label} {remaining} / {meter.maximum}</span>
    <meter min={0} max={meter.maximum} value={remaining} aria-label={meter.label}/>
  </span> : null;
}

export function TestimonyStatus({ display, values, separateMeter }: {
  readonly display: TestimonyChoiceDisplay;
  readonly values: Readonly<Record<string, unknown>>;
  readonly separateMeter?: boolean;
}) {
  return <span className="player-testimony-status" data-testimony-revised={display.revised || undefined}>
    <span className="player-testimony-identity">
      <strong>{display.speaker}</strong>
      <span data-visible-position={display.showNavigation}>第 {display.line} / {display.total} 句</span>
      {display.revised && <span className="player-testimony-revision">已修订</span>}
    </span>
    {!separateMeter && <TestimonyMeter display={display} values={values}/>}
  </span>;
}

export function TestimonyNotebook({ note, display, text }: {
  note: TestimonyNote;
  display: TestimonyChoiceDisplay;
  text: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return <>
    <button ref={trigger} type="button" data-note-trigger="" aria-haspopup="dialog" aria-keyshortcuts="N"
      onClick={event=>{
        event.stopPropagation();
        if (!dialog.current?.open) dialog.current?.showModal();
      }}><kbd>N</kbd> {note.label}</button>
    <dialog ref={dialog} aria-label={note.label} className="testimony-notebook"
      onClose={()=>trigger.current?.focus({preventScroll:true})}
      onClick={event=>event.stopPropagation()} onKeyDown={event=>{
        event.stopPropagation();
        // Keep the only action focused even in the editor's embedded player.
        if (event.key==="Tab") {
          event.preventDefault();
          event.currentTarget.querySelector("button")?.focus({preventScroll:true});
        }
        if (event.key==="Escape" || event.key.toLowerCase()==="n") {
          event.preventDefault();
          if (!event.repeat) dialog.current?.close();
        }
        if (event.repeat && ["Enter"," "].includes(event.key)) event.preventDefault();
      }}>
      <header><strong>{note.label}</strong><span>{display.speaker}　{display.line} / {display.total}</span></header>
      <dl>
        {note.original && <><dt>原话</dt><dd>{note.original}</dd></>}
        <dt>追问所得</dt><dd>{note.text}</dd>
        <dt>当前证词</dt><dd>{text}</dd>
      </dl>
      <button type="button" onClick={()=>dialog.current?.close()}>返回证词　<kbd>Esc</kbd></button>
    </dialog>
  </>;
}

export function TestimonyControls({ note, actions, shortcuts, layout, media, dock, witness, showNavigation, barHint, suggestedAction, menu, bind, focus, onPick }: {
  readonly actions: ReadonlyMap<TestimonyAction, TestimonyChoiceControl>;
  readonly shortcuts: Readonly<Record<TestimonyAction, TestimonyShortcut>>;
  readonly layout: ReturnType<typeof useGameplayLayout>;
  readonly media: readonly PlayerMediaAssetSourceV1[];
  readonly dock?: boolean;
  readonly witness?: boolean;
  readonly showNavigation?: boolean | undefined;
  readonly barHint?: string | undefined;
  readonly suggestedAction?: TestimonyAction | "none" | undefined;
  readonly menu?: ReactNode;
  readonly note?: ReactNode;
  readonly bind: (index: number, element: HTMLButtonElement | null) => void;
  readonly focus: (index: number) => void;
  readonly onPick: (optionId: string, source: "keyboard" | "touch" | "pointer", trigger: HTMLButtonElement) => void;
}) {
  const regions = layout.regions ?? defaultGameplayRegions("testimony", layout.device);
  const edgeArrows = witness && !layout.regions;
  const buttons: Record<string, ReactNode> = {};
  for (const [action, { index, option }] of actions) {
    const key = shortcuts[action];
    const arrow = edgeArrows && (action === "testimonyPrevious" || action === "testimonyNext");
    const suggested = edgeArrows && barHint !== undefined && !option.disabled && action===suggestedAction;
    const arrowLabel = arrow ? layout.look(action)?.label || option.label : undefined;
    buttons[gameplayButtonRegion(action)] = <GameplayActionButton key={action}
      action={action} look={layout.look(action)} media={media} disabled={option.disabled}
      iconOnly={arrow} aria-label={arrowLabel} data-edge-caption={showNavigation ? arrowLabel : undefined}
      keyHint={!arrow && (dock || witness) && key ? testimonyShortcutOptions[key] : undefined}
      aria-keyshortcuts={key ? key.length === 1 ? key.toUpperCase() : key : undefined}
      data-suggested-action={suggested || undefined}
      aria-description={option.disabled ? option.disabledReason : suggested ? "本句建议操作" : undefined}
      title={option.disabledReason ?? arrowLabel}
      ref={element => bind(index, element)} onFocus={() => focus(index)}
      onClick={event => {
        const source = event.detail === 0 ? "keyboard" :
          ("pointerType" in event.nativeEvent && event.nativeEvent.pointerType === "touch") ? "touch" : "pointer";
        onPick(option.optionId, source, event.currentTarget);
      }}>{arrow ? <span className="testimony-edge-symbol" aria-hidden="true">{action === "testimonyPrevious" ? "«" : "»"}</span> : option.label}</GameplayActionButton>;
  }
  const navigation = ["testimonyPrevious", "testimonyNext"] as const;
  if ((dock || witness) && !edgeArrows && navigation.some(action => actions.has(action))) {
    for (const action of navigation) {
      const region = gameplayButtonRegion(action);
      if (buttons[region]) continue;
      const label = action === "testimonyPrevious" ? "上一句" : "下一句";
      const key = shortcuts[action];
      buttons[region] = <GameplayActionButton key={action} action={action} look={layout.look(action)} media={media}
        disabled aria-label={edgeArrows ? layout.look(action)?.label || label : undefined}
        aria-description={`当前没有${label}`} keyHint={!edgeArrows && key ? testimonyShortcutOptions[key] : undefined}>
        {edgeArrows ? <span className="testimony-edge-symbol" aria-hidden="true">{action === "testimonyPrevious" ? "«" : "»"}</span> : label}</GameplayActionButton>;
    }
  }
  function group(label: string, ids: readonly TestimonyAction[]) {
    const inline = ids.flatMap(id => {
      const button = buttons[gameplayButtonRegion(id)];
      return !button || detachedGameplayButton(regions, id) ? [] : [button];
    });
    return inline.length > 0 && <div className="player-testimony-command-row" role="group" aria-label={label}>{inline}</div>;
  }
  const groups: Record<string, ReactNode> = {
    commands: <>{note}{group("追问和出示", ["testimonyPress", "testimonyPresent"])}</>,
    navigation: group("证词翻阅", navigation),
    return: group("资料和证词列表", ["testimonyReview", "testimonyList"]),
  };
  return <div className="player-testimony-controls" role="group" aria-label="盘问操作" data-edge-arrows={edgeArrows || undefined}>
    {edgeArrows ? <>{groups.navigation}<div className="player-witness-commands" data-guidance={suggestedAction} data-emphasis={barHint!==undefined || undefined}>
        {barHint && <span className="witness-command-hint">{barHint}</span>}
        {menu}{groups.commands}{groups.return}
      </div></> :
      <GameplayRegionWindow regions={regions} layout={layout.window} renderRegion={id => groups[id] ?? buttons[id]}/>}
  </div>;
}
