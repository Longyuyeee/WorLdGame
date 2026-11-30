import {expect,it} from 'vitest';
import {defaultWebLayoutSizingRules,defaultWebLayoutContainerSettings,isWebLayoutSizing,isWebLayoutContainers,isWebLayoutBox,webLayoutContainerOverflow} from './index';
it('retains legacy defaults and strictly validates independent container axes',()=>{
 const settings=defaultWebLayoutContainerSettings(),container={id:'container_1',name:'阅读区',enabled:true,members:[],desktop:settings,mobile:null};
 expect(settings).not.toHaveProperty('overflowAxes');expect(webLayoutContainerOverflow(settings)).toEqual({x:'scroll',y:'scroll'});
 const valid=(axes:unknown)=>isWebLayoutContainers([{...container,desktop:{...settings,overflowAxes:axes}}],[],isWebLayoutBox);
 expect(valid({x:'clip',y:'scroll'})).toBe(true);
 for(const axes of [{x:'visible',y:'scroll'},{x:'clip'},null,{x:'clip',y:'clip',extra:1}])expect(valid(axes)).toBe(false);
});
it('accepts optional text rules per device and rejects invalid types, line counts and button scroll labels',()=>{
 const rules=defaultWebLayoutSizingRules(),flow={wrap:'wrap',overflow:'ellipsis',maxLines:2},valid=(value:unknown,kind='text')=>isWebLayoutSizing({desktop:{...rules,textFlow:value},mobile:null},kind);
 expect(rules).not.toHaveProperty('textFlow');expect(valid(flow)).toBe(true);expect(valid(flow,'button')).toBe(true);
 expect(valid({...flow,overflow:'scroll'})).toBe(true);expect(valid({...flow,overflow:'scroll'},'button')).toBe(false);expect(valid(flow,'image')).toBe(false);
 for(const patch of [{maxLines:0},{maxLines:21},{maxLines:1.5},{maxLines:NaN},{wrap:'unknown'},{overflow:'unknown'},{extra:true}])expect(valid({...flow,...patch})).toBe(false);
 expect(isWebLayoutSizing({desktop:{...rules,textFlow:flow},mobile:{...rules,textFlow:{...flow,wrap:'nowrap',maxLines:1}}},'text')).toBe(true);
});
