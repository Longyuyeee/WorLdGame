import {applyWebPlayerAppearance,builtinConversationMotions} from '@world-studio/project-domain';
import {conversationLibraryFixture} from './conversation-library.fixture';
export function conversationMotionBatchFixture() {
 const f=conversationLibraryFixture(false),motion=builtinConversationMotions()[1]!.motion,conversation={...f.conversation,motion,nodes:f.conversation.nodes.map((node,i)=>i?node:{...node,messages:node.messages.map((message,j)=>j?{...message,motion:{arrival:{delayMs:200,typingMs:900,gapMs:160},bubble:{...motion.bubble,effect:'pop' as const,durationMs:500},avatar:{effect:'shake' as const,durationMs:400,strength:9}}}:message),replies:node.replies.map((reply,j)=>j?reply:{...reply,motion:{reply:{...motion.reply,effect:'slide' as const,durationMs:333,staggerMs:75}}})})},appearance={...f.appearance,skin:{...f.appearance.skin,layout:{...f.appearance.skin.layout!,pages:f.appearance.skin.layout!.pages!.map((p,i)=>i?p:{...p,lists:p.lists!.map(list=>({...list,items:list.items.map((item,i)=>i?item:{...item,conversation})}))})}}};
 return {...f,conversation,appearance,project:applyWebPlayerAppearance(f.project,appearance)};
}
