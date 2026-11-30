import {useState} from "react";
import {fireEvent,render,screen} from "@testing-library/react";
import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {readStoryMotion} from "@world-studio/story-language";
import {GroupTimingTimeline} from "./GroupTimingTimeline";
import {applyGroupPerformanceTiming,DEFAULT_GROUP_TIMING,groupTimingTracks,type GroupActorTimings} from "./character-group-timing";
import {DEFAULT_CHARACTER_PLACEMENT} from "./character-placement";
const modes={entrance:"replace",idle:"replace",reaction:"replace",exit:"keep"} as const;
const motion={...readStoryMotion("show","show",{motion:"float",motionDuration:"2000ms",motionLoop:"true",motionEnter:"fade-in",motionEnterDuration:"500ms",motionEnterDelay:"100ms",motionSequence:"after-entry",motionReaction:"shake",motionReactionDuration:"400ms",motionReactionDelay:"100ms"})!,handoff:"phases" as const,phaseModes:modes};
const source={motion,modes,rank:0},actors=[{slot:"a",assetId:"art",label:"小夏",z:1,geometry:DEFAULT_CHARACTER_PLACEMENT}];
beforeEach(()=>vi.stubGlobal("PointerEvent",class extends MouseEvent {pointerId:number;constructor(type:string,init:PointerEventInit={}){super(type,init);this.pointerId=init.pointerId ?? 1;}}));afterEach(()=>vi.unstubAllGlobals());
function host(){const changes=vi.fn();function Host(){const [personal,setPersonal]=useState<GroupActorTimings>({});const tracks=groupTimingTracks(applyGroupPerformanceTiming(motion,modes,DEFAULT_GROUP_TIMING,0,personal.a),modes);return <GroupTimingTimeline actors={actors} results={[{slot:"a",tracks,timingSource:source}]} shared={DEFAULT_GROUP_TIMING} personal={personal} onPersonal={(slot,value,preview)=>{changes(value,preview ?? false);setPersonal(value?{[slot]:value}:{});}}/>;}render(<Host/>);return changes;}
const slider=(name:string)=>screen.getByRole("slider",{name});
function begin(button:HTMLElement){const rail=button.closest(".group-timeline-rail")!;vi.spyOn(rail,"getBoundingClientRect").mockReturnValue({width:3000} as DOMRect);Object.defineProperty(button,"setPointerCapture",{configurable:true,value:vi.fn()});fireEvent.pointerDown(button,{button:0,pointerId:1,clientX:100});}
it("keeps pointer previews local, records a whole gesture for undo/redo, and cancels exactly on Escape",()=>{
 const changes=host(),bar=slider("移动a人物反应轨道");begin(bar);fireEvent.pointerMove(bar,{pointerId:1,clientX:300});expect(bar).toHaveAttribute("aria-valuenow","900");expect(changes.mock.lastCall![1]).toBe(true);fireEvent.pointerUp(bar,{pointerId:1,clientX:300});expect(changes.mock.lastCall![0]).toMatchObject({phases:{reaction:{offset:200}}});expect(changes.mock.lastCall![1]).toBe(false);fireEvent.click(screen.getByRole("button",{name:"撤销轨道调整"}));expect(bar).toHaveAttribute("aria-valuenow","700");fireEvent.click(screen.getByRole("button",{name:"重做轨道调整"}));expect(bar).toHaveAttribute("aria-valuenow","900");
 begin(bar);fireEvent.pointerMove(bar,{pointerId:1,clientX:400});fireEvent.keyDown(bar,{key:"Escape"});expect(bar).toHaveAttribute("aria-valuenow","900");expect(screen.getByRole("status")).toHaveTextContent("已取消");
});
it("resizes using the native speed, supports keyboard changes, and rolls back an invalid release",()=>{
 const changes=host(),edge=slider("调整a持续表现时长");begin(edge);fireEvent.pointerUp(edge,{pointerId:1,clientX:-900});expect(edge).toHaveAttribute("aria-valuenow","1000");expect(changes.mock.lastCall![0]).toMatchObject({phases:{idle:{speed:200}}});
 const bar=slider("移动a人物反应轨道");fireEvent.keyDown(bar,{key:"ArrowRight",shiftKey:true});expect(bar).toHaveAttribute("aria-valuenow","800");const before=JSON.stringify(changes.mock.lastCall![0]);begin(bar);fireEvent.pointerMove(bar,{pointerId:1,clientX:200});fireEvent.pointerUp(bar,{pointerId:1,clientX:-10000});expect(JSON.stringify(changes.mock.lastCall![0])).toBe(before);expect(bar).toHaveAttribute("aria-valuenow","800");expect(screen.getByRole("alert")).toBeInTheDocument();
});
it("disables phases outside the shared selection and restores a preview on pointer cancellation",()=>{
 const changes=host(),bar=slider("移动a入场轨道");begin(bar);fireEvent.pointerMove(bar,{pointerId:1,clientX:200});expect(bar).toHaveAttribute("aria-valuenow","200");expect(changes.mock.lastCall![0]).toMatchObject({phases:{entrance:{offset:100},idle:{offset:100},reaction:{offset:100}}});fireEvent.pointerCancel(bar,{pointerId:1});expect(changes.mock.lastCall![0]).toBeUndefined();expect(changes.mock.lastCall![1]).toBe(true);expect(bar).toHaveAttribute("aria-valuenow","100");
 expect(screen.queryByRole("slider",{name:"移动a退场轨道"})).not.toBeInTheDocument();
});
it("holds the time scale during a long gesture and expands it after release to keep the clip visible",()=>{
 host();const bar=slider("移动a人物反应轨道");begin(bar);fireEvent.pointerMove(bar,{pointerId:1,clientX:3300});expect(bar).toHaveAttribute("aria-valuenow","3900");expect(screen.getByText("3000ms")).toBeInTheDocument();fireEvent.pointerUp(bar,{pointerId:1,clientX:3300});expect(bar).toHaveAttribute("aria-valuenow","3900");expect(screen.getByText("4500ms")).toBeInTheDocument();
});
