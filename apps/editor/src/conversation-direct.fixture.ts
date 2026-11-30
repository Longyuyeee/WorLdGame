import {applyWebPlayerAppearance,builtinConversationMotions} from '@world-studio/project-domain';
import {conversationMotionBatchFixture} from './conversation-motion-batch.fixture';
export function conversationDirectFixture(){
 const f=conversationMotionBatchFixture(),conversation={...f.conversation,motion:builtinConversationMotions()[4]!.motion},appearance={...f.appearance,skin:{...f.appearance.skin,layout:{...f.appearance.skin.layout!,pages:f.appearance.skin.layout!.pages!.map((p,i)=>i?p:{...p,lists:p.lists!.map(l=>({...l,items:l.items.map((item,i)=>i?item:{...item,conversation})}))})}}};
 return {...f,conversation,appearance,project:applyWebPlayerAppearance(f.project,appearance)};
}
