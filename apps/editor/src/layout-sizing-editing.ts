import {defaultWebLayoutSizingRules,type WebLayoutSizing} from '@world-studio/project-domain';
/** A device-limited replacement preserves the other device's effective rules even if it inherited. */
export function copyLayoutSizing(target:WebLayoutSizing|undefined,source:WebLayoutSizing|undefined,device:'both'|'desktop'|'mobile',replaceMissing=true):WebLayoutSizing|undefined {
 if(!source&&!target)return undefined;if(!source&&!replaceMissing)return target;if(device==='both')return source?structuredClone(source):undefined;
 const desktop=target?.desktop??defaultWebLayoutSizingRules(),mobile=target?.mobile??desktop;
 return device==='desktop'?{desktop:structuredClone(source?.desktop??defaultWebLayoutSizingRules()),mobile:structuredClone(mobile)}:{desktop:structuredClone(desktop),mobile:structuredClone(source?.mobile??source?.desktop??defaultWebLayoutSizingRules())};
}
