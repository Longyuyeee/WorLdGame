import {useLayoutEffect,useRef,useState,type RefObject} from "react";
import {activityText,storyAction,storyGate,storyGateReason,type WebLayoutVariableAction,type StoryChain,type WebLayoutVariableValues} from "@world-studio/project-domain";
import "./story-progress.css";

type StoryProps={
  options:readonly {optionId:string;label:string;disabled?:boolean | undefined;disabledReason?:string | undefined}[];
  activate:(id:string)=>void;chain:StoryChain;values:WebLayoutVariableValues;day:string;currency:string;
  sides:StoryChain[]; save:(actions:readonly WebLayoutVariableAction[])=>Promise<boolean>;
};

export function StoryProgress(props:StoryProps){
  return props.sides.length || props.chain.endsOn ? <QuestBook {...props}/> : <SingleStoryProgress {...props}/>;
}

// Reaching the first or last page disables the button just used. Keep focus
// inside the book so the next key still belongs to this dialog.
function useBookPageFocus(dialog:RefObject<HTMLDialogElement|null>,page:number) {
  useLayoutEffect(()=>{
    const book=dialog.current;
    if(!book?.open) return;
    const target=book.ownerDocument.activeElement;
    if(book.contains(target) && !target?.matches(":disabled")) return;
    const button=book.querySelector<HTMLButtonElement>("[data-story-nav]:enabled") ??
      book.querySelector<HTMLButtonElement>(".story-head button:enabled");
    button?.focus({preventScroll:true});
  },[dialog,page]);
}

function SingleStoryProgress({chain,values,day,currency,options,activate}:StoryProps) {
  const trigger=useRef<HTMLButtonElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const count=chain.steps.length;
  const done=Math.min(count,Math.max(0,Math.trunc(Number(values[chain.progress])||0)));
  const today=1+Number(values[day] ?? 0);
  const step=chain.steps[done];
  const action=storyAction(step,today,options);
  const blocked=step?.action && today>=step.day && !action;
  const reason=blocked && options.find(o=>o.optionId===step.action)?.disabledReason;
  const pages=Math.ceil(count/4);
  const [page,setPage]=useState(0);
  useBookPageFocus(dialog,page);
  return <>
    <button type="button" className="story-launch" ref={trigger} aria-label={"任务进度 · "+chain.title+" "+done+"/"+count} aria-haspopup="dialog" onClick={()=>{
      setPage(Math.min(pages-1,Math.floor(done/4)));if(dialog.current){dialog.current.returnValue="";dialog.current.showModal();}
    }}>{Array.from(chain.title).length<=6?chain.title:"任务进度"}　{done}/{count}</button>
    <dialog className="story-progress" aria-label={chain.title} ref={dialog}
      onClose={e=>{if(e.currentTarget.returnValue!=="action")trigger.current?.focus({preventScroll:true});}}
      onKeyDown={e=>{
        e.stopPropagation();
        if(e.key==="PageUp" || e.key==="PageDown"){
          e.preventDefault();setPage(prev=>Math.max(0,Math.min(pages-1,prev+(e.key==="PageUp"?-1:1))));
        }
      }} onClick={e=>{if(e.currentTarget===e.target)dialog.current?.close();}}>
      <div className="story-sheet">
        <div className="story-head"><strong>{chain.title}</strong><span>{done===count?"已完成":done+" / "+count}</span>
          <button type="button" onClick={()=>dialog.current?.close()}>返回 ×</button></div>
        <ol key={page} aria-live="polite">{chain.steps.slice(page*4,page*4+4).map((step,i)=>{
          const index=page*4+i;
          const current=index===done;
          return <li key={index} aria-current={current?"step":undefined}>
            <span>{index<done?"✓":String(index+1).padStart(2,"0")}</span>
            <div>{step.title}{current && step.hint && <small>{activityText(step.hint,values)}</small>}
              {current && blocked && <small>{reason ? activityText(reason,values) : "当前没有可用的行动入口"}</small>}</div>
            <span>{index<done?"已完成":today<step.day?"第 "+step.day+" 天起":current?"进行中":"待解锁"}</span>
          </li>;
        })}</ol>
        <div className="story-foot"><small>进度随存档保留{chain.reward && "　·　"+(done===count?"已获得":"完成后奖励")+" "+chain.reward+" "+currency}</small>
          {action && page===Math.floor(done/4) && <button type="button" className="story-go" onClick={()=>{
            if(!dialog.current?.open)return;
            dialog.current.close("action");
            activate(action.optionId);
          }}>{activityText(action.label,values)} <span aria-hidden="true">›</span></button>}
          {pages>1 && <><button type="button" data-story-nav="" disabled={page===0} onClick={()=>setPage(page-1)}>上一页</button>
            <span>{page+1} / {pages}</span><button type="button" data-story-nav="" disabled={page+1===pages} onClick={()=>setPage(page+1)}>下一页</button></>}</div>
      </div>
    </dialog>
  </>;
}

