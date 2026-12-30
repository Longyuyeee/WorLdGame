import {
  captureWebLayoutContainers, hasWebCredits, readWebCredits, defaultWebPageLayout, defaultWebPlayerSkin, readWebPlayerAppearance,
  webLayoutActions, webLayoutContainerOwner, webPlayerSkinReferences,
  type CanonicalProject, type WebLayoutComponent, type WebLayoutComponentGroup, type WebLayoutSurface,
} from '@world-studio/project-domain';
import { emptyLayoutGroupPlan, LAYOUT_GROUP_SCOPES, type LayoutGroupScope } from './layout-component-groups';
import { layoutGroupVariableChoiceError, prepareLayoutGroupImport, type LayoutGroupBundle } from './layout-group-bundle';
import { layoutVariableReferences } from './layout-interaction-reuse';
import type { AssetLibraryReader } from './asset-library-card';
import { skinAssetCandidates, type SkinAssetChoice } from './player-skin-bundle';

export const takeLabels = { insert:'新增', replace:'替换', style:'仅取样式', skip:'跳过' };
type TakeMode = keyof typeof takeLabels;
export interface TakeMember { text?:string; mode:TakeMode; target:string; action:string; navigation:string }
export interface PageTake {
  surface:WebLayoutSurface;
  customPageId?:string|undefined;
  boundActionIds?:readonly string[]|undefined;
  members:Record<string,TakeMember>;
  variables:Record<string,string>;
  assets:Readonly<Record<string,SkinAssetChoice>>;
}

// Only project the fields that will be read. Never import resources for omitted content.
function projectMember(row:WebLayoutComponent,mode:TakeMode):WebLayoutComponent {
  const {itemCommandIds, itemCommandOnly, choiceBindings, choiceBindingsOnly, ...portable}=row;
  if(mode!=='style')return portable;
  const {textBinding,conditions,interaction,navigation,motion,...visual}=portable;
  return {...visual,assetId:'',...(row.meter?{meter:{...row.meter,variableId:''}}:{})};
}

