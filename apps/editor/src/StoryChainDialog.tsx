import {useRef,useState} from "react";
import {newStoryProgress,storyGroupProblem,type ActivityBoard,type CanonicalProject,type StoryChain,type StoryStep} from "@world-studio/project-domain";
import {WorkspaceDialog} from "./WorkspaceDialog";
import "./styles/story-chain.css";

type Props={
  project:CanonicalProject; board:ActivityBoard; day:string; problem:string;
  actions:readonly {id:string;label:string}[];
  update:(chains:StoryChain[])=>void;
};
const blank=(day=1):StoryStep=>({title:"",day,hint:"",sceneId:""});
function optional<T extends StoryStep|StoryChain>(row:T,key:keyof T,value:string|number|true|undefined){
  const next={...row};
  if(value===undefined || value==="")delete next[key];
  else Object.assign(next,{[key]:value});
  return next;
}

export function ChainSettings(props:Props) {
  const {board,problem}=props;
  const [open,setOpen]=useState(false);
  const button=useRef<HTMLButtonElement>(null);
  const main=board.storyChain;
  return <div className="cycle-config">
    <div className="cycle-line">
      <button type="button" ref={button} aria-haspopup="dialog" onClick={()=>setOpen(true)}>长期任务</button>
      <span>{main?main.title+" · "+main.steps.length+" 个阶段 · "+(board.sideStories?.length ?? 0)+" 条支线":"按场景推进，可设置截止日与奖励"}</span>
    </div>
    {problem && <small role="alert">{problem}</small>}
    {open && <StoryChainDialog {...props} close={()=>{
      setOpen(false);requestAnimationFrame(()=>button.current?.focus({preventScroll:true}));
    }}/>}
  </div>;
}

