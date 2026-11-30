import {expect,it} from 'vitest';
import {defaultWebLayoutSizingRules,defaultWebLayoutContainerSettings,isWebLayoutSizing,isWebLayoutContainers,isWebLayoutBox} from './index';
it('accepts optional legacy-compatible width rules and rejects unknown modes, unsupported content types and invalid weights',()=>{
 const legacy=defaultWebLayoutSizingRules();expect(isWebLayoutSizing({desktop:legacy,mobile:null},'text')).toBe(true);
 expect(isWebLayoutSizing({desktop:{...legacy,widthMode:'content'},mobile:{...legacy,widthMode:'fill',grow:3}},'button')).toBe(true);
 for(const patch of [{widthMode:'unknown'},{widthMode:'fill',grow:0},{widthMode:'fill',grow:13},{widthMode:'fill',grow:NaN},{widthMode:'fill',extra:true}])expect(isWebLayoutSizing({desktop:{...legacy,...patch},mobile:null},'text')).toBe(false);
 expect(isWebLayoutSizing({desktop:{...legacy,widthMode:'content'},mobile:null},'image')).toBe(false);expect(isWebLayoutSizing({desktop:{...legacy,widthMode:'fill'},mobile:null},'image')).toBe(true);
 const container={id:'container_1',name:'收拢栏',enabled:true,members:[],desktop:{...defaultWebLayoutContainerSettings(),widthMode:'content',grow:2},mobile:null};expect(isWebLayoutContainers([container],[],isWebLayoutBox)).toBe(true);expect(isWebLayoutContainers([{...container,desktop:{...container.desktop,grow:-1}}],[],isWebLayoutBox)).toBe(false);
});
