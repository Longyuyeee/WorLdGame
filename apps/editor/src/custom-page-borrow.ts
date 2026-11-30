import { isWebLayoutComponent, webLayoutContainerOwner, type WebCustomPage, type WebLayoutComponent } from '@world-studio/project-domain';
import { componentLabel } from './layout-component-authoring';
import { suggestSkinPageObjects } from './skin-page-transfer';
import { takeStateStyles } from './skin-transfer-style';

export type PageBorrowScope = 'layout' | 'style' | 'both';
export type PageBorrowChoices = Readonly<Record<string, { readonly sourceId: string; readonly scope: PageBorrowScope }>>;

export function pageBorrowLayoutBlock(source: WebCustomPage, target: WebCustomPage, incoming: WebLayoutComponent, current: WebLayoutComponent) {
  if (current.locked) return '目标图层的位置已锁定。';
  const targetOwner = webLayoutContainerOwner(target.layout, current.id, true, 'desktop') ?? webLayoutContainerOwner(target.layout, current.id, true, 'mobile');
  if (targetOwner) return `目标位置由容器「${targetOwner.name}」安排。`;
  const sourceOwner = webLayoutContainerOwner(source.layout, incoming.id, true, 'desktop') ?? webLayoutContainerOwner(source.layout, incoming.id, true, 'mobile');
  return sourceOwner ? `来源位置由容器「${sourceOwner.name}」安排。` : '';
}

export function suggestPageBorrowChoices(source: WebCustomPage, target: WebCustomPage): PageBorrowChoices {
  const mapping = suggestSkinPageObjects({ ...source, surface: 'menu' }, { ...target, surface: 'menu' });
  const sourceById = new Map(source.layout.components.map(component => [component.id, component]));
  const targetById = new Map(target.layout.components.map(component => [component.id, component]));
  return Object.fromEntries(Object.entries(mapping).flatMap(([sourceId, targetId]) =>
    pageBorrowLayoutBlock(source, target, sourceById.get(sourceId)!, targetById.get(targetId)!) ? []
      : [[targetId, { sourceId, scope: 'layout' as const }]]));
}

export function planCustomPageBorrow(source: WebCustomPage, target: WebCustomPage, choices: PageBorrowChoices, withBackground: boolean) {
  const sourceById = new Map(source.layout.components.map(component => [component.id, component]));
  const used = new Set<string>();
  const rows = target.layout.components.map(current => {
    const choice = choices[current.id];
    const incoming = choice && sourceById.get(choice.sourceId);
    if (!choice) return { next: current, problem: '' };
    if (!incoming || incoming.kind !== current.kind || used.has(incoming.id)) {
      return { next: current, problem: `请为「${componentLabel(current)}」选择一个未对应的同类来源。` };
    }
    used.add(incoming.id);
    let next = current;
    if (choice.scope !== 'style') {
      const problem = pageBorrowLayoutBlock(source, target, incoming, current);
      if (problem) return { next: current, problem };
      const { sizing: _sizing, ...base } = current;
      next = { ...base, desktop: incoming.desktop, mobile: incoming.mobile, ...(incoming.sizing ? { sizing: incoming.sizing } : {}) };
    }
    if (choice.scope !== 'layout') {
      const appearance = takeStateStyles(current.appearance, incoming.appearance, true, true);
      if (appearance) next = { ...next, appearance };
    }
    if (!isWebLayoutComponent(next, 'menu')) {
      return { next: current, problem: `「${componentLabel(current)}」的来源尺寸与当前画幅规则冲突，可改为只取样式。` };
    }
    const unchanged = JSON.stringify(next.desktop) === JSON.stringify(current.desktop) && JSON.stringify(next.mobile) === JSON.stringify(current.mobile)
      && JSON.stringify(next.sizing) === JSON.stringify(current.sizing) && JSON.stringify(next.appearance) === JSON.stringify(current.appearance);
    return { next: unchanged ? current : next, problem: '' };
  });
  const changed = rows.filter((row, index) => row.next !== target.layout.components[index]).length;
  const backgroundChanged = withBackground && (source.background !== target.background || source.backgroundAssetId !== target.backgroundAssetId
    || (source.headerMode ?? 'full') !== (target.headerMode ?? 'full'));
  const next = changed || backgroundChanged ? { ...target,
    ...(changed ? { layout: { ...target.layout, components: rows.map(row => row.next) } } : {}),
    ...(backgroundChanged ? { background: source.background, backgroundAssetId: source.backgroundAssetId, headerMode: source.headerMode ?? 'full' } : {}),
  } : target;
  return { page: next, changed, backgroundChanged, problems: new Map(rows.flatMap((row, index) =>
    row.problem ? [[target.layout.components[index]!.id, row.problem]] : [])) };
}
