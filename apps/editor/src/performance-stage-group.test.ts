import {expect,it} from 'vitest';
import {compileProject} from '@world-studio/project-compiler';
import {loadProject,saveProject} from '@world-studio/project-domain';
import {performanceStageGroupFixture} from './performance-stage-group.fixture';
import {addPerformanceStageGroupActions,editPerformanceStageGroup,performanceStageGroupStart} from './performance-stage-group';
import {performanceStageFrame} from './performance-stage-edit';
import {readPerformancePresets,writePerformancePresets} from './performance-arrangement';
import {moveArrangement} from './character-arrangement';
import {reuseArrangementFields} from './character-arrangement-transform';
const setup=()=>{const f=performanceStageGroupFixture();return {...f,work:performanceStageGroupStart(f.project,f.scene.statements,'line',f.arrangement,f.cueId)};};
it('freezes visible positions and their exact actions, excluding future and later same-time actions',()=>{
 const f=setup();expect(f.work.bindings).toEqual({left:'first_left',right:'first_right'});expect(f.work.values.left!.x).toBe(30);expect(f.work.values.right!.x).toBe(70);expect(f.work.values.center!.x).toBe(50);expect(performanceStageFrame(f.project,f.scene.statements,'line',f.work.draft,f.work.cueId).stage.camera!.zoom).toBe(1.2);expect(f.arrangement.cues).toHaveLength(5);
});
it('commits a group gesture to only the bound actions, preserving timing, expressions, effects, later actions and inherited fields',()=>{
 const f=setup(),next=editPerformanceStageGroup(f.work,moveArrangement(f.work.values,['left','right'],5,-3),['left','right'],[]);expect(next.draft.cues[1]!.parameters).toEqual({...f.arrangement.cues[1]!.parameters,x:'35',y:'89'});expect(next.draft.cues[2]!.parameters).toEqual({...f.arrangement.cues[2]!.parameters,x:'75',y:'92'});expect(next.draft.cues[4]).toEqual(f.arrangement.cues[4]);expect(next.draft.cues.map(c=>c.at)).toEqual(f.arrangement.cues.map(c=>c.at));expect(next.draft.cues[1]!.parameters.anchorX).toBeUndefined();expect(f.work.values.left!.x).toBe(30);
});
it('ignores locked and unselected candidates and refuses invalid group members atomically',()=>{
 const f=setup(),candidate=Object.fromEntries(Object.entries(f.work.values).map(([s,p])=>[s,{...p,x:p.x+5}])),next=editPerformanceStageGroup(f.work,candidate,['left','right'],['right']);expect(next.values.left!.x).toBe(35);expect(next.values.right).toEqual(f.work.values.right);expect(next.values.center).toEqual(f.work.values.center);expect(()=>editPerformanceStageGroup(f.work,{...candidate,right:{...candidate.right!,scale:10}},['left','right'],[])).toThrow('整组修改未采用');expect(f.work.draft).toEqual(f.arrangement);expect(editPerformanceStageGroup(f.work,candidate,['left'],['left'])).toBe(f.work);
});
it('requires explicit reference actions and inserts them immediately after the reference without revealing later same-time actions',()=>{
 const f=setup(),frame=performanceStageFrame(f.project,f.scene.statements,'line',f.work.draft,f.work.cueId);expect(()=>editPerformanceStageGroup(f.work,f.work.values,['center'],[])).toThrow('仅作参考');const next=addPerformanceStageGroupActions(f.work,frame.actors,['center'],[]),at=next.draft.cues.findIndex(c=>c.id===next.bindings.center);expect(at).toBe(3);expect(next.draft.cues[at]!.at).toBe(100);expect(next.draft.cues[at]!.parameters).toMatchObject({slot:'center',x:'50',motion:'none',motionHandoff:'keep'});expect(performanceStageFrame(f.project,f.scene.statements,'line',next.draft,next.cueId).stage.camera!.zoom).toBe(1.2);expect(addPerformanceStageGroupActions(next,frame.actors,['center'],[])).toBe(next);expect(addPerformanceStageGroupActions(f.work,frame.actors,['center'],['center'])).toBe(f.work);expect(compileProject(performanceStageFrame(f.project,f.scene.statements,'line',next.draft,next.cueId).preview).ok).toBe(true);
});
it('keeps distances at the boundary and applies only requested reuse fields before a preset save/reopen',()=>{
 const f=setup(),moved=moveArrangement(f.work.values,['left','right'],90,0);expect(moved.right!.x-moved.left!.x).toBe(40);expect(moved.right!.x).toBe(100);const source={...f.work.values.left!,scale:1.7,rotation:12},values=reuseArrangementFields(f.work.values,{right:source},['scale']),next=editPerformanceStageGroup(f.work,values,['right'],[]);expect(next.values.right).toEqual({...f.work.values.right!,scale:1.7});expect(next.draft.cues[2]!.parameters.rotation).toBeUndefined();const reopened=loadProject(saveProject(writePerformancePresets(f.project,[{name:'多人局部修改',arrangement:next.draft}])));expect(readPerformancePresets(reopened)[0]!.arrangement).toEqual(next.draft);expect(reopened.scripts).toEqual(f.project.scripts);
});
it('rejects missing bindings and the cue limit without partially adding or editing actions',()=>{
 const f=setup(),broken={...f.work,bindings:{...f.work.bindings,right:'missing'}};expect(()=>editPerformanceStageGroup(broken,f.work.values,['left','right'],[])).toThrow('对应动作已改变');const full={...f.work,draft:{...f.work.draft,cues:[...f.work.draft.cues,...Array.from({length:19},(_,i)=>({...f.work.draft.cues[0]!,id:`filler_${i}`}))]}},frame=performanceStageFrame(f.project,f.scene.statements,'line',f.work.draft,f.work.cueId);expect(()=>addPerformanceStageGroupActions(full,frame.actors,['center'],[])).toThrow('最多24');expect(full.draft.cues).toHaveLength(24);
});
