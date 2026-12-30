import {clearSimplePerformanceMotion} from './performance-objects';
import {PerformanceObjectPicker} from './PerformanceObjectPicker';
import type {PerformanceObjectContext} from './performance-objects';
import type {CanonicalProject} from '@world-studio/project-domain';
import {STAGE_EFFECT_STARTERS} from './stage-effect-authoring';
import {stageEffectParameters} from '@world-studio/story-core';
import {performanceTime,type PerformanceCue,type PerformanceCommand} from './performance-arrangement';
export const PERFORMANCE_LABELS:Record<PerformanceCommand,string>={background:'🖼 背景',show:'🎭 人物',camera:'🎥 镜头',audio:'🎵 声音',textbox:'✦ 文字动效'};
export function performanceLabel(c:PerformanceCue,p:CanonicalProject){const a=p.assets.assets.find(a=>(a.assetId??a.id)===c.parameters.asset);return `${c.command==='camera'&&c.parameters.action==='effect'?'✨ 舞台效果':PERFORMANCE_LABELS[c.command]}${a?' · '+String(a.displayName??a.assetId):c.parameters.slot?' · '+c.parameters.slot:''}`;}
export function performanceStarter(kind:PerformanceCommand|'effect',project:CanonicalProject,id:string,at:number):PerformanceCue {const asset=(k:string)=>String(project.assets.assets.find(a=>a.kind===k)?.assetId??''),parameters:Record<string,string>=kind==='background'?{action:'set',asset:asset('background')||asset('cg'),transition:'fade',duration:'600ms'}:kind==='show'?{action:'show',asset:asset('character'),slot:'primary',x:'50',y:'100',scale:'1',motion:'fade-in',motionDuration:'600ms'}:kind==='camera'?{action:'move',x:'0',y:'0',zoom:'1.08',rotation:'0',duration:'800ms',easing:'ease-in-out'}:kind==='effect'?stageEffectParameters(STAGE_EFFECT_STARTERS[1]!.settings):kind==='audio'?{action:'play',asset:asset('audio'),bus:'sfx',volume:'0.6',fade:'300ms'}:{action:'motion',motion:'text-rise',motionDuration:'700ms',motionStrength:'1'};return {id,command:kind==='effect'?'camera':kind,at,parameters};}
export function PerformanceCueFields({cue,project,objects,feedbackAudio=false,onChange}:{cue:PerformanceCue;feedbackAudio?:boolean;project:CanonicalProject;objects?:PerformanceObjectContext|undefined;onChange:(c:PerformanceCue)=>void}){const p=cue.parameters,effect=cue.command==='camera'&&p.action==='effect',set=(key:string,value:string)=>{
 const next={...p};if(value==='')delete next[key];else next[key]=value;
 if(cue.command==='show'&&key==='motion'&&next.motionHandoff==='keep')delete next.motionHandoff;
 if(cue.command==='camera'&&key==='action'&&value==='reset')for(const field of ['x','y','zoom','rotation'])delete next[field];
 if(cue.command==='audio'&&(key==='asset'&&value!==p.asset||key==='action'&&value!=='play')){delete next.clipFrom;delete next.clipTo;}
 onChange({...cue,parameters:key==='motion'&&value==='none'?clearSimplePerformanceMotion(next):next});
};
 const number=(key:string,label:string,min:number,max:number,step:number=1,time=false)=><label key={key}>{label}<input aria-label={`演出动作${label}`} type='number' min={min} max={max} step={step} value={p[key]===undefined?'':time?performanceTime(p[key]):p[key]} onChange={e=>set(key,e.target.value===''?'':time?`${e.target.value}ms`:e.target.value)}/></label>;
 const select=(key:string,label:string,options:readonly (readonly [string,string])[])=><label key={key}>{label}<select aria-label={`演出动作${label}`} value={p[key]??''} onChange={e=>set(key,e.target.value)}>{!options.some(([v])=>v===(p[key]??''))&&<option value={p[key]??''}>{p[key]??'未设置'}</option>}{options.map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>;
 function portraitComposition() {
   if (p.action === "hide") return null;
   const locations = [["25", "左侧"], ["50", "中央"], ["75", "右侧"]] as const;
   const moving = p.action === "move";
   const xPosition = p.x ?? (p.position === "left" ? 20 : p.position === "right" ? 80 : moving ? undefined : 50);
   return <div className="portrait-composition">
     <div role="group" aria-label="人物快捷站位">{locations.map(([x, label]) => <button key={x} type="button"
       aria-pressed={Number(xPosition) === Number(x)} onClick={() => set("x", x)}>{label}</button>)}</div>
     <label>立绘朝向<select aria-label="演出动作立绘朝向" value={p.facing ?? (moving ? "" : "original")}
       onChange={event => set("facing", event.target.value)}>
       {moving && <option value="">沿用人物朝向</option>}
       <option value="original">原图朝向</option><option value="mirror">水平翻转</option>
     </select></label>
   </div>;
 }
 const assets=project.assets.assets.filter(a=>cue.command==='background'?a.kind==='background'||a.kind==='cg':cue.command==='show'?a.kind==='character':a.kind==='audio');
 return <section className='performance-fields' aria-label='选中动作参数'><h3>{performanceLabel(cue,project)}</h3>{objects&&<PerformanceObjectPicker cue={cue} context={objects} project={project} onChange={onChange}/>}{['background','show','audio'].includes(cue.command)&&<label>素材<select aria-label='演出动作素材' value={p.asset??''} onChange={e=>set('asset',e.target.value)}><option value=''>选择素材</option>{assets.map(a=><option key={String(a.assetId??a.id)} value={String(a.assetId??a.id)}>{String(a.displayName??a.assetId??a.id)}</option>)}</select></label>}
 {cue.command==='background'&&<>{select('backgroundFit','图片填充',[['auto','跟随游戏布局'],['cover','铺满画面'],['contain','完整显示']])}{p.backgroundFit!=='contain'&&number('backgroundFocusX','横向取景（0 左 · 50 中 · 100 右）',0,100)}{select('transition','转场',[['fade','淡入淡出'],['dissolve','溶解'],['slide','滑动'],['wipe','方向揭幕'],['iris','圆形展开']])}{number('duration','转场时长（ms）',0,30000,1,true)}</>}
 {cue.command==='show'&&<>{select('action','人物操作',[['show','显示／更换人物'],['move','移动人物'],['hide','人物退场']])}{portraitComposition()}{!objects&&<label>人物位置槽<input aria-label='演出动作人物位置槽' maxLength={60} value={p.slot??'primary'} onChange={e=>set('slot',e.target.value)}/></label>}<div className='performance-grid'>{number('x','横向位置（%）',0,100,.1)}{number('y','纵向位置（%）',0,100,.1)}{number('scale','人物大小',.1,3,.01)}{number('rotation','人物旋转（°）',-180,180,.1)}</div>{select('motion','人物效果',[['none','无动作'],['fade-in','淡入'],['rise-in','升起入场'],['fade-out','淡出'],['nod','点头'],['shake','摇动'],['pulse','轻弹'],['breathe','呼吸'],['sway','轻摆'],['float','漂浮']])}{number('motionDuration','动作时长（ms）',100,30000,1,true)}{number('motionStrength','动作强度',0,3,.1)}{select('motionLoop','循环',[['','使用原设置'],['false','只播放一轮'],['true','持续循环']])}</>}
 {cue.command==='camera'&&!effect&&<>{select('action','镜头操作',[['move','移动／缩放'],['reset','恢复镜头']])}{p.action!=='reset'&&<div className='performance-grid'>{number('x','镜头横移（%）',-100,100,.1)}{number('y','镜头纵移（%）',-100,100,.1)}{number('zoom','镜头缩放',.5,3,.01)}{number('rotation','镜头旋转（°）',-30,30,.1)}</div>}{number('duration','运镜时长（ms）',0,30000,1,true)}{select('easing','运镜节奏',[['linear','匀速'],['ease-in','逐渐加速'],['ease-out','逐渐减速'],['ease-in-out','柔和启停']])}</>}
 {effect&&<><label>效果起点<select aria-label='演出动作舞台效果起点' value='' onChange={e=>{const starter=STAGE_EFFECT_STARTERS.find(s=>s.settings.kind===e.target.value);if(starter)onChange({...cue,parameters:stageEffectParameters({...starter.settings,layer:Number(p.effectLayer??1) as 1|2|3|4})});}}><option value=''>选择后继续调节</option>{STAGE_EFFECT_STARTERS.map(s=><option key={s.settings.kind} value={s.settings.kind}>{s.icon} {s.name}</option>)}</select></label>{!objects&&number('effectLayer','效果图层',1,4)}{number('effectOpacity','效果不透明度（%）',0,100)}<label>效果颜色<input aria-label='演出动作效果颜色' type='color' value={p.effectColor??'#ffffff'} onChange={e=>set('effectColor',e.target.value)}/></label>{number('effectDuration','效果周期（ms）',100,30000,1,true)}<div className='performance-grid'>{number('effectFadeIn','效果淡入（ms）',0,30000,1,true)}{number('effectFadeOut','效果淡出（ms）',0,30000,1,true)}{number('effectDelay','效果内部延迟（ms）',0,30000,1,true)}{number('effectAmount','粒子数量',1,120)}</div><small>有限效果的淡入与淡出之和不能超过一轮时长。淡入淡出留空时沿用原设置。</small>{select('effectEnabled','效果开关',[['true','开启本图层'],['false','停止本图层']])}{select('effectLoop','效果循环',[['false','一轮结束'],['true','保持循环']])}</>}
 {cue.command==='textbox'&&<>{select('motion','文字效果',[['text-rise','文字浮现'],['text-ink','墨迹浮现'],['none','停止文字动效']])}{number('motionDuration','文字动效时长（ms）',100,30000,1,true)}{number('motionStrength','文字动效强度',0,3,.1)}</>}
 {cue.command==='audio'&&(feedbackAudio ? <>
 {select('bus','声音类别',[['sfx','音效'],['ui','提示音']])}{number('volume','音量',0,1,.01)}
 {number('fade','声音淡入（ms）',0,30000,1,true)}
 <div className='performance-grid'>{number('clipFrom','片段起点（ms）',0,86400000,1,true)}{number('clipTo','片段终点（ms）',1,86400000,1,true)}</div>
 <small>两个片段时间均留空时播放整段。每次结算播放一次。</small>
 </> : <>{select('action','声音操作',[['play','播放'],['stop','停止'],['pause','暂停'],['resume','继续']])}{select('bus','声音类别',[['bgm','背景音乐'],['sfx','音效'],['voice','配音'],['ambient','环境声'],['ui','提示音']])}{number('volume','音量',0,1,.01)}{number('fade','声音渐变（ms）',0,30000,1,true)}{select('loop','声音循环',[['false','不循环'],['true','循环']])}<small>编辑预览始终静音；正式游戏使用这里的声音设置。声音长度不作为等待依据。</small></>)}
 <details><summary>查看保留的高级效果参数</summary><p>借用原动作时保留路径、曲线、各阶段及逐轴细节；这里只修改上方字段。通过下方完整效果编辑器可继续调整路径、曲线与阶段，再返回本段统一应用。</p><code>{Object.entries(p).map(([k,v])=>`${k}=${v}`).join(' ')}</code></details></section>;
}
