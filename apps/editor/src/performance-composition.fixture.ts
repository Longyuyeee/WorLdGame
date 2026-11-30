import type {PerformanceArrangement,PerformanceCue} from './performance-arrangement';
import {compositionLayer,compositionSource} from './performance-composition';
export const compositionFixture=()=>{
 const s:PerformanceCue={id:'source',command:'camera',at:0,parameters:{action:'move',zoom:'1.5',rotation:'3',duration:'900ms'}},r:PerformanceCue={id:'alternate',command:'camera',at:1000,parameters:{action:'move',zoom:'0.95',duration:'700ms'}},t:PerformanceCue={id:'first',command:'camera',at:2200,parameters:{action:'move',zoom:'1.1',duration:'400ms',channel:'custom.owner'}},u:PerformanceCue={id:'second',command:'camera',at:3200,parameters:{action:'move',zoom:'1.2',duration:'500ms'}},b:PerformanceCue={id:'background',command:'background',at:100,parameters:{action:'set',asset:'bg'}};
 const a:PerformanceArrangement={cues:[s,r,t,u,b],hold:150,waitForEnd:true,restoreText:true};
 const one={...compositionLayer('one',compositionSource(s,'靠近来源'),['first','second']),title:'共同构图'},two={...compositionLayer('two',compositionSource(r,'慢速来源'),['first','second']),title:'仅借节奏'};
 return {s,r,t,u,b,a,one,two};
};
