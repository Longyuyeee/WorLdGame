import {WEB_NATIVE_REGION_SURFACES,nativeContentValues,defaultWebLayoutPair,type WebPlayerScreens,type WebLayoutComponent,type WebNativeRegionSurface} from '@world-studio/project-domain';

/** Native bindings participate in the same temporary value experiment as custom components. */
export function nativeContentExperimentComponents(screens:WebPlayerScreens|undefined,surface:string):readonly WebLayoutComponent[]{
 if(!screens||!WEB_NATIVE_REGION_SURFACES.includes(surface as WebNativeRegionSurface))return [];
 const key=surface as WebNativeRegionSurface;
 const rows=[...Object.values(screens.parts?.[key]??{}),...Object.values(screens.objects?.[key]??{})];
 const bindings=rows.flatMap(row=>[row?.content,row?.mobileContent].flatMap(content=>
  nativeContentValues(content).flatMap(value=>value.textBinding?[{binding:value.textBinding,name:String(row?.label??'原生内容'),text:value.text??''}]:[])));
 const seen=new Set<string>();
 return bindings.flatMap(({binding,name,text})=>{
  const id=binding.variableId+':'+binding.type;if(seen.has(id))return [];seen.add(id);
  return [{id:'layout_native_variable_'+seen.size,kind:'text',name,text,assetId:'',action:'resume',fit:'contain',desktop:defaultWebLayoutPair(key).primary,mobile:null,textBinding:binding}];
 });
}
