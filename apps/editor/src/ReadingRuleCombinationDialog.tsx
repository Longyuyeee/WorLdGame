import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  applyWebPlayerAppearance, DEFAULT_WEB_PLAYER_APPEARANCE, readWebPlayerAppearance,
  type CanonicalProject, type VariableDocument, type WebPlayerSkin, type WebReadingEvent, type WebReadingLineScope,
} from '@world-studio/project-domain';
import type { AssetLibraryReader } from './asset-library-card';
import { LAYOUT_VARIABLE_TYPE_LABELS } from './layout-interaction-reuse';
import { PERFORMANCE_RESOURCE_LABELS } from './performance-preset-file';
import { PERFORMANCE_LABELS } from './PerformanceCueFields';
import { PlayerSkinPreview } from './player-skin-preview';
import { readingLineStatements } from './reading-line-performance';
import {
  defaultReadingRuleSelection, downloadReadingRuleCombination, makeReadingRuleCombination, prepareReadingRuleImport,
  readReadingRuleCombination, readingRuleScopeOptions, readingRuleSourceOptions, readingRuleTargetAssets, READING_RULE_FILE_LIMIT,
  selectReadingRuleCombination, suggestReadingRuleMapping,
  type ReadingRuleCombination, type ReadingRuleMapping, type ReadingRuleSelection,
} from './reading-rule-combination';
import { WorkspaceDialog } from './WorkspaceDialog';
import './styles/reading-rule-combination.css';

type Step = 'parts' | 'mapping' | 'review';
const steps = { parts:'选择内容', mapping:'对应目标', review:'对照试演' } as const;
interface Props {
  readonly initialMode: 'save' | 'take';
  readonly activeId: string | undefined;
  readonly project: CanonicalProject;
  readonly skin: WebPlayerSkin;
  readonly variables: VariableDocument;
  readonly rules: readonly WebReadingEvent[];
  readonly scope: WebReadingLineScope | undefined;
  readonly reader: AssetLibraryReader | null;
  readonly onAdopt: (result: ReturnType<typeof prepareReadingRuleImport>) => void;
  readonly onClose: () => void;
}

function summarizeRule(rule: WebReadingEvent) {
  return [rule.stage?.cues.length ? `${rule.stage.cues.length} 项舞台动作` : '',rule.stage?.takeReading!==false?'阅读搭配':''].filter(Boolean).join(' · ');
}

function MappingRow({ source, detail, children }: {source:string;detail?:string;children:ReactNode}) {
  return <div className="reading-rule-mapping-row"><div><strong>{source}</strong>{detail&&<small>{detail}</small>}</div>{children}</div>;
}

