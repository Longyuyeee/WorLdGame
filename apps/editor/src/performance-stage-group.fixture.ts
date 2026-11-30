import {performanceObjectsFixture} from './performance-objects.fixture';
import {createStudioSessionFromCanonical} from './studio-session';
import type {PerformanceArrangement} from './performance-arrangement';
export function performanceStageGroupFixture(){
 const p=performanceObjectsFixture(),id=p.manifest.entrySceneId,project={...p,scripts:{...p.scripts,[id]:{...p.scripts[id]!,statements:[{id:'center',kind:'direction',command:'show',summary:'action=show asset=actor slot=center x=50 y=85 scale=0.5 motion=none'},...p.scripts[id]!.statements]}}},scene=createStudioSessionFromCanonical(project).project.scenes[0]!;
 const arrangement:PerformanceArrangement={cues:[{id:'lens',command:'camera',at:0,parameters:{action:'move',zoom:'1.2',duration:'700ms'}},{id:'first_left',command:'show',at:100,parameters:{action:'show',asset:'actor',slot:'left',x:'30',y:'92',scale:'0.8',motion:'nod',motionDuration:'500ms',channel:'custom.character'}},{id:'first_right',command:'show',at:100,parameters:{action:'show',asset:'actor_alt',slot:'right',x:'70',y:'95',scale:'0.6',motion:'breathe',motionDuration:'1600ms'}},{id:'same_time_after',command:'camera',at:100,parameters:{action:'move',zoom:'2',duration:'0ms'}},{id:'later_left',command:'show',at:900,parameters:{action:'show',asset:'actor_alt',slot:'left',x:'60',motion:'breathe',motionDuration:'900ms'}}],waitForEnd:true,hold:100,restoreText:true};
 return {project,scene,arrangement,cueId:'first_right'};
}
