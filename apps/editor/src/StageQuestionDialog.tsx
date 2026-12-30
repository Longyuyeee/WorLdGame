import { useMemo, useState } from "react";
import { activityText, questionReferenceProblem, readSharedInventory, webLayoutVariableValues, type StageQuestionReference } from "@world-studio/project-domain";
import type { CanonicalProject, StageQuestionLayout } from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function StageQuestionDialog({ project, scope, initial, prompt, options, onApply, onClose }: {
  project: CanonicalProject;
  scope: {sceneId:string;choiceId:string};
  initial: StageQuestionLayout | undefined;
  prompt: string;
  options: readonly { id: string; label: string }[];
  onApply: (layout: StageQuestionLayout | undefined) => void;
  onClose: () => void;
}) {
  const [mode,setMode]=useState<"default"|"stage"|"call">(initial?.call ? "call" : initial ? "stage" : "default");
  const active=mode!=="default";
  const [answer,setAnswer]=useState(initial?.call?.answer ?? options[0]?.id ?? "");
  const [accent,setAccent]=useState(initial?.call?.accent ?? "#af514c");
  const [portrait,setPortrait]=useState(initial?.call?.portrait ?? "");
  const [photoZoom,setPhotoZoom]=useState(initial?.call?.photoZoom ?? 1);
  const [compact,setCompact]=useState(!!initial?.call?.compact);
  const [openOnRing,setOpenOnRing]=useState(!!initial?.call?.openOnRing);
  const [brief,setBrief]=useState(initial?.call?.brief ?? "");
  const [declineOnRead,setDeclineOnRead]=useState(!!initial?.call?.declineOnRead);
  const [delayMs,setDelayMs]=useState(initial?.call?.delayMs ?? 0);
  const decline=options.find(o=>o.id!==answer)?.id ?? "";
  const [speaker, setSpeaker] = useState(initial?.speaker ?? "");
  const {items,commands} = useMemo(()=>readSharedInventory(project),[project]);
  const values = useMemo(()=>webLayoutVariableValues(project.variables.variables),[project]);
  const [linkRecords,setLinkRecords]=useState(!!initial?.linkRecords);
  const [references,setReferences] = useState<StageQuestionReference[]>(initial?.references ?? []);
  const [previewOption,setPreviewOption] = useState("");
  const updateReference = (index:number,next:StageQuestionReference) =>
    setReferences(references.map((row,i)=>i===index ? next : row));
  const referenceProblem = mode==="stage" && questionReferenceProblem(references,items,options.map(o=>o.id));
  const [align, setAlign] = useState(initial?.align);
  const [frame, setFrame] = useState(initial?.frame);
  const [command, setCommand] = useState(initial?.command ?? "");
  const canRead=commands?.some(action=>action.mode==="browse" && action.origins.some(origin=>
    origin.sceneId===scope.sceneId && origin.stepId===scope.choiceId && origin.optionId===command));
  const [shortcut, setShortcut] = useState(initial?.shortcut);
  const draft: StageQuestionLayout | undefined = mode==="call" ? {speaker,call:{answer,decline,accent,...(compact ? {
    compact:true as const,...(openOnRing ? {openOnRing:true as const} : {}),...(brief.trim() ? {brief:brief.trim()} : {})
  } : {}),...(declineOnRead ? {declineOnRead:true as const} : {}),...(portrait?{portrait}:{}),...(portrait && photoZoom!==1?{photoZoom}:{}),...(delayMs?{delayMs}:{})}} : active ? {speaker, ...(references.length && {references}), ...(align && {align}), ...(frame && {frame}),
    ...(command && {command}), ...(canRead && command && references.length && linkRecords && {linkRecords:true as const}), ...(command && shortcut && {shortcut})} : undefined;
  const unchanged=mode==="call" ? (!answer || !decline || options.length!==2 ||
    (!!initial?.call && initial.speaker===speaker && initial.call.answer===answer && initial.call.decline===decline &&
      initial.call.accent===accent && (initial.call.portrait ?? "")===portrait && (initial.call.photoZoom ?? 1)===photoZoom &&
      (initial.call.delayMs ?? 0)===delayMs && !!initial.call.compact===compact &&
      (!compact || (!!initial.call.openOnRing===openOnRing && (initial.call.brief ?? "")===brief.trim())) &&
      !!initial.call.declineOnRead===declineOnRead)) : !initial?.call && active===(initial!==undefined) &&
    (!active || JSON.stringify(references)===JSON.stringify(initial?.references ?? []) && speaker===initial?.speaker && frame===initial?.frame && align===initial?.align &&
      draft?.linkRecords===initial?.linkRecords && command===(initial?.command ?? "") && draft?.shortcut===initial?.shortcut);
  const characters = project.characters.characters;
  const name = characters.find(row => row.id === speaker)?.displayName;
  return <WorkspaceDialog title="分支画面" onClose={onClose} footer={<footer>
    <button type="button" onClick={onClose}>取消</button>
    <button type="button" className="studio-primary" disabled={unchanged || !!referenceProblem}
      onClick={() => { onApply(draft); onClose(); }}>应用分支画面</button>
  </footer>}>
    <div className="stage-question-settings">
      <label>呈现方式<select aria-label="分支呈现方式" value={mode} onChange={e=>setMode(e.target.value as typeof mode)}>
        <option value="default">使用作品的选择界面</option><option value="stage">角色在舞台上提问</option><option value="call" disabled={options.length!==2}>手机来电（两个分支）</option>
      </select></label>
      {active && <><label>{mode==="call"?"来电人":"提问人"}<select aria-label={mode==="call"?"来电人":"提问人"} value={speaker} onChange={e => setSpeaker(e.currentTarget.value)}>
        <option value="">{mode === "call" ? "未知号码" : "旁白"}</option>{characters.map(row => <option key={String(row.id)} value={String(row.id)}>{String(row.displayName ?? row.id)}</option>)}
      </select></label>
      {mode==="call" ? <div className="stage-question-settings-grid">
        <label>接听后进入<select aria-label="接听后进入" value={answer} onChange={e=>setAnswer(e.target.value)}>
          {options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
        <p>挂断{declineOnRead ? "或点击旁白" : ""}将进入「{options.find(o=>o.id===decline)?.label}」。</p>
        <label>联系人照片<select aria-label="联系人照片" value={portrait} onChange={e=>setPortrait(e.target.value)}>
          <option value="">使用姓名首字</option>{project.assets.assets.filter(a=>["character","cg","ui","background"].includes(String(a.kind ?? a.type))).map(a=>
            <option key={String(a.assetId)} value={String(a.assetId)}>{String(a.displayName ?? a.assetId)}</option>)}</select></label>
        {portrait && <label>照片取景 ×{photoZoom.toFixed(1)}<input type="range" aria-label="照片取景" min={1} max={3} step=".1" value={photoZoom}
          onChange={e=>setPhotoZoom(e.target.valueAsNumber)}/></label>}
        <label>来电前等待（秒）<input type="number" min={0} max={10} step=".1" value={delayMs/1000}
          onChange={e=>setDelayMs(Math.round(Math.min(10,Math.max(0,Number(e.target.value)||0))*1000))}/></label>
        <label>机身颜色<input type="color" value={accent} onChange={e=>setAccent(e.target.value)}/></label>
        <label>来电样式<select value={compact ? "compact" : "flip"} onChange={e=>setCompact(e.target.value==="compact")}>
          <option value="flip">翻盖手机</option><option value="compact">紧凑来电 · 头像与操作放在一起</option>
        </select></label>
        {compact && <>
          <label><input type="checkbox" checked={openOnRing} onChange={e=>setOpenOnRing(e.target.checked)}/>响铃时直接显示接听与挂断</label>
          <label>来电说明<input value={brief} onChange={e=>setBrief(e.target.value)} maxLength={48} placeholder="可选，说明接听或挂断的影响"/></label>
          <small>收起手机后仍能再次打开。只有选接听或挂断才进入分支。</small>
        </>}
        <label>点击旁白<select value={declineOnRead ? "decline" : "view"} onChange={e=>setDeclineOnRead(e.target.value==="decline")}>
          <option value="view">查看来电，再选择接听或挂断</option>
          <option value="decline">挂断来电，进入挂断分支</option>
        </select></label>
        <small>接听分支中的旁白可选「通话对白」，沿用此处的联系人照片和机身颜色。</small>
      </div> : <><div className="stage-question-settings-grid"><label>对白外观<select aria-label="对白外观" value={frame ?? ""} onChange={e=>setFrame(e.target.value ? "subtitle" : undefined)}>
        <option value="">独立姓名牌</option><option value="subtitle">透明现场字幕</option>
      </select></label><label>答案位置<select aria-label="答案位置" value={align ?? ""} onChange={e=>setAlign(e.target.value === "left" ? "left" : e.target.value === "right" ? "right" : undefined)}>
        <option value="">居中</option><option value="left">左侧</option><option value="right">右侧</option>
      </select></label><label>底部指令<select aria-label="底部指令" value={command} disabled={options.length < 2} onChange={e=>setCommand(e.target.value)}>
        <option value="">全部作为答案</option>{options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
      </select></label>{command && <label>指令快捷键<select aria-label="指令快捷键" value={shortcut ?? ""} onChange={e=>setShortcut(e.target.value === "Tab" ? "Tab" : e.target.value === "r" ? "r" : undefined)}>
        <option value="">仅用按钮</option><option value="Tab">Tab</option><option value="r">R</option>
      </select></label>}</div>
      <details className="stage-question-material-settings">
        <summary>随题资料 · {references.length} / 2</summary>
        <small>从共享道具中选取。资料只作提示，交付条件和扣除数量由分支控制。</small>
        {references.map((row,i)=>{
          const item=items.find(v=>v.id===row.itemId);
          return <fieldset key={i}>
            <legend>资料 {i+1}</legend>
            <div className="stage-question-settings-grid">
              <label>共享道具<select aria-label={"资料 "+(i+1)+" 共享道具"} value={row.itemId}
                onChange={e=>updateReference(i,{...row,itemId:e.target.value})}>
                {!item && <option value={row.itemId}>请选择道具</option>}
                {items.map(v=><option key={v.id} value={v.id}>{v.name}</option>)}
              </select></label>
              <label>显示时机<select aria-label={"资料 "+(i+1)+" 显示时机"} value={row.optionId ?? ""} onChange={e=>{
                const {optionId,...rest}=row;
                updateReference(i,e.target.value ? {...rest,optionId:e.target.value} : rest);
              }}>
                <option value="">不跟随选项</option>
                {options.map(v=><option key={v.id} value={v.id}>跟随「{v.label}」</option>)}
              </select></label>
              <label>数量显示<select aria-label={"资料 "+(i+1)+" 数量显示"} value={row.required!==undefined?"need":"held"} onChange={e=>{
                const {required,...rest}=row;
                updateReference(i,e.target.value==="need" ? {...rest,required:1} : rest);
              }}>
                <option value="held">仅持有时展示，隐藏数量</option>
                <option value="need">展示持有和需求，缺少时也显示</option>
              </select></label>
              {row.required!==undefined && <label>需要数量<input type="number" min={1} max={9999} value={row.required || ""}
                onChange={e=>updateReference(i,{...row,required:Number(e.target.value)})}/></label>}
            </div>
            <label>补充说明<input aria-label={"资料 "+(i+1)+" 补充说明"} maxLength={48} placeholder="可留空，或插入报酬、日期等变量"
              value={row.text ?? ""} onChange={e=>{
                const {text,...rest}=row;
                updateReference(i,e.target.value ? {...rest,text:e.target.value} : rest);
              }}/></label>
            <div className="question-material-actions">
              <select aria-label={"资料 "+(i+1)+" 插入变量"} value="" onChange={e=>{
                if (e.target.value) updateReference(i,{...row,text:(row.text ?? "")+"{"+e.target.value+"}"});
              }}>
                <option value="">插入变量…</option>
                {project.variables.variables.map(v=><option key={String(v.id)} value={String(v.id)}
                  disabled={(row.text?.length ?? 0)+String(v.id).length+2>48}>{String(v.name || v.id)}</option>)}
              </select>
              <button type="button" disabled={!item?.detail.trim() || item.detail.length>48}
                onClick={()=>item && updateReference(i,{...row,text:item.detail.trim()})}>填入道具说明</button>
              {references.length>1 && <button type="button" onClick={()=>setReferences([...references].reverse())}>交换顺序</button>}
              <button type="button" onClick={()=>setReferences(references.filter((_,index)=>index!==i))}>移除资料</button>
            </div>
          </fieldset>;
        })}
        {references.length<2 && (items.length ? <button type="button" onClick={()=>{
          const next=items.find(item=>!references.some(row=>row.itemId===item.id)) ?? items[0]!;
          setReferences([...references,{itemId:next.id}]);
        }}>＋ 添加随题资料</button> : <p>先在道具系统中创建共享道具。</p>)}
        {references.length>0 && command && <>
          <label className="question-record-toggle"><input type="checkbox" disabled={!canRead} checked={!!canRead && linkRecords} onChange={e=>setLinkRecords(e.target.checked)}/>点击资料查阅原件</label>
          <small>{canRead ? "只打开已持有的资料。证物册允许对照时，两件资料会并排打开。" : "若要查阅原件，请先将底部指令绑定到共享道具的浏览操作。"}</small>
        </>}
        {references.length>0 && <small>预览按变量初值展示资料样式。实际游玩时，跟随的选项隐藏后，资料也会隐藏。</small>}
      </details>
      {referenceProblem && <p role="alert">{referenceProblem}</p>}
      {references.some(ref=>ref.optionId) && <label>预览资料<select aria-label="预览资料" value={previewOption}
        onChange={e=>setPreviewOption(e.target.value)}>
        <option value="">所有资料</option>
        {options.filter(o=>references.some(row=>row.optionId===o.id)).map(o=><option key={o.id} value={o.id}>{o.label}可见时</option>)}
      </select></label>}
      <div className="stage-question-example" data-align={align} data-frame={frame} aria-label="提问布局预览">
        <div>{references.map((row,i)=>
          (!previewOption || !references.some(ref=>ref.optionId===previewOption) || !row.optionId || row.optionId===previewOption) &&
          <div key={i} className="question-material-example">
            {draft?.linkRecords && <em className="question-preview-read">查阅　›</em>}
            <strong>{items.find(item=>item.id===row.itemId)?.name}{row.required ? "　需要 "+row.required : ""}</strong>
            {row.text && <div>{activityText(row.text,values)}</div>}
          </div>)}
          {options.filter(option=>option.id !== command).map(option => <span key={option.id}>{option.label}</span>)}</div>
        <p>{typeof name === "string" && <b>{name}</b>}{prompt}</p>
        {command && <small>{shortcut && <kbd>{shortcut === "r" ? "R" : "Tab"} </kbd>}{options.find(option=>option.id===command)?.label}</small>}
      </div></>}</>}
    </div>
  </WorkspaceDialog>;
}
