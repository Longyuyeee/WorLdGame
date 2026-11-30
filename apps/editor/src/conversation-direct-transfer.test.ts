import {expect,it} from 'vitest';
import {applyWebPlayerAppearance,loadProject,saveProject,readWebPlayerAppearance} from '@world-studio/project-domain';
import {conversationDirectFixture} from './conversation-direct.fixture';
import {duplicateConversationNodes,positionConversationNodes} from './conversation-graph-edit';
import {exportSkinBundle,readSkinBundle} from './player-skin-bundle';
import {captureCustomListComposition} from './custom-list-compositions';
import {exportCompositionBundle,readCompositionBundle} from './custom-composition-bundle';
import {createFormalWebArtifact} from './formal-web-export';
it('preserves manual layout, selected connections and six-stage motion in saved projects, real ZIPs and formal HTML',async()=>{
 const f=conversationDirectFixture(),copy=duplicateConversationNodes(f.conversation,['chat_1','chat_2'],'end'),c=positionConversationNodes(copy.conversation,{chat_4:{x:1200,y:400},chat_5:{x:1560,y:720}}),appearance={...f.appearance,skin:{...f.appearance.skin,layout:{...f.appearance.skin.layout!,pages:f.appearance.skin.layout!.pages!.map((p,i)=>i?p:{...p,lists:p.lists!.map(l=>({...l,items:l.items.map((item,i)=>i?item:{...item,conversation:c})}))})}}},project=loadProject(saveProject(applyWebPlayerAppearance(f.project,appearance))),reader={read:async()=>null},skin=await readSkinBundle(await exportSkinBundle(project,appearance,'自由布局',reader,'',false)),composition=captureCustomListComposition([],appearance.skin.layout.pages,f.origin.pageId,f.origin.listId,project.variables.variables,'多段组合',true,undefined,project)[0]!,bundle=await readCompositionBundle(await exportCompositionBundle(project,composition,reader,'')),artifact=await createFormalWebArtifact(project,reader,{javascript:'',css:''}),payload=JSON.parse(new DOMParser().parseFromString(artifact.html,'text/html').getElementById('world-project')!.textContent!);
 for(const result of [readWebPlayerAppearance(project)!.skin!.layout!.pages![0]!.lists![0]!.items[0]!.conversation,skin.appearance.skin.layout!.pages![0]!.lists![0]!.items[0]!.conversation,bundle.composition.pages[0]!.lists![0]!.items[0]!.conversation,readWebPlayerAppearance(payload.project)!.skin!.layout!.pages![0]!.lists![0]!.items[0]!.conversation])expect(result).toEqual(c);
});
