import {applyWebPlayerAppearance,readWebPlayerAppearance,WEB_NATIVE_CONTENT_STATES,isWebNativeObjectGroup,type CanonicalProject,type WebNativeObjectDescriptor,type WebNativeObjectGroup,type WebNativeRegionSurface,type WebPlayerScreens} from '@world-studio/project-domain';
import {nativeGroupEditorObjects,nativeGroupEditorScreens,nativeGroupFromEditorScreens} from './native-group-member-editing';
import {applyNativeObjectGroup,type NativeGroupMapping} from './native-object-groups';

/** Local keys remain the only editable identities, even when no actual target is mapped yet. */
export function nativeGroupBatchObjects(group:WebNativeObjectGroup,mapping:NativeGroupMapping,objects:readonly WebNativeObjectDescriptor[]):readonly WebNativeObjectDescriptor[]{
 return nativeGroupEditorObjects(group,mapping,objects).map(row=>['button','return'].includes(row.part)?{...row,contentSources:{...WEB_NATIVE_CONTENT_STATES,...row.contentSources}}:row);
}
export function nativeGroupBatchScreens(group:WebNativeObjectGroup,screens:WebPlayerScreens):WebPlayerScreens{
 return {...nativeGroupEditorScreens(group),...(screens.objectStyles?{objectStyles:structuredClone(screens.objectStyles)}:{})};
}
/** Converting every local row preserves the group's identity, labels and parent hints. */
export function nativeGroupBatchResult(group:WebNativeObjectGroup,screens:WebPlayerScreens):WebNativeObjectGroup{
 const next=nativeGroupFromEditorScreens(group,screens);if(!isWebNativeObjectGroup(next))throw Error('共同修改包含无效成员参数，请检查后再采用。');return next;
}
/** Only the independent preview writes real target IDs. Unmapped members can still be edited. */
export function nativeGroupBatchPreview(group:WebNativeObjectGroup,local:WebPlayerScreens,screens:WebPlayerScreens,surface:WebNativeRegionSurface,objects:readonly WebNativeObjectDescriptor[],mapping:NativeGroupMapping,project:CanonicalProject,prepareScreens?:((screens:WebPlayerScreens)=>WebPlayerScreens)):CanonicalProject{
 const next=nativeGroupBatchResult(group,local),keys=next.members.filter(row=>!!mapping[row.key]).map(row=>row.key),candidate=applyNativeObjectGroup(screens,surface,objects,next,mapping,keys,{content:'all',contentScope:'all',devices:'both',device:'desktop',state:'all',replace:true,protect:false});
 const appearance=readWebPlayerAppearance(project);if(!appearance?.skin)throw Error('当前页面外观尚未准备好。');const {libraryOnly:_only,...skin}=appearance.skin;return applyWebPlayerAppearance(project,{...appearance,skin:{...skin,screens:prepareScreens?.(candidate.screens)??candidate.screens}});
}
