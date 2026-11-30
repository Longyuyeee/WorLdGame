import { expect, it } from 'vitest';
import { createWebCustomPage, defaultWebLayoutContainerSettings, type WebCustomPage, type WebLayoutComponent } from '@world-studio/project-domain';
import { planCustomPageBorrow, suggestPageBorrowChoices } from './custom-page-borrow';

function fixture() {
  const targetPage = createWebCustomPage('page_target', '潮汐记录', 'info');
  const targetButton: WebLayoutComponent = {
    ...targetPage.layout.components.find(component => component.kind === 'button')!,
    name: '确认按钮', text: '核对灯号并返回', navigation: { kind: 'page', pageId: 'page_receipt' },
    interaction: { operations: [{ variableId: 'checked', operation: 'set', value: true }], then: 'action' },
  };
  const sourcePage = createWebCustomPage('page_source', '来源页面', 'info');
  const sourceButton: WebLayoutComponent = {
    ...targetButton, id: 'layout_borrow', text: '样式来源按钮', navigation: { kind: 'back' },
    interaction: { operations: [{ variableId: 'checked', operation: 'set', value: false }], then: 'none' },
    desktop: { ...targetButton.desktop, x: 10, width: 68 }, mobile: null,
    appearance: { normal: { color: '#2c1713', background: '#cba579' } },
  };
  const source: WebCustomPage = { ...sourcePage, background: '#202949', headerMode: 'compact', layout: { ...sourcePage.layout, components: [sourceButton] } };
  const target: WebCustomPage = { ...targetPage, layout: { ...targetPage.layout, components: [targetButton, targetPage.layout.components[0]!] } };
  return { source, target, sourceButton, targetButton };
}

it('takes the requested presentation and preserves target content, navigation, and variable actions', () => {
  const { source, target, sourceButton, targetButton } = fixture();
  const choices = suggestPageBorrowChoices(source, target);
  expect(choices[targetButton.id]).toEqual({ sourceId: sourceButton.id, scope: 'layout' });
  const layout = planCustomPageBorrow(source, target, choices, false);
  expect(layout.changed).toBe(1);
  expect(layout.page.layout.components[0]).toEqual({ ...targetButton, desktop: sourceButton.desktop, mobile: null });
  expect(layout.page.layout.components[1]).toBe(target.layout.components[1]);
  expect(layout.page.background).toBe(target.background);
  const style = planCustomPageBorrow(source, target, { [targetButton.id]: { sourceId: sourceButton.id, scope: 'style' } }, true);
  expect(style.problems.size).toBe(0);
  expect(style.page).toMatchObject({ id: target.id, name: target.name, background: '#202949', headerMode: 'compact' });
  expect(style.page.layout.components[0]).toMatchObject({ ...targetButton,
    appearance: { normal: { ...targetButton.appearance?.normal, color: '#2c1713', background: '#cba579' } } });
});

it('blocks geometry for a locked or container-managed component while allowing style', () => {
  const { source, target, sourceButton, targetButton } = fixture();
  const locked = { ...target, layout: { ...target.layout, components: [{ ...targetButton, locked: true }] } };
  const managed = { ...target, layout: { ...target.layout, containers: [{
    id: 'container_card', enabled: true, name: '资料卡', desktop: defaultWebLayoutContainerSettings(), mobile: null,
    members: [{ id: targetButton.id, width: null, height: null, align: 'inherit' as const }],
  }] } };
  for (const page of [locked, managed]) {
    const layout = planCustomPageBorrow(source, page, { [targetButton.id]: { sourceId: sourceButton.id, scope: 'both' } }, false);
    expect(layout.page).toBe(page);
    expect(layout.problems.size).toBe(1);
    expect(suggestPageBorrowChoices(source, page)).toEqual({});
    const style = planCustomPageBorrow(source, page, { [targetButton.id]: { sourceId: sourceButton.id, scope: 'style' } }, false);
    expect(style.changed).toBe(1);
    expect(style.page.layout.components[0]!.desktop).toBe(targetButton.desktop);
    expect(style.page.layout.containers).toBe(page.layout.containers);
  }
});
