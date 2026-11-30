import {useContext,useEffect,useMemo,useState} from 'react';
import type {WebLayoutArrangementPreset,WebPageLayout} from '@world-studio/project-domain';
import {LayoutArrangementLibraryContext} from './LayoutArrangementLibraryContext';
import {ARRANGEMENT_STARTERS,arrangementPresetMembers,arrangementStarter,bindArrangementPreset,captureArrangementPreset,nextArrangementPresetId,saveArrangementPreset,suggestArrangementMembers,type ArrangementLoadMode} from './layout-arrangement-presets';
import type {ArrangementDevice,ArrangementStep} from './layout-arrangement';

const kindName={text:'文字',button:'按钮',image:'图片',meter:'数值条'};
export function LayoutArrangementLibrary({page,ids,steps,device,activeId,onLoad,onNavigate}:{page:WebPageLayout;ids:readonly string[];steps:readonly ArrangementStep[];device:ArrangementDevice;activeId:string;onLoad:(rows:readonly ArrangementStep[],mode:ArrangementLoadMode)=>void;onNavigate?:(()=>void)|undefined}){
 const context=useContext(LayoutArrangementLibraryContext),library=context?.library??[];
 const [reusePart,setReusePart]=useState<'steps'|'members'>('steps');
 const [view,setView]=useState('start'),[selectedId,setSelectedId]=useState(''),[source,setSource]=useState<WebLayoutArrangementPreset>(),[name,setName]=useState('我的排版方案'),[excludedSave,setExcludedSave]=useState<readonly string[]>([]),[selectedSteps,setSelectedSteps]=useState<readonly string[]>([]),[mapping,setMapping]=useState<Record<string,string>>({}),[deviceMode,setDeviceMode]=useState<'preserve'|'current'>('preserve'),[mode,setMode]=useState<ArrangementLoadMode>('append'),[message,setMessage]=useState('');
 useEffect(()=>{onNavigate?.();},[view,reusePart]);
 const preset=library.find(row=>row.id===selectedId),required=preset?arrangementPresetMembers(preset,selectedSteps):[],savedSteps=steps.filter(row=>!excludedSave.includes(row.id));
 const candidate=useMemo(()=>{try{return {steps:preset?bindArrangementPreset(preset,selectedSteps,mapping,page,device,deviceMode):null,error:''};}catch(error){return {steps:null,error:(error as Error).message};}},[preset,selectedSteps,mapping,page,device,deviceMode]);
 const choose=(row:WebLayoutArrangementPreset|undefined)=>{setReusePart('steps');setSelectedId(row?.id??'');setSource(row?structuredClone(row):undefined);setSelectedSteps(row?.steps.map(s=>s.id)??[]);setMapping(row?suggestArrangementMembers(row,page,ids):{});setName(row?.name??'我的排版方案');setMessage('');};
 const action=(run:()=>void)=>{try{run();}catch(error){setMessage((error as Error).message);}};
 const save=(replace:boolean)=>action(()=>{
  if(!context)throw Error('当前未连接工程方案库。');if(replace&&!source)throw Error('请先选择要更新的方案。');
  const saved=captureArrangementPreset(page,savedSteps,name,replace?source!.id:nextArrangementPresetId(library));
  context.onChange(saveArrangementPreset(library,saved,replace?source:undefined));choose(saved);setMessage('方案已单独保存到工程外观草稿；页面尚未采用。关闭工作台保留库记录，应用外观并保存工程后持久保留。');
 });
 const load=(rows:readonly ArrangementStep[])=>action(()=>{onLoad(rows,mode);setMessage('');});
 return <section className='arrangement-library' aria-label='排版起点与方案库'>
  <label>这次要做什么<select aria-label='排版方案任务' value={view} onChange={event=>{setView(event.target.value);setMessage('');}}><option value='start'>从常用排版起点开始</option><option value='use'>选择方案，局部取用</option><option value='save'>保存本次步骤为方案</option><option value='manage'>重命名与移除方案</option></select></label>
  <p>只复用排版。载入后调参、比较，再采用到页面；其他对象设置保持。</p>
  {view==='start'&&<label>载入到哪里<select aria-label='排版方案载入方式' value={mode} onChange={event=>setMode(event.target.value as ArrangementLoadMode)}><option value='append'>追加到现有步骤后</option><option value='replace' disabled={!activeId}>替换当前选中的一步</option><option value='all'>替换本次全部步骤</option></select></label>}
  {view==='start'?<div className='arrangement-starters'>{ARRANGEMENT_STARTERS.map(row=><article key={row.id}><strong>{row.name}</strong><p>{row.description}</p><button type='button' disabled={!ids.length} onClick={()=>action(()=>load(arrangementStarter(row.id,ids,device)))} aria-label={'载入排版起点：'+row.name}>用于当前选区</button></article>)}<p>起点保留各对象尺寸；空间不足会在预览旁提示，可继续调尺寸或间距。</p></div>:<>
   <label>工程排版方案<select aria-label='选择工程排版方案' value={selectedId} onChange={event=>choose(library.find(row=>row.id===event.target.value))}><option value=''>选择方案{library.length?'':' · 暂无已保存方案'}</option>{library.map(row=><option key={row.id} value={row.id}>{row.name} · {row.steps.length}步 / {row.members.length}成员</option>)}</select></label>
   <small>{library.length}/32个工程方案。方案随工程和整套皮肤保存。</small>
   {view==='save'&&<section aria-label='保存排版方案'>
    <label>方案名称<input aria-label='排版方案名称' maxLength={60} value={name} onChange={event=>setName(event.target.value)}/></label>
    <p>勾选要保存的步骤，可保存整套，也可只存局部。停用步骤会连同参数和停用状态保存。</p>
    <ul className='arrangement-recipe-steps'>{steps.map((row,index)=><li key={row.id}><label><input type='checkbox' aria-label={'保存排版步骤：'+row.name} checked={!excludedSave.includes(row.id)} onChange={event=>setExcludedSave(event.target.checked?excludedSave.filter(id=>id!==row.id):[...excludedSave,row.id])}/><span>{index+1}. {row.name}<small>{row.device==='desktop'?'桌面':'手机'} · {row.ids.length}对象{row.enabled?'':' · 已停用'}</small></span></label></li>)}</ul>
    {!steps.length&&<p>先加入并调好一些排版步骤，再保存方案。</p>}
    <div className='arrangement-buttons'><button type='button' disabled={!context||!savedSteps.length||library.length>=32} onClick={()=>save(false)}>保存选中步骤为新方案</button><button type='button' disabled={!context||!source||!savedSteps.length} onClick={()=>save(true)}>更新所选排版方案</button></div>
    <p>库记录单独保存到外观草稿，不属于本次步骤撤销／取消的范围。应用外观、保存工程后保留。</p>
   </section>}
   {view==='use'&&preset&&<section aria-label='取用排版方案'>
    <nav className='arrangement-take-nav' aria-label='排版方案取用步骤'><button type='button' aria-pressed={reusePart==='steps'} onClick={()=>setReusePart('steps')}>1 选择步骤与设备</button><button type='button' aria-pressed={reusePart==='members'} disabled={!selectedSteps.length} onClick={()=>setReusePart('members')}>2 对应成员</button></nav>
    {reusePart==='steps'?<>
    <label>载入到哪里<select aria-label='排版方案载入方式' value={mode} onChange={event=>setMode(event.target.value as ArrangementLoadMode)}><option value='append'>追加到现有步骤后</option><option value='replace' disabled={!activeId}>替换当前选中的一步</option><option value='all'>替换本次全部步骤</option></select></label>
    <label>设备处理<select aria-label='排版方案设备处理' value={deviceMode} onChange={event=>setDeviceMode(event.target.value as typeof deviceMode)}><option value='preserve'>保留方案每步的设备</option><option value='current'>所选步骤全部用于当前试看设备</option></select></label>
    <p>先勾选需要的步骤，再对应参与成员。只提示唯一同名同类型匹配；不猜测同类型多个对象的对应。</p>
    <ul className='arrangement-recipe-steps'>{preset.steps.map((row,index)=><li key={row.id}><label><input type='checkbox' aria-label={'取用排版步骤：'+row.name} checked={selectedSteps.includes(row.id)} onChange={event=>setSelectedSteps(event.target.checked?[...selectedSteps,row.id]:selectedSteps.filter(id=>id!==row.id))}/><span>{index+1}. {row.name}<small>{row.device==='desktop'?'桌面':'手机'} · {row.ids.length}成员{row.enabled?'':' · 已停用'}</small></span></label></li>)}</ul>
    <button type='button' className='arrangement-primary' disabled={!selectedSteps.length} onClick={()=>setReusePart('members')}>下一步：对应成员</button>
    </>:<>
    <p>本次取用{selectedSteps.length}步 · {deviceMode==='current'?'统一用于当前设备':'保留各步设备'} · {mode==='append'?'追加':mode==='replace'?'替换当前一步':'替换全部步骤'}。目标对象的内容和效果保持。</p>
    <div className='arrangement-buttons'><button type='button' disabled={!required.length||ids.length<required.length} onClick={()=>setMapping(Object.fromEntries(required.map((row,index)=>[row.id,ids[index]!])))}>按当前选区顺序对应</button><button type='button' onClick={()=>setMapping({})}>清空方案成员对应</button></div>
    <p>当前选区{ids.length}个，参与成员{required.length}个。可从全页选目标；只调整布局，允许对应不同类型，锁定对象仍会跳过。</p>
    {required.map(row=><label key={row.id}>{row.name} · 来源{kindName[row.kind]}<select aria-label={'排版成员对应：'+row.name} value={mapping[row.id]??''} onChange={event=>setMapping({...mapping,[row.id]:event.target.value})}><option value=''>请选择目标对象</option>{page.components.map(target=><option key={target.id} value={target.id}>{target.name?.trim()||target.text||kindName[target.kind]} · {kindName[target.kind]}{target.locked?' · 锁定':''}</option>)}</select></label>)}
    {candidate.error&&<p role='alert'>{candidate.error}</p>}
    <button type='button' className='arrangement-primary' disabled={!candidate.steps} onClick={()=>candidate.steps&&load(candidate.steps)}>载入所选方案步骤到本次草稿</button>
    </>}
   </section>}
   {view==='manage'&&preset&&<section aria-label='管理排版方案'><label>方案新名称<input aria-label='排版方案新名称' maxLength={60} value={name} onChange={event=>setName(event.target.value)}/></label><div className='arrangement-buttons'><button type='button' disabled={!context||!source} onClick={()=>action(()=>{const next={...preset,name:name.trim()};context!.onChange(saveArrangementPreset(library,next,source));choose(next);setMessage('方案已重命名；页面和当前步骤保留。');})}>保存方案名称</button><button type='button' disabled={!context} onClick={()=>action(()=>{context!.onChange(library.filter(row=>row.id!==preset.id));choose(undefined);setMessage('方案已从工程草稿移除；页面和当前步骤保留，可在外观历史撤销。');})}>从工程库移除此方案</button></div></section>}
  </>}
  {!context&&<p>常用起点可用；当前视图未连接可保存的工程方案库。</p>}
  {message&&<p role='status' className='arrangement-library-message'>{message}</p>}
 </section>;
}