function StoryChainDialog({project,board,actions,day,update,close}:Props & {close:()=>void}){
  const [rows,setRows]=useState<StoryChain[]>(()=>board.storyChain?[board.storyChain,...board.sideStories ?? []]:
    [{title:"长期任务",steps:[blank()],progress:newStoryProgress(project)}]);
  const [selected,select]=useState(0);
  const [index,setIndex]=useState(0);
  const [removing,setRemoving]=useState(false);
  const chain=rows[selected];
  const step=chain?.steps[index];
  const problem=rows.length?storyGroupProblem(project,rows,board.funds,day,new Set(actions.map(a=>a.id))):"";
  function choose(i:number){select(i);setIndex(0);setRemoving(false);}
  function add(){
    choose(rows.length);
    setRows([...rows,{title:rows.length?"新支线":"长期任务",steps:[blank()],progress:newStoryProgress(project,rows.map(c=>c.progress))}]);
  }
  function replace(next:StoryChain){setRows(rows.map((c,i)=>i===selected?next:c));}
  function edit(next:StoryStep){if(chain)replace({...chain,steps:chain.steps.map((s,i)=>i===index?next:s)});}
  function move(to:number){
    if(!chain || !step)return;
    const copy=chain.steps.slice();
    copy.splice(index,1);copy.splice(to,0,step);
    replace({...chain,steps:copy});setIndex(to);
  }
  const scenes=project.scenes.map(s=><option key={s.id} value={s.id}>{s.title} · {s.id}</option>);
  return <WorkspaceDialog title="长期任务" location="手记" className="quest-editor" onClose={close} footer={<footer>
    <small role={problem?"alert":"status"}>{problem || "行动入口沿用原选项的条件和费用。前置进度按主线阶段序号计算。"}</small>
    <button type="button" onClick={close}>取消</button>
    <button type="button" className="studio-primary" disabled={!!problem || removing} onClick={()=>{update(rows);close();}}>采用任务</button>
  </footer>}>
    <div className="quest-columns">
      <nav aria-label="任务列表">
        <strong>任务列表</strong>
        {rows.map((c,i)=><button type="button" key={c.progress} aria-pressed={i===selected} onClick={()=>choose(i)}>
          {c.title || "未命名任务"}<small>{i?"支线":"主线"} · {c.steps.length} 个阶段</small>
        </button>)}
        <button type="button" onClick={add} disabled={rows.length>=12}>{rows.length?"＋ 添加支线":"＋ 添加主线"}</button>
        {chain && (removing?<div role="alert">
          {selected?"移除此支线？":"移除主线和所有支线？"}
          <button type="button" onClick={()=>setRemoving(false)}>保留</button>
          <button type="button" onClick={()=>{setRows(selected?rows.filter((_,i)=>i!==selected):[]);choose(0);}}>确认移除</button>
        </div>:<button type="button" className="quest-remove" onClick={()=>setRemoving(true)}>{selected?"移除此支线":"移除全部任务"}</button>)}
      </nav>
      {chain && step ? <section className="quest-fields" key={chain.progress}>
        <label>任务名称<input maxLength={16} value={chain.title} onChange={e=>replace({...chain,title:e.target.value})}/></label>
        <label>完成奖励（{board.currency || "余额"}）<input type="number" min={1} placeholder="无" value={chain.reward ?? ""}
          onChange={e=>replace(optional(chain,"reward",e.target.value?Number(e.target.value):undefined))}/></label>
        {selected>0 && <label>前置进度<select value={chain.requiresStep ?? ""} onChange={e=>replace(optional(chain,"requiresStep",Number(e.target.value)||undefined))}>
          <option value="">无前置要求</option>
          {rows[0]!.steps.map((s,i)=><option key={i} value={i+1}>主线第 {i+1} 步 · {s.title}</option>)}
        </select></label>}
        <label>截止日（含当天）<input type="number" min={1} value={chain.endsOn ?? ""} placeholder="不限"
          onChange={e=>replace(optional(chain,"endsOn",e.target.value?Number(e.target.value):undefined))}/></label>
        {selected>0 && <label className="quest-check"><input type="checkbox" checked={!!chain.allowDecline}
          onChange={e=>replace(optional(chain,"allowDecline",e.target.checked||undefined))}/>允许玩家拒绝此支线</label>}
        <div className="quest-stages">
          <select aria-label="当前阶段" value={index} onChange={e=>setIndex(Number(e.target.value))}>
            {chain.steps.map((s,i)=><option key={i} value={i}>阶段 {i+1} / {chain.steps.length}　{s.title}</option>)}
          </select>
          <button type="button" disabled={!index} onClick={()=>move(index-1)}>上移</button>
          <button type="button" disabled={index===chain.steps.length-1} onClick={()=>move(index+1)}>下移</button>
          <button type="button" disabled={chain.steps.length===1} onClick={()=>{
            replace({...chain,steps:chain.steps.filter((_,i)=>i!==index)});setIndex(Math.min(index,chain.steps.length-2));
          }}>移除</button>
          <button type="button" disabled={chain.steps.length>=24} onClick={()=>{
            replace({...chain,steps:[...chain.steps,blank(chain.steps.at(-1)!.day)]});setIndex(chain.steps.length);
          }}>＋ 添加阶段</button>
        </div>
        <label>阶段名称<input maxLength={24} value={step.title} onChange={e=>edit({...step,title:e.target.value})}/></label>
        <label>最早第几天<input type="number" min={1} value={step.day || ""} onChange={e=>edit({...step,day:Number(e.target.value)})}/></label>
        <label>完成场景<select value={step.sceneId} onChange={e=>edit({...step,sceneId:e.target.value})}>
          <option value="">请选择场景</option>{scenes}
        </select></label>
        <label>替代完成场景<select value={step.alternativeSceneId ?? ""} onChange={e=>edit(optional(step,"alternativeSceneId",e.target.value))}>
          <option value="">无</option>{scenes}
        </select></label>
        <label>行动入口<select value={step.action ?? ""} onChange={e=>{
          const action=e.target.value;
          edit(optional(!action || action===step.fallback?optional(step,"fallback",undefined):step,"action",action));
        }}>
          <option value="">仅显示提示</option>{actions.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
        </select></label>
        <label>备用入口<select value={step.fallback ?? ""} disabled={!step.action} onChange={e=>edit(optional(step,"fallback",e.target.value))}>
          <option value="">无</option>{actions.filter(a=>a.id!==step.action).map(a=><option key={a.id} value={a.id}>{a.label}</option>)}
        </select></label>
        <label>完成场景入口（含替代场景）<select value={step.restrictEntry===true?"during":step.restrictEntry ?? ""}
          onChange={e=>edit(optional(step,"restrictEntry",e.target.value==="during"?true:e.target.value))}>
          <option value="">不限制选项，仅检查进度和奖励</option>
          <option value="during">仅本阶段进行中允许进入</option>
          <option value="unlock">阶段开放后可重复进入</option>
        </select></label>
        <label className="quest-hint">当前阶段提示<input maxLength={100} value={step.hint} placeholder="告诉玩家下一步要去哪里、做什么"
          onChange={e=>edit({...step,hint:e.target.value})}/></label>
      </section>:<p>采用后手记将不再显示任务。原有进度变量会保留。</p>}
    </div>
  </WorkspaceDialog>;
}
