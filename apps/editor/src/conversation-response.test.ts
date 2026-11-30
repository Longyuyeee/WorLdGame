import {expect,it} from 'vitest';
import {builtinConversationMotions,captureConversationMotion,conversationReplyAt,conversationTypingText,defaultConversationMotion,exportConversationMotion,isConversationMotion,isConversationMotionStage,readConversationMotion,readWebPlayerAppearance,resolveConversationMotion} from '@world-studio/project-domain';
import {conversationMotionBatchFixture} from './conversation-motion-batch.fixture';
import {conversationMotionBatchSample,defaultConversationStageModes,planConversationMotionBatch} from './conversation-motion-batch';

it('keeps four-stage files compatible, resolves optional fields and validates new author parameters',()=>{
 const d=defaultConversationMotion(),legacy={arrival:{delayMs:1,typingMs:2,gapMs:3},bubble:d.bubble,reply:{effect:'none' as const,durationMs:250,distance:12,direction:'up' as const,easing:'ease-out' as const,staggerMs:90},avatar:d.avatar};
 expect(isConversationMotion(legacy)).toBe(true);const preset=captureConversationMotion([],'旧版四阶段',legacy)[0]!;expect(readConversationMotion(exportConversationMotion(preset))).toEqual(preset);
 const result=resolveConversationMotion(legacy);expect(result.exit.effect).toBe('none');expect(result.feedback.effect).toBe('none');expect(result.reply.delayMs).toBe(0);expect(conversationTypingText(result.arrival,'夏禾')).toBe('夏禾正在输入');
 expect(conversationReplyAt(100,0,{...d.reply,delayMs:450})).toBe(550);expect(conversationReplyAt(100,2,{...d.reply,delayMs:450,staggerMs:80})).toBe(710);
 expect(isConversationMotionStage('reply',{...d.reply,delayMs:5001})).toBe(false);expect(isConversationMotionStage('arrival',{...d.arrival,typingText:''})).toBe(false);expect(isConversationMotionStage('feedback',{...d.feedback,color:'url(bad)'})).toBe(false);expect(isConversationMotionStage('exit',{...d.exit,retainHistory:'yes'})).toBe(false);
 expect(conversationTypingText({...d.arrival,typingText:'{name}正在整理笔记'},'<向导>')).toBe('<向导>正在整理笔记');expect(isConversationMotion(builtinConversationMotions()[4]!.motion)).toBe(true);
});

it('applies new stages only to eligible targets and supplies an isolated exit trigger for message-only samples',()=>{
 const f=conversationMotionBatchFixture(),d=defaultConversationMotion(),template={...d,feedback:{...d.feedback,effect:'glow' as const,durationMs:350},exit:{...d.exit,effect:'slide' as const,retainHistory:false}},refs=[{nodeId:'chat_1',kind:'message' as const,id:'message_2'},{nodeId:'chat_1',kind:'reply' as const,id:'reply_1'}],p=planConversationMotionBatch(f.conversation,refs,{...defaultConversationStageModes(),exit:'replace',feedback:'replace'},template);
 expect(p.stageCounts).toMatchObject({exit:2,feedback:1});expect(p.conversation.nodes[0]!.messages[1]!.motion!.feedback).toBeUndefined();expect(p.conversation.nodes[0]!.messages[1]!.motion!.exit).toEqual(template.exit);expect(p.conversation.nodes[0]!.replies[0]!.effects).toEqual(f.conversation.nodes[0]!.replies[0]!.effects);
 const sample=conversationMotionBatchSample(f.project,f.origin,p.conversation,[refs[0]!],{mode:'selection',nodeId:'chat_1',page:0,picking:false,responsePreview:true});
 const c=readWebPlayerAppearance(sample.project)!.skin!.layout!.pages!.find(p=>p.id===f.origin.pageId)!.lists!.find(l=>l.id===f.origin.listId)!.items.find(i=>i.button.id===f.origin.itemId)!.conversation!;expect(c.nodes[0]!.replies[0]!.label).toBe('预览消息退场');expect(c.nodes[0]!.replies[0]!.effects).toEqual([]);expect(sample.mapping).toHaveLength(1);expect(sample.mapping[0]!.authored).toEqual(refs[0]);
 const reset=planConversationMotionBatch(p.conversation,refs,{...defaultConversationStageModes(),exit:'inherit',feedback:'inherit'},template);expect(reset.conversation).toEqual(f.conversation);
});
