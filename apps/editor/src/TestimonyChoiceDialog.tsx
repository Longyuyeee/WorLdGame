import { useState } from "react";
import { type CanonicalProject, gameplayButtons, TESTIMONY_INSTRUCTION_LIMIT, type TestimonyAction, type TestimonyChoiceBindings, type TestimonyChoiceDisplay } from "@world-studio/project-domain";
import { ReadingEffectNumberField } from "./ReadingTextFields";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/testimony-choice.css";

const actions = Object.entries(gameplayButtons.testimony).map(([id, option]) => [id as TestimonyAction, option.label] as const);

export function TestimonyChoiceDialog({ project, prompt, options, initial, initialDisplay, numericVariables, scene, onApply, onClose }: {
  readonly project: CanonicalProject;
  readonly prompt: string;
  readonly options: readonly { id: string; label: string }[];
  readonly initial: TestimonyChoiceBindings;
  readonly initialDisplay: TestimonyChoiceDisplay | undefined;
  readonly numericVariables: readonly { id: string; name: string }[];
  readonly scene: string | undefined;
  readonly onApply: (bindings: TestimonyChoiceBindings, display: TestimonyChoiceDisplay | undefined) => void;
  readonly onClose: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [showDisplay, setShowDisplay] = useState(!!initialDisplay);
  const [speaker, setSpeaker] = useState(initialDisplay?.speaker ?? "");
  const [line, setLine] = useState(initialDisplay?.line ?? 1);
  const [total, setTotal] = useState(initialDisplay?.total ?? 1);
  const [reviewGroup,setReviewGroup]=useState(initialDisplay?.reviewGroup ?? "");
  const [reviewAtEnd,setReviewAtEnd]=useState(!!initialDisplay?.reviewAtEnd);
  const [reviewByLine,setReviewByLine]=useState(!!initialDisplay?.reviewByLine);
  const [suggested,setSuggested] = useState<TestimonyAction | "none" | "">(initialDisplay?.suggestedAction ?? "");
  const [commandBar, setCommandBar] = useState(initialDisplay?.commandBar ?? false);
  const [showNavigation, setShowNavigation] = useState(initialDisplay?.showNavigation ?? false);
  const [revised, setRevised] = useState(initialDisplay?.revised ?? false);
  const [note, setNote] = useState(initialDisplay?.note);
  const [noteEnabled, setNoteEnabled] = useState(!!initialDisplay?.note);
  const [copyFrom, setCopyFrom] = useState("");
  const [instruction, setInstruction] = useState(initialDisplay?.instruction ?? "");
  const [reading, setReading] = useState(initialDisplay?.reading);
  const [variableId, setVariableId] = useState(initialDisplay?.meter?.variableId ?? "");
  const [maximum, setMaximum] = useState(initialDisplay?.meter?.maximum ?? 3);
  const [label, setLabel] = useState(initialDisplay?.meter?.label ?? "剩余机会");
  const [error, setError] = useState("");
  const display: TestimonyChoiceDisplay | undefined = showDisplay ? {
    speaker: speaker.trim(), line, total,
    ...(reading ? { reading } : {}),
    ...(noteEnabled && note ? {note} : {}),
    ...(reviewGroup.trim() ? {reviewGroup:reviewGroup.trim()} : {}),
    ...(reviewGroup.trim() && line===total && reviewAtEnd && draft.testimonyNext ? {reviewAtEnd:true,...(reviewByLine ? {reviewByLine:true} : {})} : {}),
    ...(showNavigation ? { showNavigation: true } : {}),
    ...(commandBar ? { commandBar: true } : {}),
    ...(commandBar && suggested && (suggested==="none" || draft[suggested]) ? {suggestedAction:suggested} : {}),
    ...(revised ? { revised: true } : {}),
    ...(variableId ? { meter: { variableId, maximum, label: label.trim() } } : {}),
    ...(instruction.trim() ? { instruction: instruction.trim() } : {}),
  } : undefined;
  const changed = actions.some(([id]) => initial[id] !== draft[id]) || JSON.stringify(initialDisplay) !== JSON.stringify(display);
  return <WorkspaceDialog title="盘问操作" location={scene ?? "当前分支"} className="testimony-choice-dialog" onClose={onClose}
    initialFocusLabel="追问绑定" footer={<footer>
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!changed} onClick={() => {
        try { onApply(draft, display); onClose(); }
        catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
      }}>应用盘问设置</button>
    </footer>}>
    <p className="testimony-choice-statement">{prompt}</p>
    <p>为各项操作选择现有分支选项。按钮沿用原选项的条件、跳转和道具命令。</p>
    <fieldset>
      <legend>操作绑定</legend>
      {actions.map(([id, label]) => <label key={id}>
        <span>{label}</span>
        <select aria-label={label + "绑定"} value={draft[id] ?? ""} onChange={event => {
          const option = event.currentTarget.value;
          setDraft(previous => {
            const next = { ...previous };
            if (option) next[id] = option;
            else delete next[id];
            return next;
          });
          setError("");
        }}>
          <option value="">无绑定</option>
          {options.map(option => {
            const owner = actions.find(([action]) => action !== id && draft[action] === option.id);
            return <option key={option.id} value={option.id} disabled={!!owner}>
              {option.label}{owner ? ` · 已绑定${owner[1]}` : ""}
            </option>;
          })}
        </select>
      </label>)}
    </fieldset>
    <fieldset>
      <legend>证词和核对进度</legend>
      <label className="testimony-display-check">显示证人和句序<input type="checkbox" checked={showDisplay}
        onChange={event => setShowDisplay(event.currentTarget.checked)} /></label>
      {showDisplay && <>
        <label>证人名称<input aria-label="证人名称" value={speaker} maxLength={48} onChange={event => setSpeaker(event.currentTarget.value)} /></label>
        <ReadingEffectNumberField label="当前句序" value={line} min={1} max={Number.MAX_SAFE_INTEGER} onChange={setLine} />
        <ReadingEffectNumberField label="本轮证词总数" value={total} min={1} max={Number.MAX_SAFE_INTEGER} onChange={setTotal} />
        <label className="testimony-display-check">标为修订证词<input type="checkbox" checked={revised} onChange={event => setRevised(event.currentTarget.checked)} /></label>
        <label>证词组名<input maxLength={24} value={reviewGroup} placeholder="同一轮用同一名称，例如签字顺序"
          onChange={e=>setReviewGroup(e.target.value)}/></label>
        {reviewGroup.trim() && <>
          <small>只记录本轮已听的句子。修订同一句时沿用组名和句序，另一轮请换组名。</small>
          {line===total && <label className="testimony-display-check">末句翻页时先回顾<input type="checkbox"
            disabled={!draft.testimonyNext} checked={!!draft.testimonyNext && reviewAtEnd} onChange={e=>setReviewAtEnd(e.target.checked)}/></label>}
          {line===total && draft.testimonyNext && reviewAtEnd && <>
            <label className="testimony-display-check">回顾时按句操作<input type="checkbox"
              checked={reviewByLine} onChange={e=>setReviewByLine(e.target.checked)}/></label>
            {reviewByLine && <small>追问和出示会标明第 {line} 句。{line>1 && (draft.testimonyPrevious
              ? "回到第 "+(line-1)+" 句会执行「上一句」，请检查它的去向。"
              : "绑定「上一句」后，玩家可在回顾中点回上一条已听证词。")}</small>}
          </>}
          {line===total && <small>{draft.testimonyNext ? "「重新听取」沿用下一句的剧情去向，请将末句的下一句绑定到重听分支。" : "先绑定下一句操作才能开启回顾。"}</small>}
        </>}
        <label className="testimony-display-check">证人席显示句序和翻页文字<input type="checkbox" checked={showNavigation}
          onChange={event => setShowNavigation(event.currentTarget.checked)} /></label>
        {showNavigation && <small>箭头沿用翻页按钮的文字。末句可把「下一句」绑定的选项改名为「回顾证词」或「重新听取」。</small>}
        <label className="testimony-display-check">启用追问笔记<input type="checkbox" checked={noteEnabled}
          onChange={event => {
            setNoteEnabled(event.currentTarget.checked);
            setNote(previous => previous ?? {label:revised ? "对照原话" : "追问笔记",text:""});
            setError("");
          }}/></label>
        {noteEnabled && note && <fieldset>
          <legend>回看本句</legend>
          <label>显示条件<select value={note.unlock ?? ""} onChange={e=>{
            const {unlock,...rest}=note;
            setNote(e.target.value ? {...rest,unlock:e.target.value} : rest);
          }}>
            <option value="">进入本句时显示</option>
            {project.variables.variables.filter(v=>v.type==="boolean").map(v=>
              <option key={String(v.id)} value={String(v.id)}>{String(v.name || v.id)} 为真</option>)}
          </select></label>
          <small>可在追问结束时打开剧情开关，玩家回到本句才会看到笔记。</small>
          <label>按钮文字<input value={note.label} maxLength={12} onChange={e=>setNote({...note,label:e.target.value})}/></label>
          <label>原话摘录<input value={note.original ?? ""} maxLength={120} placeholder="可留空，或从其他场景摘录" onChange={e=>{
            const {original,...rest}=note;
            setNote(e.target.value ? {...rest,original:e.target.value} : rest);
          }}/></label>
          <label>追问笔记<input value={note.text} maxLength={120} placeholder="写下追问时得到的信息" onChange={e=>setNote({...note,text:e.target.value})}/></label>
          <details className="testimony-note-source">
            <summary>从剧情摘录原话或回答</summary>
            <label>选择场景<select value={copyFrom} onChange={e=>setCopyFrom(e.target.value)}>
              <option value="">选择场景</option>
              {project.scenes.map(row=><option key={String(row.id)} value={String(row.id)}>{String(row.title ?? row.id)}</option>)}
            </select></label>
            {copyFrom && project.scripts[copyFrom]?.statements.map(row=>{
              const source = row.kind==="choice" ? row.prompt : row.kind==="dialogue" ? row.text : undefined;
              if (typeof source!=="string" || !source.trim()) return null;
              const excerpt = source.replace(/[\r\n]+/gu," ").trim();
              return <div key={String(row.id)}>
                <span>{excerpt}</span>
                {excerpt.length>120 ? <small>超过 120 字，请手动节选。</small> : <>
                  <button type="button" onClick={()=>setNote({...note,original:excerpt})}>填入原话</button>
                  <button type="button" onClick={()=>setNote({...note,text:excerpt})}>填入笔记</button>
                </>}
              </div>;
            })}
            <small>摘录保存的是当前文字，之后修改剧情不会改写笔记。</small>
          </details>
        </fieldset>}
        <label className="testimony-display-check">证人席强调追问和出示<input type="checkbox" checked={commandBar}
          onChange={event => setCommandBar(event.target.checked)} /></label>
        {commandBar && <>
          <label>本句重点操作<select value={suggested && suggested!=="none" && !draft[suggested] ? "" : suggested}
            onChange={e=>setSuggested(e.currentTarget.value as typeof suggested)}>
            <option value="">默认 · 强调出示</option><option value="none">不强调</option>
            {actions.map(([id,label])=>draft[id] && <option key={id} value={id}>{label}</option>)}
          </select></label>
          <small>仅改变默认证人席的视觉提示，不会替玩家作答。可给前后两句分别指定翻句、追问或出示。自定义按钮分区优先。</small>
        </>}
        <label>本句操作提示<input aria-label="本句操作提示" value={instruction} maxLength={TESTIMONY_INSTRUCTION_LIMIT}
          placeholder="可留空" onChange={event => setInstruction(event.currentTarget.value)} /></label>
        <fieldset>
          <legend>证词阅读</legend>
          <label>文字出现方式<select value={reading ? reading.speed === "project" ? "project" : "custom" : "instant"}
            onChange={event => {
              const mode = event.currentTarget.value;
              setReading(mode === "instant" ? undefined : { ...(reading ?? { advanceOnText: true, instantReread: true }),
                speed: mode === "project" ? "project" : 24 });
            }}>
            <option value="instant">整句出现</option><option value="project">跟随作品文字速度</option><option value="custom">自定逐字速度</option>
          </select></label>
          {reading && <>
            {typeof reading.speed === "number" && <ReadingEffectNumberField label="每秒显示字数" value={reading.speed} min={1} max={120}
              onChange={speed => setReading({ ...reading, speed })}/>}
            <label className="testimony-display-check">自定标点停顿<input type="checkbox" checked={reading.pause !== undefined}
              onChange={event => { const {pause, ...rest} = reading; setReading(event.currentTarget.checked ? {...rest, pause:200} : rest); }}/></label>
            {reading.pause !== undefined && <ReadingEffectNumberField label="标点停顿（毫秒）" value={reading.pause} min={0} max={2000}
              onChange={pause => setReading({...reading, pause})}/>}
            <label className="testimony-display-check">读完后点正文翻到下一句<input type="checkbox" checked={!!reading.advanceOnText}
              onChange={event => { const {advanceOnText, ...rest} = reading; setReading(event.currentTarget.checked ? {...rest, advanceOnText:true} : rest); }}/></label>
            {reading.advanceOnText && <label className="testimony-display-check">逐字显示时，下一句按钮和快捷键直接翻句<input type="checkbox" checked={!!reading.directTurn}
              onChange={event => { const {directTurn, ...rest} = reading; setReading(event.currentTarget.checked ? {...rest, directTurn:true} : rest); }}/></label>}
            <label className="testimony-display-check">打开证物册时显示本句全文<input type="checkbox" checked={!!reading.completeOnRecord}
              onChange={event => { const {completeOnRecord, ...rest} = reading; setReading(event.currentTarget.checked ? {...rest, completeOnRecord:true} : rest); }}/></label>
            <label className="testimony-display-check">回看已读证词时直接显示全文<input type="checkbox" checked={!!reading.instantReread}
              onChange={event => { const {instantReread, ...rest} = reading; setReading(event.currentTarget.checked ? {...rest, instantReread:true} : rest); }}/></label>
          </>}
        </fieldset>
        <label>剩余量变量<select aria-label="剩余量变量" value={variableId} onChange={event => setVariableId(event.currentTarget.value)}>
          <option value="">不显示剩余量</option>
          {numericVariables.map(variable => <option key={variable.id} value={variable.id}>{variable.name}</option>)}
        </select></label>
        {variableId && <>
          <label>剩余量名称<input aria-label="剩余量名称" value={label} maxLength={48} onChange={event => setLabel(event.currentTarget.value)} /></label>
          <ReadingEffectNumberField label="剩余量上限" value={maximum} min={1} max={Number.MAX_SAFE_INTEGER} onChange={setMaximum} />
          <small>盘问显示此变量。何时扣减和跳转，在道具命令和剧情中设置。</small>
        </>}
      </>}
    </fieldset>
    <small>按钮位置、外观和快捷键可在「游戏外观 → 页面工作台 → 盘问操作布局」调整。</small>
    {error && <p role="alert">{error}</p>}
  </WorkspaceDialog>;
}
