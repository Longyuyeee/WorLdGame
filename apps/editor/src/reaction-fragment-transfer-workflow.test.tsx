import {useState} from "react";
import {fireEvent,render,screen} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {readStoryMotion,storyMotionReactionSteps,type StoryMotion} from "@world-studio/story-language";
import {CharacterReactionSequence} from "./CharacterReactionSequence";
import {ReactionFragmentLibraryContext} from "./ReactionFragmentLibraryContext";
import {extractCharacterMotionFragment} from "./character-motion-fragments";
import {ReactionFragmentTransferPanel} from "./ReactionFragmentTransferPanel";
const target=readStoryMotion("show","show",{motion:"none",motionReaction:"nod",motionReactionDuration:"700ms",motionReaction2:"pulse",motionReaction2Duration:"600ms",motionReaction2Delay:"300ms"})!;
const source=extractCharacterMotionFragment(readStoryMotion("show","show",{motion:"none",motionReaction:"shake",motionReactionDuration:"250ms",motionReactionRepeat:"2",motionReactionRotation:"12",motionReactionOffsetX:"8",motionReactionOffsetY:"0",motionReactionScale:"1",motionReaction2:"nod",motionReaction2Duration:"450ms",motionReaction2Delay:"120ms"})!,"reaction","常用应答");
const press=(name:string)=>fireEvent.click(screen.getByRole("button",{name})),field=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
it("previews without adoption, invalidates on edit, saves selected source clips, and adopts insertion as one undoable edit",()=>{
 const preview=vi.fn(),save=vi.fn();let current:StoryMotion=target;
 function Host(){const [motion,setMotion]=useState(target);current=motion;return <ReactionFragmentLibraryContext.Provider value={{items:[source],error:"",save}}><CharacterReactionSequence motion={motion} onChange={setMotion} onCandidatePreview={preview}/></ReactionFragmentLibraryContext.Provider>;}
 render(<Host/>);press("片段拼接");fireEvent.click(screen.getByLabelText("拼接来源第2段"));press("选好来源，设置接收位置 →");field("拼接前间隔","100");field("拼接后间隔","250");press("查看拼接结果 →");press("静音试看拼接结果");expect(storyMotionReactionSteps(preview.mock.lastCall![0])).toHaveLength(4);expect(current).toBe(target);
 press("2 放到哪里");field("拼接前间隔","150");expect(preview).toHaveBeenLastCalledWith(null);expect(current).toBe(target);
 press("1 挑来源");fireEvent.click(screen.getByText("把所选来源段另存为片段"));field("所选子段新片段名称","双段应答");press("保存所选子段片段");expect(save).toHaveBeenCalledOnce();expect(storyMotionReactionSteps(save.mock.lastCall![0].motion)).toHaveLength(2);expect(current).toBe(target);
 press("3 对照采用");press("采用到反应草稿");expect(storyMotionReactionSteps(current).map(s=>[s.clip.kind,s.delay])).toEqual([["nod",0],["shake",150],["nod",120],["pulse",250]]);press("撤销反应编辑");expect(current).toEqual(target);press("重做反应编辑");expect(storyMotionReactionSteps(current)).toHaveLength(4);
});
it("supports range replacement and one-to-many partial borrowing without changing unselected rhythm or gaps",()=>{
 const adopt=vi.fn();render(<ReactionFragmentLibraryContext.Provider value={{items:[source],error:"",save:vi.fn()}}><ReactionFragmentTransferPanel motion={target} selected={1} onAdopt={adopt}/></ReactionFragmentLibraryContext.Provider>);
 press("2 放到哪里");field("反应片段拼接方式","replace");field("反应片段接收位置","0");field("反应片段替换段数","2");press("查看拼接结果 →");press("采用到反应草稿");expect(storyMotionReactionSteps(adopt.mock.lastCall![0]).map(s=>s.clip.kind)).toEqual(["shake"]);
 press("2 放到哪里");field("反应片段拼接方式","borrow");fireEvent.click(screen.getByLabelText("拼接接收第1段"));field("跨片段取用内容","parts");press("查看拼接结果 →");press("采用到反应草稿");const steps=storyMotionReactionSteps(adopt.mock.lastCall![0]);expect(steps.map(s=>[s.clip.kind,s.clip.duration,s.delay])).toEqual([["nod",700,0],["pulse",600,300]]);expect(steps.map(s=>s.clip.shape!.rotation)).toEqual([12,12]);
});
it("ends temporary previews when leaving the panel or the source library changes",()=>{
 const preview=vi.fn(),props={motion:target,selected:0,onAdopt:vi.fn(),onPreview:preview},save=vi.fn();
 const host=(duration:number)=><ReactionFragmentLibraryContext.Provider value={{items:[{...source,motion:{...source.motion,composition:{...source.motion.composition!,reaction:{...source.motion.composition!.reaction!,duration}}}}],error:"",save}}><ReactionFragmentTransferPanel {...props}/></ReactionFragmentLibraryContext.Provider>;
 const view=render(host(250));press("3 对照采用");press("静音试看所选来源段");expect(preview.mock.lastCall![0]).not.toBeNull();view.rerender(host(500));expect(preview).toHaveBeenLastCalledWith(null);press("静音试看拼接结果");view.unmount();expect(preview).toHaveBeenLastCalledWith(null);
});
