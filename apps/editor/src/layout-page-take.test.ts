import {expect,it} from 'vitest';
import {defaultWebLayoutContainerSettings,readWebPlayerAppearance,webPlayerSkinReferences} from '@world-studio/project-domain';
import {layoutGroupBundleFixture} from './layout-group-bundle.fixture';
import {inspectPageTake,preparePageTake,type PageTake} from './layout-page-take';
import {defaultSkinChoices} from './player-skin-bundle';

async function fixture(){
  const {bundle,target,page,png}=await layoutGroupBundleFixture();
  const group={...bundle.group,containers:[{
    id:'container_1',enabled:true,name:'工具栏',desktop:defaultWebLayoutContainerSettings(),mobile:null,
    members:bundle.group.components.map(row=>({id:row.id,width:null,height:null,align:'inherit' as const})),
  }]};
  const take:PageTake={surface:'title',variables:{},assets:defaultSkinChoices(bundle,target),members:{
    layout_1:{mode:'skip',target:'',action:'',navigation:''},
    layout_2:{mode:'style',target:'layout_target_2',action:'',navigation:''},
    layout_3:{mode:'insert',target:'',action:'',navigation:''},
  }};
  return {take,bundle:{...bundle,group},target,page,png};
}
it('locates only active dependencies and imports a pruned container without leaking the source library or its font',async()=>{
  const {take,bundle,target,page}=await fixture();
  const before=JSON.stringify(target);
  expect(inspectPageTake(bundle,target,{...take,assets:{}}).problems.map(p=>p.source.id)).toEqual(['layout_2','layout_3']);
  expect(inspectPageTake(bundle,target,take).problems.map(p=>p.source.id)).toEqual(['layout_3']);
  take.variables.score='target_score';
  const plan=await preparePageTake(bundle,target,take,null);
  expect(plan.inputs).toHaveLength(1);
  const skin=readWebPlayerAppearance(plan.previewProject)!.skin!,title=skin.layout!.title;
  expect(skin.componentGroups??[]).toHaveLength(0);
  expect(title.components).toHaveLength(4);
  const original=page.components[1]!,updated=title.components[1]!;
  expect({...updated,appearance:original.appearance}).toEqual(original);
  expect(updated.appearance?.normal?.imageAssetId).toBe(plan.inputs[0]!.assetId);
  expect(title.components[3]!.meter?.variableId).toBe('target_score');
  expect(title.containers![0]!.members.map(m=>m.id)).toEqual([title.components[3]!.id]);
  expect(webPlayerSkinReferences(skin)).not.toContain('font');
  expect(JSON.stringify(target)).toBe(before);
});
it('requires explicit navigation for replacements, rejects dangling pages, and keeps local component identities',async()=>{
  const {take,bundle,target}=await fixture();
  take.members.layout_3!.mode='skip';
  take.members.layout_2={mode:'replace',target:'layout_target_2',action:'load',navigation:'page:missing',text:'继续旅途'};
  take.variables.flag='target_flag';
  expect(()=>preparePageTake(bundle,target,take,null)).toThrow(/页面去向/);
  take.members.layout_2.navigation='none';
  const plan=await preparePageTake(bundle,target,take,null);
  const button=plan.appearance.skin!.layout!.title.components[1]!;
  expect(button.navigation).toBeUndefined();
  expect(button).toMatchObject({id:'layout_target_2',action:'load',text:'继续旅途',interaction:{operations:[{variableId:'target_flag'}]}});
  expect(plan.appearance.skin!.layout!.title.containers![0]!.members[0]!.id).toBe(button.id);
});

it('reports the member with a missing image and accepts a replacement without pulling in skipped resources',async()=>{
  const {take,bundle,target,png}=await fixture();
  take.members.layout_3!.mode='skip';
  const missing={...bundle,blobs:new Map()};
  const {problems}=inspectPageTake(missing,target,take);
  expect(problems.map(row=>row.source.id)).toEqual(['layout_2']);
  expect(problems[0]?.issues.join('')).toContain('手札图片');
  take.assets={frame:{mode:'file',name:'替代图片.png',bytes:png,mimeType:'image/png'}};
  const plan=await preparePageTake(missing,target,take,null);
  expect(plan.inputs).toHaveLength(1);
  expect(webPlayerSkinReferences(plan.appearance.skin!)).toEqual([plan.inputs[0]!.assetId]);
});
