import { useEffect, useMemo, useRef, useState } from 'react';
import {
  WEB_LAYOUT_ACTION_LABELS, WEB_LAYOUT_SURFACE_LABELS, webLayoutActions,
  type WebLayoutComponent,
} from '@world-studio/project-domain';
import { resolvePlayerLayout } from '@world-studio/player-shell/layout';
import type { LayoutTransferDialogTarget } from './LayoutGroupBundleTools';
import type { LayoutGroupImportPlan } from './layout-group-bundle';
import { inspectPageTake, preparePageTake, takeLabels, type PageTake, type TakeMember } from './layout-page-take';
import { defaultSkinChoices, skinAssetCandidates, type SkinAssetChoice } from './player-skin-bundle';
import { layoutComponentFieldLabel } from './layout-component-authoring';
import { readAssetFile } from './asset-file-import';
import { PlayerSkinPreview } from './player-skin-preview';
import './styles/layout-page-take.css';

const label=(r:WebLayoutComponent)=>r.name||r.text;
const kinds={text:'文字',button:'按钮',meter:'数值条',image:'图片'};
type Props=LayoutTransferDialogTarget&{onDone:(plan:LayoutGroupImportPlan)=>void};

export function LayoutPageTakeDialog({project,bundle,reader,surface,customPageId,boundActionIds,initialViewport,onCommit,onDone,onClose}:Props){
  const {group}=bundle;
  const dialog=useRef<HTMLDialogElement>(null),task=useRef<AbortController|null>(null);
  const detail=useRef<HTMLDivElement>(null);
  const [selection,select]=useState(0),[before,compare]=useState(true);
  const [plan,setPlan]=useState<LayoutGroupImportPlan>(),[error,setError]=useState('');
  const [busy,setBusy]=useState(false),[device,setDevice]=useState<'desktop'|'mobile'>('desktop');
  const [take,setTake]=useState<PageTake>(()=>({
    surface,customPageId,boundActionIds,variables:{},assets:defaultSkinChoices(bundle,project),
    members:Object.fromEntries(group.components.map(row=>[row.id,{
      mode:'insert',target:'',action:webLayoutActions(surface).includes(row.action)?row.action:'',
      navigation:row.navigation?.kind==='page'?'':row.navigation?.kind==='back'?(customPageId?'back':''):'none',
    }])),
  }));
  useEffect(()=>{dialog.current?.showModal();return()=>task.current?.abort();},[]);
  const check=useMemo(()=>inspectPageTake(bundle,project,take),[bundle,project,take]);
  const {page,pages,custom,rows,active,problems,allowed}=check;
  const selected=rows[selection]!,{source,choice,target,issues}=selected;
  const {mode}=choice,linked=mode==='style'||mode==='replace';
  const owner=group.containers?.find(c=>c.members.some(m=>m.id===source.id));
  const nextId=plan?.placedIds[active.indexOf(selected)];
  const fields=plan?.changes.find(c=>c.id===nextId)?.fields??[];
  const candidate=plan?.appearance.skin?.layout;
  const result=customPageId?candidate?.pages?.find(p=>p.id===customPageId)?.layout:candidate?.[surface];
  const placed=result?.components.find(c=>c.id===nextId);
  const inline=useMemo(()=>customPageId?[]:resolvePlayerLayout(result,surface,{left:0,top:0,width:1366,height:768},false)
    ?.components.filter(c=>c.inline&&plan?.placedIds.includes(c.component.id)).map(c=>label(c.component))??[],[result,surface,customPageId,plan]);

  function edit(patch:Partial<PageTake>){
    setTake({...take,...patch});setPlan(undefined);setError('');compare(true);
  }
  function update(patch:Partial<TakeMember>){
    edit({members:{...take.members,[source.id]:{...choice,...patch}}});
  }
  function focusRow(i:number,focus=false){
    select(i);
    if(detail.current)detail.current.scrollTop=0;
    if(focus)requestAnimationFrame(()=>dialog.current?.querySelector<HTMLButtonElement>('[data-member="'+i+'"]')?.focus());
  }
  function locate(){
    const issue=problems.find(r=>rows.indexOf(r)>selection)??problems[0];
    if(issue)focusRow(rows.indexOf(issue),true);
  }
  async function replaceAsset(id:string,file:File,font:boolean){
    if(task.current)return;
    const controller=new AbortController();task.current=controller;
    setBusy(true);setError('');setPlan(undefined);compare(true);
    try{
      const bytes=await readAssetFile(file,{maxBytes:(font?32:8)*1024*1024,signal:controller.signal});
      controller.signal.throwIfAborted();
      edit({assets:{...take.assets,[id]:{mode:'file',bytes,name:file.name,mimeType:file.type||'application/octet-stream'}}});
    }catch(e){
      setError(controller.signal.aborted?'已停止读取。':(e as Error).message);
    }finally{task.current=null;setBusy(false);}
  }
  async function run(){
    if(task.current)return;
    if(problems.length){locate();return;}
    const controller=new AbortController();task.current=controller;
    setBusy(true);setError('');
    try{
      if(plan){
        await onCommit(plan,controller.signal);onDone(plan);
      }else{
        const preview=await preparePageTake(bundle,project,take,reader,controller.signal);
        controller.signal.throwIfAborted();
        setPlan(preview);compare(false);
        if(mode==='skip')focusRow(rows.indexOf(active[0]!));
      }
    }catch(e){
      setError(controller.signal.aborted?'已停止，页面未改变。':(e as Error).message);
    }finally{task.current=null;setBusy(false);}
  }
  const cancel=()=>task.current?task.current.abort():onClose();
  const options=page.components.filter(c=>c.kind===source.kind);
  const action=(row:WebLayoutComponent)=>row.navigation?.kind==='back'?'返回上一页':row.navigation?.kind==='page'?
    pages.find(p=>p.id===(row.navigation as {pageId:string}).pageId)?.name??'自定义页面':WEB_LAYOUT_ACTION_LABELS[row.action];
  const origin=source.navigation?.kind==='page'?source.navigation.pageId:undefined;
  return <dialog ref={dialog} className="layout-page-take" aria-label="取用到本页"
    onCancel={e=>{e.preventDefault();e.stopPropagation();cancel();}}>
    <header><div><h3>取用到本页</h3><small>{group.name} · {WEB_LAYOUT_SURFACE_LABELS[group.surface]} → {project.manifest.title} · {custom?.name??WEB_LAYOUT_SURFACE_LABELS[surface]}</small></div>
      <button type="button" aria-label="关闭取用" disabled={busy} onClick={cancel}>×</button></header>
    <div className="take-columns">
      <nav aria-label="组合成员"><h4>组合成员 · {rows.length}</h4>
        {rows.map((r,i)=><button type="button" key={r.source.id} data-member={i} aria-pressed={i===selection}
          onClick={()=>focusRow(i)}><span>{label(r.source)}</span><small className={r.issues.length?'take-alert':''}>{r.issues.length?'待处理':takeLabels[r.choice.mode]}</small></button>)}
      </nav>
      <div className="take-center">
        <div className="take-switch"><strong>页面预览</strong>
          <button type="button" aria-pressed={before} onClick={()=>compare(true)}>原页面</button>
          <button type="button" disabled={!plan} aria-pressed={!before} onClick={()=>compare(false)}>应用后</button>
        </div>
        <div className="take-player">
          <PlayerSkinPreview viewportComparison viewportInHeader initialViewport={initialViewport&&initialViewport.width!==960?initialViewport:{width:1366,height:768}} project={before||!plan?project:plan.candidateProject}
            reader={plan?.reader??reader} surface={surface} customPageId={customPageId} setSurface={()=>{}}
            previewDevice={device} onPreviewDevice={setDevice} fitHeight fixedSurface hideStateExperiment/>
        </div>
        <div className="take-diff" aria-live="polite">
          <strong>{label(source)} · {takeLabels[mode]}{linked&&target?' → '+label(target):''}</strong>
          {mode==='skip'?<p>不带入此成员及其独用的资源。</p>:plan?
            <p>{placed&&linked&&target&&target.text!==placed.text&&<span>文字 · {target.text} → {placed.text}　</span>}
            {placed?.kind==='button'&&<span>{target&&linked?action(target):'新增按钮'} → {action(placed)}　</span>}
            {fields.length?(linked?[...new Set(fields.map(f=>f==='容器布局'?f:layoutComponentFieldLabel(f)))].join('、'):[placed?.text,owner?.name,placed?.appearance&&'外观与状态',placed?.motion&&'动效'].filter(Boolean).join(' · ')):'无字段变化'}</p>:
            <p>{mode==='style'?'沿用本页文字、位置、动效和动作。':'保留双端布局、视觉状态和动效。'}检查后可逐个查看变化。</p>}
          {!!inline.length&&<p className="take-alert">横屏下「{inline.join('、')}」与其他控件重叠，播放器会重新排列。可先调整本页布局。</p>}
        </div>
      </div>
      <div ref={detail} className="take-detail">
        <h4>{label(source)}</h4><small>{kinds[source.kind]} · {owner?.name??'自由组件'}</small>
        <fieldset disabled={busy}>
          <label>取用方式<select aria-label="取用方式" value={mode} onChange={e=>update({mode:e.target.value as TakeMember['mode']})}>
            {Object.entries(takeLabels).map(([key,value])=><option key={key} value={key}>{value}</option>)}
          </select></label>
          {linked&&<label>本页目标<select aria-label="本页目标" value={choice.target} onChange={e=>update({target:e.target.value})}>
            <option value="">{options.length?'选择同类目标':'本页没有同类目标'}</option>
            {options.map(r=><option key={r.id} value={r.id}>{label(r)} · {r.id}</option>)}
          </select></label>}
          {mode!=='skip'&&mode!=='style'&&source.kind==='button'&&<>
            <label>{source.textBinding?'回退文字':'按钮文字'}<input aria-label="取用按钮文字" maxLength={48} value={choice.text??source.text} onChange={e=>update({text:e.target.value})}/></label>
            <label>{choice.navigation==='none'?'点击动作':'默认动作（未指定去向时）'}<select aria-label="点击动作" value={choice.action} onChange={e=>update({action:e.target.value})}>
              <option value="">选择本页动作</option>{allowed.map(a=><option key={a} value={a}>{WEB_LAYOUT_ACTION_LABELS[a]}</option>)}
            </select></label>
            <label>页面去向<select aria-label="页面去向" value={choice.navigation} onChange={e=>update({navigation:e.target.value})}>
              <option value="">选择页面去向</option><option value="none">只执行按钮动作</option>{custom&&<option value="back">返回上一页</option>}
              {pages.map(p=><option key={p.id} disabled={!p.layout.enabled||p.id===customPageId} value={'page:'+p.id}>{p.name}{p.id===customPageId?'（当前页）':!p.layout.enabled?'（未启用）':''}</option>)}
            </select></label>
            <small>来源动作 · {WEB_LAYOUT_ACTION_LABELS[source.action]}{origin?' → '+(bundle.pageReferences.find(r=>r.id===origin)?.name??origin):''}</small>
            {(source.itemCommandIds||source.choiceBindings||source.itemCommandOnly||source.choiceBindingsOnly)&&<p className="take-alert">道具与选项绑定仅对原作有效。这里使用本页绑定，新增按钮须另行配置绑定。</p>}
          </>}
          {mode!=='skip'&&selected.variables.map(ref=><label key={ref.id}>变量 · {ref.name}
            <select aria-label={'对应变量 '+ref.name} value={take.variables[ref.id]??''} onChange={e=>edit({variables:{...take.variables,[ref.id]:e.target.value}})}>
              <option value="">选择同类型变量</option>
              {project.variables.variables.filter(v=>v.type===ref.type).map(v=><option key={String(v.id)} value={String(v.id)}>{String(v.name??v.id)}</option>)}
              <option value="@fallback">移除相关规则，保留静态显示</option>
            </select></label>)}
          {mode!=='skip'&&selected.assets.map(asset=>{
            const id=asset.assetId,c=take.assets[id],value=c?.mode==='existing'?'existing:'+c.assetId:c?.mode??'';
            return <div key={id}><label>素材 · {asset.displayName}
              <select aria-label={'对应素材 '+asset.displayName} value={value} onChange={e=>{
                const v=e.target.value,assets:Record<string,SkinAssetChoice>={...take.assets};
                if(!v)delete assets[id];
                else assets[id]=v.startsWith('existing:')?{mode:'existing',assetId:v.slice(9)}:{mode:v as 'package'|'fallback'};
                edit({assets});
              }}>
                <option value="">选择素材</option>
                {c?.mode==='file'&&<option value="file">替代文件 · {c.name}</option>}
                {bundle.blobs.has(asset.source.digest)&&<option value="package">使用包内文件</option>}
                {skinAssetCandidates(project,asset).map(r=><option key={String(r.assetId??r.id)} value={'existing:'+String(r.assetId??r.id)}>{String(r.displayName??r.assetId)}</option>)}
                <option value="fallback">{asset.kind==='font'?'使用系统黑体':'移除此图片'}</option>
              </select></label>
              <label>补齐或替代文件<input type="file" aria-label={'替代文件 '+asset.displayName}
                accept={asset.kind==='font'?'.woff,.woff2,.ttf,.otf':'.png,.jpg,.jpeg,.webp'}
                onChange={e=>{const file=e.target.files?.[0];e.target.value='';if(file)void replaceAsset(id,file,asset.kind==='font');}}/></label>
            </div>;
          })}
          {mode!=='skip'&&(selected.assets.length+selected.variables.length>0)&&<small>同一素材或变量的对应会同步到所有取用成员。</small>}
        </fieldset>
        {issues.map(issue=><p className="take-alert" key={issue}>{issue}</p>)}
      </div>
    </div>
    <footer><div role="status" className={error?'take-alert':''}>{error||(busy?'正在处理…':!active.length?'请至少取用一个成员。':
      '取用 '+active.length+' 个，跳过 '+(rows.length-active.length)+' 个 · 仅更改本页，可整组撤销')}</div>
      <button type="button" onClick={cancel}>{busy?'停止':'取消'}</button>
      <button className="take-primary" type="button" disabled={busy||!active.length} onClick={()=>void run()}>
        {problems.length?'定位待处理 · '+problems.length:plan?'确认取用':'检查并预览'}
      </button>
    </footer>
  </dialog>;
}