export function inspectPageTake(bundle:LayoutGroupBundle,project:CanonicalProject,take:PageTake){
  const layout=readWebPlayerAppearance(project)?.skin?.layout;
  const pages=layout?.pages??[],custom=pages.find(p=>p.id===take.customPageId);
  const page=custom?.layout??layout?.[take.surface]??defaultWebPageLayout(take.surface);
  const allowed=webLayoutActions(take.surface),group=bundle.group;
  const rows=group.components.map(source=>{
    const choice=take.members[source.id]!;
    const {mode,action,navigation}=choice;
    const target=page.components.find(r=>r.id===choice.target&&r.kind===source.kind);
    const projected=projectMember(source,mode);
    const member=mode!=='style'&&source.kind==='button'&&choice.text!==undefined?{...projected,text:choice.text.trim()}:projected;
    const refs=layoutVariableReferences(member);
    const variables=bundle.variableReferences.filter(ref=>refs.some(r=>r.id===ref.id));
    const single={id:group.id,name:group.name,surface:group.surface,components:[member]};
    const ids=webPlayerSkinReferences({...defaultWebPlayerSkin(),componentGroups:[single]});
    const assets=bundle.assets.filter(a=>ids.includes(a.assetId));
    const issues:string[]=[];
    if(mode==='replace'||mode==='style'){
      if(!target)issues.push('请选择同类目标。');
      else if(mode==='replace'){
        if(take.boundActionIds?.includes(target.id))issues.push('目标绑定了详情动作，请仅取样式或换一个目标。');
        if(target.locked||webLayoutContainerOwner(page,target.id,false))issues.push('目标已锁定或已有容器，请仅取样式或换一个目标。');
      }
    }
    if(mode!=='style'&&source.kind==='button'){
      if(!member.text||member.text.length>48)issues.push('按钮文字需要 1 至 48 个字。');
      if(!allowed.some(a=>a===action))issues.push('请选择本页支持的动作。');
      if(navigation==='back'&&!custom)issues.push('本页不能返回上一级，请重选去向。');
      if(navigation!=='none'&&navigation!=='back'&&!pages.some(p=>p.id!==custom?.id&&p.layout.enabled&&'page:'+p.id===navigation))
        issues.push('请重新指定页面去向。');
      if(navigation==='none'&&action==='credits'&&!hasWebCredits(readWebCredits(project)))
        issues.push('本作暂无制作名单，请更换动作或指定页面。');
    }
    for(const ref of variables){
      if(layoutGroupVariableChoiceError([ref],project.variables.variables,take.variables))issues.push('请对应变量「'+ref.name+'」。');
    }
    for(const asset of assets){
      const c=take.assets[asset.assetId];
      if(!c||(c.mode==='package'&&!bundle.blobs.has(asset.source.digest))||
         (c.mode==='existing'&&!skinAssetCandidates(project,asset).some(r=>(r.assetId??r.id)===c.assetId)))
        issues.push('请对应素材「'+asset.displayName+'」。');
    }
    return {source,choice,target,member,variables,assets,issues:mode==='skip'?[]:issues};
  });
  const active=rows.filter(r=>r.choice.mode!=='skip');
  const linked=active.filter(r=>r.choice.mode!=='insert');
  const variables=bundle.variableReferences.filter(ref=>active.some(r=>r.variables.includes(ref)));
  for(const row of active){
    if(linked.includes(row)&&row.target&&linked.some(other=>other!==row&&other.target===row.target))
      row.issues.push('本页目标已被重复选用。');
    if(row.variables.some(ref=>{
      const id=take.variables[ref.id];
      return id&&id!=='@fallback'&&variables.some(other=>other!==ref&&take.variables[other.id]===id);
    }))row.issues.push('不同来源变量不能共用同一个目标变量。');
  }
  return {page,pages,custom,allowed,rows,active,variables,problems:rows.filter(r=>r.issues.length)};
}

export function preparePageTake(bundle:LayoutGroupBundle,project:CanonicalProject,take:PageTake,reader:AssetLibraryReader|null,signal?:AbortSignal){
  const {page,allowed,active,variables,problems}=inspectPageTake(bundle,project,take);
  if(!active.length)throw Error('请至少取用一个成员。');
  if(problems.length)throw Error(problems[0]!.issues[0]);
  const {containers:original,...base}=bundle.group;
  const containers=captureWebLayoutContainers(bundle.group,active.filter(r=>r.choice.mode!=='style').map(r=>r.source.id));
  const group:WebLayoutComponentGroup={...base,components:active.map(r=>r.member),...(containers.length?{containers}:{})};
  const mapping:Record<string,string>={},actions:Record<string,string>={},navigation:Record<string,string>={};
  const memberScopes:Record<string,LayoutGroupScope[]>={};
  for(const {source,choice} of active){
    mapping[source.id]=choice.target;
    actions[source.id]=choice.mode==='style'?allowed[0]!:choice.action;
    navigation[source.id]=choice.mode==='style'?'none':choice.navigation;
    if(choice.mode==='style')memberScopes[source.id]=['appearance'];
  }
  return prepareLayoutGroupImport({...bundle,group,variableReferences:variables},project,take.assets,reader,{
    name:group.name, pageOnly:true, sameName:'copy',purpose:'apply',surface:take.surface,
    customPageId:take.customPageId,boundActionIds:take.boundActionIds,
    variables:take.variables,actions,navigation,
    placement:{...emptyLayoutGroupPlan(group,page),mode:'replace',mapping,replaceMissing:true,
      scopes:Object.keys(LAYOUT_GROUP_SCOPES) as LayoutGroupScope[],memberScopes,
      insertIds:active.filter(r=>r.choice.mode==='insert').map(r=>r.source.id)},
  },signal);
}
