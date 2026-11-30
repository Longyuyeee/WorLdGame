import {expect,it} from 'vitest';
import {defaultWebLayoutContainerSettings, defaultWebLayoutSizingRules, defaultWebPageLayout, WEB_LAYOUT_SURFACE_LABELS, type WebLayoutSurface} from '@world-studio/project-domain';
import {copyLayoutTargetToDevice,inheritMobileLayoutTarget,layoutDeviceTransfer} from './layout-device-authoring';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';

it('copies only selected geometry on every native page and restores the documented mobile inheritance boundary',()=>{
 for(const surface of Object.keys(WEB_LAYOUT_SURFACE_LABELS) as WebLayoutSurface[]){
  const original=defaultWebPageLayout(surface),page={...original,enabled:true,components:readingLayoutDirectFixture().page.components},copied=copyLayoutTargetToDevice(page,surface,'primary','desktop');
  expect(copied.mobile!.primary).toEqual(page.desktop.primary);expect(copied.components).toBe(page.components);expect(copied.desktop).toBe(page.desktop);
  const restored=inheritMobileLayoutTarget(copied,'primary');expect(restored.mobile).toBeNull();expect(restored.components).toBe(page.components);
 }
});
it('copies one component without changing content or peers and protects locked objects',()=>{
 const {page}=readingLayoutDirectFixture(),copied=copyLayoutTargetToDevice(page,'reading','layout_bookmark','desktop');expect(copied.components[0]!.mobile).toEqual(page.components[0]!.desktop);expect(copied.components[1]).toBe(page.components[1]);expect(copied.components[0]!.action).toBe('menu');
 const mobile=inheritMobileLayoutTarget(copied,'layout_bookmark');expect(mobile.components[0]!.mobile).toBeNull();expect(mobile.mobile).toBe(page.mobile);
 const locked={...page,components:page.components.map(c=>({...c,locked:true}))};expect(copyLayoutTargetToDevice(locked,'reading','layout_bookmark','mobile')).toBe(locked);expect(inheritMobileLayoutTarget(locked,'layout_bookmark')).toBe(locked);expect(()=>copyLayoutTargetToDevice(page,'reading','deleted','desktop')).toThrow('仍存在');
});

it('selectively transfers box fields, keeps device sizing inheritance, and skips locked or container-managed components', () => {
 const {page: original}=readingLayoutDirectFixture();
 const sizing=defaultWebLayoutSizingRules();
 const button={...original.components[0]!, desktop:{...original.components[0]!.desktop,x:12}, sizing:{desktop:{...sizing,minWidth:180},mobile:{...sizing,minWidth:250}}};
 const note=original.components[1]!;
 const locked={...note,id:'layout_locked',locked:true};
 const managed={...note,id:'layout_managed'};
 const page={...original,components:[button,note,locked,managed],containers:[{id:'container_1',name:'信息卡',enabled:true,desktop:defaultWebLayoutContainerSettings(),mobile:null,members:[{id:managed.id,width:null,height:null,align:'inherit' as const}]}]};
 const ids=page.components.map(row=>row.id);
 const result=layoutDeviceTransfer(page,ids,'desktop',{[button.id]:'position',[note.id]:'preserve',[locked.id]:'all',[managed.id]:'all'});
 expect(result.changed).toBe(1);
 expect(result.page.components[0]).toEqual({...button,mobile:{...button.mobile!,x:12}});
 expect(result.page.components.slice(1)).toEqual(page.components.slice(1));
 expect(result.rows.slice(2).map(row=>row.blocked)).toEqual(['图层位置已锁定','由容器「信息卡」安排']);
 const resized=layoutDeviceTransfer(result.page,ids,'mobile',{[button.id]:'size'}).page.components[0]!;
 expect(resized.desktop).toEqual({...button.desktop,width:button.mobile!.width});
 expect(resized.sizing).toEqual({desktop:button.sizing.mobile,mobile:button.sizing.mobile});
 const restored=layoutDeviceTransfer(page,ids,'desktop',{[button.id]:'inherit'}).page.components[0]!;
 expect(restored).toEqual({...button,mobile:null});
 expect(layoutDeviceTransfer(page,ids,'desktop',{[note.id]:'position'}).page).toBe(page);
});