function QuestBook({chain:main,sides,values,day,currency,options,activate,save}:StoryProps){
  const trigger=useRef<HTMLButtonElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [active,setActive]=useState(0);
  const [confirm,setConfirm]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState(false);
  const [page,setPage]=useState(0);
  useBookPageFocus(dialog,page);
  const chains=[main,...sides];
  const today=1+Number(values[day] ?? 0);
  function status(c:StoryChain){
    const count=c.steps.length;
    const done=Math.max(0,Math.min(count,Math.trunc(Number(values[c.progress])||0)));
    const finished=done===count;
    const gate=finished?undefined:storyGate(main,c,done,day);
    const lock=gate && storyGateReason(gate,values);
    const end=finished?"已完成":gate?.declined && values[gate.declined]?"已拒绝":c.endsOn && today>c.endsOn?"已过期":"";
    return {done,count,finished,lock,end};
  }
  const chain=chains[active] ?? main;
  const {done,count,finished,lock,end}=status(chain);
  const step=chain.steps[done];
  const action=!lock && storyAction(step,today,options);
  const reason=lock || (step?.action && !action ?
    options.find(o=>o.optionId===step.action)?.disabledReason || "当前没有可用的行动入口" : "");
  const currentPage=Math.floor(Math.min(done,count-1)/2);
  const pages=Math.ceil(count/2);
  const focus=(selector:string)=>requestAnimationFrame(()=>dialog.current?.querySelector<HTMLButtonElement>(selector)?.focus({preventScroll:true}));
  function select(i:number){
    const {done,count}=status(chains[i]!);
    setPage(Math.floor(Math.min(done,count-1)/2));
    setActive(i);setConfirm(false);setError(false);
  }
  function back(){
    if(saving)return;
    if(confirm){setConfirm(false);setError(false);focus(".quest-decline");}
    else dialog.current?.close();
  }
  async function decline(){
    if(saving || !confirm || end || !chain.allowDecline)return;
    setSaving(true);
    try {
      if(!await save([{variableId:chain.progress+"_declined",operation:"set",value:true}])){
        setError(true);return;
      }
      setConfirm(false);focus("[aria-pressed=true]");
    } catch {setError(true);}
    finally {setSaving(false);}
  }
  return <>
    <button type="button" className="story-launch" ref={trigger} aria-haspopup="dialog" onClick={()=>{
      if(!dialog.current)return;
      select(chains[active]?active:0);
      dialog.current.returnValue="";dialog.current.showModal();focus("[aria-pressed=true]");
    }}>任务进度　{chains.filter(c=>status(c).finished).length}/{chains.length}</button>
    <dialog className="story-progress quest-book" aria-label="任务进度" ref={dialog}
      onClose={e=>{if(e.currentTarget.returnValue!=="action")trigger.current?.focus({preventScroll:true});}}
      onClick={e=>{if(e.target===e.currentTarget)back();}}
      onCancel={e=>{e.preventDefault();e.stopPropagation();back();}}
      onKeyDown={e=>{
        e.stopPropagation();
        if(confirm || !["PageUp","PageDown"].includes(e.key))return;
        e.preventDefault();setPage(Math.max(0,Math.min(pages-1,page+(e.key==="PageUp"?-1:1))));
      }}>
      <div className="story-sheet">
        <div className="story-head"><strong>任务进度</strong><span>第 {today} 天</span>
          <button type="button" disabled={saving} onClick={back}>返回 ×</button></div>
        <div className="quest-body">
          <div className="quest-list" role="group" aria-label="任务列表">{chains.map((c,i)=>{
            const stats=status(c);
            return <button type="button" key={c.progress} disabled={confirm} aria-pressed={i===active} onClick={()=>select(i)}>
              {c.title}<small>{i?"支线":"主线"} · {stats.end || stats.done+" / "+stats.count}</small>
            </button>;
          })}</div>
          <section key={chain.progress} aria-live="polite">
            <div className="quest-title"><strong>{chain.title}</strong><small>{end || (chain.endsOn?"第 "+chain.endsOn+" 天截止":"不限时")}</small></div>
            {confirm?<div className="quest-confirm" role="alert">
              <strong>确定拒绝「{chain.title}」？</strong>
              <p>这条支线将停止推进，无法领取奖励。主线和其他支线不受影响。</p>
              {error && <p>没有保存成功，请再试一次。</p>}
            </div>:<>
              <ol key={page}>{chain.steps.slice(page*2,page*2+2).map((s,k)=>{
                const i=page*2+k;
                const current=i===done;
                return <li key={i} aria-current={current&&!end?"step":undefined}>
                  <div><b>{i<done?"✓":String(i+1).padStart(2,"0")}　{s.title}</b>
                    {i>=done && !end && <small>{current? (reason?activityText(reason,values):"进行中"):today<s.day?"第 "+s.day+" 天起":"待解锁"}</small>}
                    {current && !end && s.hint && <small>{activityText(s.hint,values)}</small>}
                  </div>
                </li>;
              })}</ol>
              {pages>1 && <div className="quest-pages">
                <button type="button" data-story-nav="" disabled={!page} onClick={()=>setPage(page-1)}>上一页</button>
                <small>{page+1} / {pages}</small>
                <button type="button" data-story-nav="" disabled={page+1>=pages} onClick={()=>setPage(page+1)}>下一页</button>
              </div>}
            </>}
          </section>
        </div>
        <div className="story-foot">
          <small>{chain.reward?(finished?"已获得":end?"未获得":"完成奖励")+" "+chain.reward+" "+currency:"进度随存档保留"}</small>
          {confirm?<><button type="button" className="quest-cancel" disabled={saving} onClick={back}>再想想</button>
            <button type="button" disabled={saving} onClick={()=>void decline()}>确认拒绝</button></>:<>
            {chain.allowDecline && !end && <button type="button" className="quest-decline" onClick={()=>{setConfirm(true);focus(".quest-cancel");}}>拒绝支线</button>}
            {action && page===currentPage && <button type="button" className="story-go" onClick={()=>{
              if(!dialog.current?.open)return;
              dialog.current.close("action");activate(action.optionId);
            }}>{activityText(action.label,values)} <span aria-hidden="true">›</span></button>}
          </>}
        </div>
      </div>
    </dialog>
  </>;
}
