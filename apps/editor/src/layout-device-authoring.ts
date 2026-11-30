import {copyLayoutSizing} from './layout-sizing-editing';
import {defaultWebLayoutPair,webLayoutContainerOwner,webLayoutSizingRules,type WebLayoutComponent,type WebLayoutSurface,type WebPageLayout} from '@world-studio/project-domain';
import type {LayoutDevice} from './player-layout-edit';

/** Copy geometry only: content, actions, styles and the other objects stay local. */
export function copyLayoutTargetToDevice(page:WebPageLayout,surface:WebLayoutSurface,id:string,from:LayoutDevice):WebPageLayout {
 const to=from==='desktop'?'mobile':'desktop',component=page.components.find(c=>c.id===id);
 if(component){
  if(component.locked)return page;
  const box=from==='mobile'?component.mobile??component.desktop:component.desktop;
  return {...page,components:page.components.map(c=>c.id===id?{...c,[to]:{...box},...(component.sizing?{sizing:copyLayoutSizing(c.sizing,{desktop:component.sizing[from]??component.sizing.desktop,mobile:null},to)!}:{})}:c)};
 }
 if(id!=='primary'&&id!=='secondary')throw Error('请先选择一个仍存在的布局对象。');
 const source=from==='mobile'?page.mobile??defaultWebLayoutPair(surface,true):page.desktop;
 const target=to==='mobile'?page.mobile??defaultWebLayoutPair(surface,true):page.desktop;
 return {...page,[to]:{...target,[id]:{...source[id]}}};
}

export function inheritMobileLayoutTarget(page:WebPageLayout,id:string):WebPageLayout {
 const component=page.components.find(c=>c.id===id);
 if(component)return component.locked?page:{...page,components:page.components.map(c=>c.id===id?{...c,mobile:null}:c)};
 if(id!=='primary'&&id!=='secondary')throw Error('请先选择一个仍存在的布局对象。');
 return {...page,mobile:null};
}

export type LayoutDeviceTransferMode = 'preserve' | 'all' | 'position' | 'size' | 'inherit';

export function layoutDeviceTransfer(page: WebPageLayout, ids: readonly string[], from: LayoutDevice, choices: Readonly<Record<string, LayoutDeviceTransferMode>>) {
  const to: LayoutDevice = from === 'desktop' ? 'mobile' : 'desktop';
  const selected = new Set(ids);
  const rows = page.components.filter(component => selected.has(component.id)).map(component => {
    const owner = webLayoutContainerOwner(page, component.id, true, to) ?? webLayoutContainerOwner(page, component.id, true, from);
    const blocked = component.locked ? '图层位置已锁定' : owner ? `由容器「${owner.name}」安排` : '';
    const mode = choices[component.id] ?? 'preserve';
    const source = from === 'desktop' ? component.desktop : component.mobile ?? component.desktop;
    const before = to === 'desktop' ? component.desktop : component.mobile ?? component.desktop;
    let next = component;
    if (!blocked && mode === 'inherit' && to === 'mobile' && component.mobile !== null) {
      next = { ...component, mobile: null };
    } else if (!blocked && (mode === 'all' || mode === 'position' || mode === 'size')) {
      const position = mode !== 'size' ? { anchor: source.anchor, x: source.x, y: source.y } : {};
      const dimensions = mode !== 'position' ? { width: source.width, height: source.height } : {};
      const sourceSizing = webLayoutSizingRules(component, from === 'mobile');
      const targetSizing = webLayoutSizingRules(component, to === 'mobile');
      const sizing = mode !== 'position' && JSON.stringify(sourceSizing) !== JSON.stringify(targetSizing)
        ? copyLayoutSizing(component.sizing, { desktop: sourceSizing, mobile: null }, to) : undefined;
      const box = { ...before, ...position, ...dimensions };
      const writeBox = JSON.stringify(box) !== JSON.stringify(before) || (mode === 'all' && to === 'mobile' && component.mobile === null);
      if (writeBox || sizing) next = { ...component, ...(writeBox ? { [to]: box } : {}), ...(sizing ? { sizing } : {}) };
    }
    const after = to === 'desktop' ? next.desktop : next.mobile ?? next.desktop;
    const changed = JSON.stringify(next) !== JSON.stringify(component);
    return { component, source, before, after, next: changed ? next : component, changed, blocked, mode };
  });
  const replacements = new Map<string, WebLayoutComponent>(rows.filter(row => row.changed).map(row => [row.component.id, row.next]));
  const next = replacements.size ? { ...page, components: page.components.map(row => replacements.get(row.id) ?? row) } : page;
  return { to, rows, page: next, changed: replacements.size };
}
