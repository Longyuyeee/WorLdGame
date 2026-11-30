import {applyWebPlayerAppearance,readWebPlayerAppearance,webLayoutVariableValues,type WebReadingEventSource} from '@world-studio/project-domain';
import {conditionalJointFixture} from './conditional-joint.fixture';
import {planContactsStart} from './custom-contacts-edit';
import {planConversationStart} from './custom-conversation-edit';
import {readingEventSources} from './reading-event-source-edit';
export function interactionPerformanceFixture(){
 const f=conditionalJointFixture(),appearance=readWebPlayerAppearance(f.library)!,contacts=planContactsStart(f.library,{...appearance,skin:appearance.skin!},{name:'我的旅伴',affinity:25,theme:'teal',entry:'reading'}),page=contacts.appearance.skin.layout!.pages![0]!,list=page.lists![0]!,origin={pageId:page.id,listId:list.id,itemId:list.items[0]!.button.id},chat=planConversationStart(contacts.preview,contacts.appearance,origin,{name:'旅伴会话',theme:'teal'}),sources=readingEventSources(chat.appearance.skin).map(row=>row.source),source=sources.find(row=>row.kind==='contact')!,reply=sources.find(row=>row.kind==='reply')!;
 const rule={...f.rule,name:'互动带出镜头与暖读',event:source,when:null},skin={...chat.appearance.skin,readingEvents:[rule]},project=applyWebPlayerAppearance(chat.preview,{...chat.appearance,skin});
 return {...f,project,skin,rule,source,reply,origin,values:webLayoutVariableValues(project.variables.variables),item:skin.layout!.pages![0]!.lists![0]!.items[0]!,withSource:(event:WebReadingEventSource)=>applyWebPlayerAppearance(project,{...chat.appearance,skin:{...skin,readingEvents:[{...rule,event}]}})};
}