export function ReadingRuleCombinationDialog({initialMode,activeId,project,skin,variables,rules,scope,reader,onAdopt,onClose}:Props) {
  const [mode,setMode]=useState(initialMode),[step,setStep]=useState<Step>('parts');
  const [name,setName]=useState(rules.find(rule=>rule.id===activeId)?.name??'');
  const [exportIds,setExportIds]=useState<readonly string[]>(activeId&&rules.some(rule=>rule.id===activeId)?[activeId]:[]);
  const [file,setFile]=useState<ReadingRuleCombination|null>(null),[selection,setSelection]=useState<ReadingRuleSelection>({});
  const [mapping,setMapping]=useState<ReadingRuleMapping|null>(null),[message,setMessage]=useState(''),[status,setStatus]=useState('');
  const [preview,setPreview]=useState<'before'|'after'>();
  const [previewRule,setPreviewRule]=useState('');
  const content=useRef<HTMLDivElement>(null),upload=useRef(0),replaceFile=useRef<HTMLInputElement>(null);
  const scopes=useMemo(()=>readingRuleScopeOptions(project),[project]);
  const sources=useMemo(()=>readingRuleSourceOptions(skin),[skin]);
  const selected=useMemo(()=>{
    if(!file)return null;
    try{return {value:selectReadingRuleCombination(file,selection),error:''};}
    catch(error){return {value:null,error:(error as Error).message};}
  },[file,selection]);
  const candidate=useMemo(()=>{
    if(!file||!mapping||!selected?.value||step!=='review')return null;
    try{return {value:prepareReadingRuleImport(file,selection,mapping,project,skin,rules,variables),error:''};}
    catch(error){return {value:null,error:(error as Error).message};}
  },[file,mapping,selected,step,selection,project,skin,rules,variables]);
  const prepared=candidate?.value;
  const current=prepared?.details.find(row=>row.rule.id===previewRule)??prepared?.details[0];
  const changeStep=(next:Step)=>{setStep(next);setMessage('');setPreview(undefined);content.current?.scrollTo(0,0);};
  const receive=(next:ReadingRuleCombination)=>{
    setFile(next);setMode('take');setSelection(defaultReadingRuleSelection(next));
    setMapping(suggestReadingRuleMapping(next,project,skin,variables,scope?{kind:'line',...scope}:undefined));
    setPreviewRule('');setStatus('');changeStep('parts');
  };
  const save=(reuse:boolean)=>{
    setMessage('');setStatus('');
    try{
      const combination=makeReadingRuleCombination(name,rules.filter(rule=>exportIds.includes(rule.id)),project,skin,variables);
      if(reuse){receive(combination);return;}
      downloadReadingRuleCombination(combination);
      setStatus(`已下载“${combination.name}”。`);
    }catch(error){setMessage((error as Error).message);}
  };
  const uploadFile=async (source:File)=>{
    const request=++upload.current;
    setMessage('');
    if(source.size>READING_RULE_FILE_LIMIT){setMessage('规则组合最多 2 MB。');return;}
    try{
      const next=readReadingRuleCombination(await source.text());
      if(request===upload.current)receive(next);
    }catch(error){if(request===upload.current)setMessage((error as Error).message);}
  };
  const patchMap=(key:'variables'|'assets'|'slots'|'layers',id:string,value:string)=>setMapping(previous=>previous?{...previous,[key]:{...previous[key],[id]:value}}:previous);
  const patchTarget=(id:string,key:'scope'|'source',value:string)=>setMapping(previous=>previous?{...previous,
    rules:{...previous.rules,[id]:{scope:'',source:'',...previous.rules[id],[key]:value}}}:previous);
  const setIncluded=(rule:WebReadingEvent,included:boolean)=>{
    if(!file)return;
    setSelection(previous=>{
      const next={...previous};
      if(included)next[rule.id]=defaultReadingRuleSelection(file)[rule.id]!;
      else delete next[rule.id];
      return next;
    });
  };
  const previewLine=useMemo(()=>{
    if(!current||!preview)return undefined;
    const picked=current.rule.scope;
    if(picked.kind==='line')return {sceneId:picked.sceneId,textId:picked.textId};
    return readingLineStatements(project).find(row=>picked.kind==='all'||row.speakerId===picked.speakerId)?.scope;
  },[current,preview,project]);
  const previewProject=useMemo(()=>preview==='after'?prepared?.plan.project:preview==='before'
    ? applyWebPlayerAppearance({...project,variables},{...(readWebPlayerAppearance(project)??DEFAULT_WEB_PLAYER_APPEARANCE),skin:{...skin,readingEvents:rules}})
    : undefined,[preview,prepared,project,variables,skin,rules]);
  const accept=(event:React.ChangeEvent<HTMLInputElement>)=>{
    const source=event.currentTarget.files?.[0];
    event.currentTarget.value='';
    if(source)void uploadFile(source);
  };

  return <WorkspaceDialog title={mode==='save'?'保存规则组合':'取用规则组合'} className="reading-rule-combination" closeLabel="取消"
    initialFocusLabel={initialMode==='save'?'规则组合名称':'规则组合文件'}
    location={file?`${file.projectTitle} → ${project.manifest.title}`:project.manifest.title} onClose={onClose}>
    {mode==='take'&&file&&<nav className="reading-rule-transfer-nav" aria-label="规则组合步骤">
      {(Object.keys(steps) as Step[]).map(item=><button key={item} type="button" aria-pressed={step===item}
        disabled={item!=='parts'&&!selected?.value} onClick={()=>changeStep(item)}>{steps[item]}</button>)}
      <button className="reading-rule-file" type="button" onClick={()=>replaceFile.current?.click()}>更换文件</button>
      <input ref={replaceFile} aria-label="更换规则组合文件" type="file" accept=".json" hidden onChange={accept}/>
    </nav>}
    <div ref={content} className="reading-rule-combination-content">
      {mode==='save'?<div className="reading-rule-transfer-body">
        <aside className="reading-rule-card tinted"><h3>本作的规则</h3><p>给组合起名，选择要一起复用的规则。</p><small>组合保存触发条件、选用的演出及依赖名称。</small></aside>
        <div className="reading-rule-stack">
          <section className="reading-rule-card"><label>规则组合名称<input aria-label="规则组合名称" type="text" maxLength={60} value={name} onChange={event=>setName(event.target.value)}/></label></section>
          {rules.map(rule=><section key={rule.id} className="reading-rule-card">
            <label className="reading-rule-check"><input type="checkbox" checked={exportIds.includes(rule.id)} onChange={event=>
              setExportIds(previous=>event.target.checked?[...previous,rule.id]:previous.filter(id=>id!==rule.id))}/>{rule.name}</label>
            <small>{summarizeRule(rule)}{rule.enabled?'':' · 已暂停'}</small>
          </section>)}
        </div>
      </div>:!file?<div className="reading-rule-upload reading-rule-card">
        <h3>选择规则组合文件</h3><p>对应到本作的台词、互动、变量与素材后，可以先静音试玩。</p>
        <label>规则组合文件<input aria-label="规则组合文件" type="file" accept=".json" onChange={accept}/></label>
        {!!rules.length&&<button type="button" onClick={()=>{setMode('save');setMessage('');}}>从本作选择规则</button>}
      </div>:<div className="reading-rule-transfer-body">
        <aside className="reading-rule-stack">
          <section className="reading-rule-card tinted"><h3>{step==='review'?'采用后的变化':'本次取用'}</h3>
            <strong>{file.name}</strong>
            <p>{selected?.value?selected.value.rules.map(rule=>rule.name).join('、'):'选择规则和要保留的部分'}</p>
            {selected?.value&&<small>{selected.value.rules.length} 条规则 · {selected.value.rules.reduce((sum,rule)=>sum+(rule.stage?.cues.length??0),0)} 项舞台动作</small>}
          </section>
          <section className="reading-rule-card"><h3>目标作品</h3><p>{project.manifest.title}</p><small>现有规则 {rules.length} 条，本组规则可以一次撤销。</small></section>
          {step==='review'&&prepared&&<section className="reading-rule-card"><h3>新增 {prepared.details.length} 条</h3>
            {prepared.details.map(item=><div key={item.rule.id}><strong>{item.rule.name}</strong><small>{item.location}</small>
              {item.source&&<small>{item.source}</small>}<small>{summarizeRule(item.rule)}</small>
              {item.overlaps.length>0&&<p className="reading-rule-overlap">也可能触发 {item.overlaps.join('、')}。后加入的规则在同一图层优先。</p>}
            </div>)}
          </section>}
        </aside>
        {step==='parts'?<div className="reading-rule-stack">
          {file.rules.map((rule,index)=>{
            const picked=selection[rule.id],origin=file.origins[index]!;
            return <section className="reading-rule-card" key={rule.id}>
              <label className="reading-rule-check"><input type="checkbox" checked={!!picked} onChange={event=>setIncluded(rule,event.target.checked)}/>{rule.name}</label>
              <small>{origin.scope}{origin.source?` · ${origin.source}`:''}</small>
              {picked&&<div className="reading-rule-parts">
                {rule.stage?.cues.map(cue=><label key={cue.id} className="reading-rule-check">
                  <input type="checkbox" aria-label={`取用动作：${rule.name} · ${cue.id}`} checked={picked.cues.includes(cue.id)} onChange={event=>
                    setSelection({...selection,[rule.id]:{...picked,cues:event.target.checked?[...picked.cues,cue.id]:picked.cues.filter(id=>id!==cue.id)}})}/>
                  {cue.command==='camera'&&cue.parameters.action==='effect'?'✨ 舞台效果':PERFORMANCE_LABELS[cue.command]}
                  {cue.parameters.asset?` · ${file.assets.find(asset=>asset.id===cue.parameters.asset)?.label??cue.parameters.asset}`:cue.parameters.slot?` · ${cue.parameters.slot}`:''}
                  {' · '}{cue.at} 毫秒
                </label>)}
                {rule.stage?.takeReading!==false&&<label className="reading-rule-check"><input type="checkbox" checked={picked.reading}
                  onChange={event=>setSelection({...selection,[rule.id]:{...picked,reading:event.target.checked}})}/>取用阅读搭配</label>}
              </div>}
            </section>;
          })}
          {!!selected?.error&&<p role="status" className="reading-rule-message">{selected.error}</p>}
        </div>:step==='mapping'?<div className="reading-rule-stack">
          <section className="reading-rule-card"><h3>规则的触发地点</h3>
            {selected?.value?.rules.map(rule=>{
              const origin=file.origins.find(row=>row.id===rule.id)!;
              return <div className="reading-rule-mapping-group" key={rule.id}>
                <strong>{rule.name}</strong>
                <MappingRow source={origin.scope} detail="作用范围">
                  {rule.scope.kind==='all'?<small>保留为所有阅读台词</small>:<label>对应{rule.scope.kind==='line'?'台词':'角色'}
                    <select aria-label={`对应范围：${rule.name}`} value={mapping?.rules[rule.id]?.scope??''} onChange={event=>patchTarget(rule.id,'scope',event.target.value)}>
                      <option value="">选择目标范围</option>{scopes.filter(row=>row.scope.kind===rule.scope.kind).map(row=><option key={row.key} value={row.key}>{row.label}</option>)}
                    </select></label>}
                </MappingRow>
                {rule.event&&<MappingRow source={origin.source??rule.name} detail="操作来源"><label>对应操作
                  <select aria-label={`对应操作：${rule.name}`} value={mapping?.rules[rule.id]?.source??''} onChange={event=>patchTarget(rule.id,'source',event.target.value)}>
                    <option value="">选择现有同类操作</option>{sources.filter(row=>row.source.kind===rule.event?.kind).map(row=><option key={row.key} value={row.key}>{row.title}</option>)}
                  </select>
                </label></MappingRow>}
              </div>;
            })}
          </section>
          {!!selected?.value?.variables.length&&<section className="reading-rule-card"><h3>剧情变量</h3>
            {selected.value.variables.map(ref=><MappingRow key={ref.id} source={ref.name} detail={LAYOUT_VARIABLE_TYPE_LABELS[ref.type]}><label>对应变量
              <select aria-label={`对应变量：${ref.name}`} value={mapping?.variables[ref.id]??''} onChange={event=>patchMap('variables',ref.id,event.target.value)}>
                <option value="">选择目标变量</option>{variables.variables.filter(row=>row.type===ref.type).map(row=><option key={String(row.id)} value={String(row.id)}>{String(row.name)}</option>)}
              </select>
            </label></MappingRow>)}
          </section>}
          {selected?.value&&(selected.value.assets.length+selected.value.slots.length+selected.value.layers.length)>0&&<section className="reading-rule-card"><h3>舞台与素材</h3>
            {selected.value.assets.map(ref=><MappingRow key={ref.key} source={ref.label} detail={ref.role==='font'?'字体':PERFORMANCE_RESOURCE_LABELS[ref.role]}><label>对应素材
              <select aria-label={`对应素材：${ref.label}`} value={mapping?.assets[ref.key]??''} onChange={event=>patchMap('assets',ref.key,event.target.value)}>
                <option value="">选择目标素材</option>{ref.optional&&<option value="$builtin">使用内置形状</option>}
                {readingRuleTargetAssets(project,ref.role).map(row=><option key={String(row.assetId??row.id)} value={String(row.assetId??row.id)}>{String(row.displayName??row.assetId??row.id)}</option>)}
              </select>
            </label></MappingRow>)}
            {selected.value.slots.map(slot=><MappingRow key={slot} source={slot} detail="人物位置槽"><label>目标位置槽
              <input type="text" aria-label={`对应位置槽：${slot}`} value={mapping?.slots[slot]??''} maxLength={60} placeholder="如 primary" onChange={event=>patchMap('slots',slot,event.target.value)}/>
            </label></MappingRow>)}
            {selected.value.layers.map(layer=><MappingRow key={layer} source={`${layer} 号图层`} detail="舞台效果层"><label>目标图层
              <select aria-label={`对应图层：${layer}`} value={mapping?.layers[layer]??''} onChange={event=>patchMap('layers',layer,event.target.value)}>
                {['1','2','3','4'].map(id=><option key={id} value={id}>{id} 号图层</option>)}
              </select>
            </label></MappingRow>)}
          </section>}
        </div>:<div className="reading-rule-stack">
          {candidate?.error&&<section className="reading-rule-card"><p role="alert" className="reading-rule-message">{candidate.error}</p>
            <button type="button" onClick={()=>changeStep('mapping')}>返回对应目标</button></section>}
          {prepared&&<section className="reading-rule-card"><h3>目标作品试演</h3>
            {!!(prepared.details.length>1)&&<label>试演哪条规则<select value={current?.rule.id??''} onChange={event=>{setPreviewRule(event.target.value);setPreview(undefined);}}>
              {prepared.details.map(row=><option key={row.rule.id} value={row.rule.id}>{row.rule.name}</option>)}
            </select></label>}
            <div className="reading-rule-tools"><button type="button" aria-pressed={preview==='before'} onClick={()=>setPreview('before')}>查看采用前</button>
              <button type="button" aria-pressed={preview==='after'} onClick={()=>setPreview('after')}>载入静音候选</button></div>
            {previewProject&&previewLine?<div className="reading-rule-live"><PlayerSkinPreview key={`${preview}:${current?.rule.id}`} project={previewProject}
              readingScope={previewLine} reader={reader} surface="reading" setSurface={()=>{}} readingStageContext respectReadingLineOverrides
              fixedSurface fitHeight hideStateExperiment previewLabel={preview==='after'?'采用后 · 静音':'采用前 · 静音'}/></div>
              :<p>载入后可点击作品里的实际控件，对照同一段台词。</p>}
          </section>}
        </div>}
      </div>}
      {message&&<p role="alert" className="reading-rule-message">{message}</p>}
      {status&&<p role="status">{status}</p>}
    </div>
    <footer>
      <small>{mode==='save'?'文件可在其他作品中打开。':'本组规则一起采用，可一次撤销。'}</small>
      {mode==='save'?<div className="reading-rule-tools"><button type="button" disabled={!exportIds.length} onClick={()=>save(true)}>在本作取用</button>
        <button className="reading-rule-primary" type="button" disabled={!exportIds.length} onClick={()=>save(false)}>下载规则组合</button></div>
        :file&&<button className="reading-rule-primary" type="button" disabled={step==='review'?!prepared:!selected?.value} onClick={()=>{
          if(step==='parts')changeStep('mapping');
          else if(step==='mapping')changeStep('review');
          else if(prepared)onAdopt(prepared);
        }}>{step==='parts'?'下一步 · 对应目标':step==='mapping'?'下一步 · 对照试演':'采用规则组合'}</button>}
    </footer>
  </WorkspaceDialog>;
}
