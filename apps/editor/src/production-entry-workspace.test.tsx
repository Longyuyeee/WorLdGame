import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ProductionEntryWorkspace, type ProductionEntry } from './ProductionEntryWorkspace';

const entries: ProductionEntry[] = Array.from({ length: 75 }, (_, index) => ({ id: String(index), title: `内容 ${index}`, subtitle: '回想', group: index % 2 ? 'odd' : 'even' }));
afterEach(() => vi.unstubAllGlobals());
it('limits long lists, finds an entry by content and keeps the search when returning from the editor', async () => {
  function Harness() { const [selected, setSelected] = useState<string | null>(null); return <ProductionEntryWorkspace label="测试" entries={entries} selectedId={selected} onSelect={setSelected}><input aria-label="单项参数" /></ProductionEntryWorkspace>; }
  render(<Harness />);
  expect(within(screen.getByRole('complementary', { name: '测试条目' })).getAllByRole('button', { name: /^编辑测试/u })).toHaveLength(20);
  fireEvent.click(screen.getByRole('button', { name: '显示更多 · 余 55 项' }));
  expect(within(screen.getByRole('complementary', { name: '测试条目' })).getAllByRole('button', { name: /^编辑测试/u })).toHaveLength(40);
  fireEvent.change(screen.getByLabelText('搜索测试'), { target: { value: '内容 74' } });
  fireEvent.click(screen.getByRole('button', { name: '编辑测试：内容 74' }));
  expect(screen.getByLabelText('单项参数')).toBeVisible();
  await waitFor(() => expect(within(screen.getByRole('region', { name: '测试编辑' })).getByRole('heading', { name: '内容 74' })).toHaveFocus());
  fireEvent.click(screen.getByRole('button', { name: '返回条目列表' }));
  expect(screen.getByLabelText('搜索测试')).toHaveValue('内容 74');
  expect(screen.queryByLabelText('单项参数')).toBeNull();
  await waitFor(() => expect(screen.getByLabelText('搜索测试')).toHaveFocus());
});
it('brings a requested distant entry into the list and protects list navigation while a choice is pending', () => {
  const view = render(<ProductionEntryWorkspace label="测试" entries={entries} selectedId="74" onSelect={() => {}} request={{}} disabled><input aria-label="当前参数" /></ProductionEntryWorkspace>);
  expect(screen.getByRole('button', { name: '编辑测试：内容 74' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '返回条目列表' })).toBeDisabled();
  expect(screen.getByLabelText('搜索测试')).toBeDisabled();
  expect(screen.getByLabelText('当前参数')).toBeEnabled();
  expect(screen.getByRole('button', { name: '上一项测试' })).toBeDisabled();
  expect(screen.getByRole('button', { name: '下一项测试' })).toBeDisabled();
  view.rerender(<ProductionEntryWorkspace label="测试" entries={entries} selectedId="74" onSelect={() => {}} request={{}}><input aria-label="当前参数" /></ProductionEntryWorkspace>);
  expect(screen.getByRole('button', { name: '返回条目列表' })).toBeEnabled();
});

it('keeps the compact list mounted and returns focus after resolving a pending file selection', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  function Harness() {
    const [selected, setSelected] = useState<string | null>(null);
    const [pending, setPending] = useState(false);
    return <ProductionEntryWorkspace compactDialog label="测试" entries={entries} selectedId={selected} onSelect={setSelected} disabled={pending}>
      <button type="button" onClick={() => setPending(value => !value)}>{pending ? "放弃选择" : "选择文件"}</button>
    </ProductionEntryWorkspace>;
  }
  render(<Harness />);
  const search = screen.getByLabelText('搜索测试');
  fireEvent.change(search, { target: { value: '内容 74' } });
  const row = screen.getByRole('button', { name: '编辑测试：内容 74' });
  fireEvent.click(row);
  const dialog = screen.getByRole('dialog', { name: '测试编辑' });
  expect(search).toBe(screen.getByLabelText('搜索测试'));
  fireEvent.click(within(dialog).getByRole('button', { name: '选择文件' }));
  expect(within(dialog).getByRole('button', { name: '返回条目列表' })).toBeDisabled();
  fireEvent(dialog, new Event('cancel', { bubbles: true, cancelable: true }));
  expect(dialog).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: '放弃选择' }));
  fireEvent.click(within(dialog).getByRole('button', { name: '返回条目列表' }));
  expect(dialog).not.toBeInTheDocument();
  expect(search).toHaveValue('内容 74');
  await waitFor(() => expect(row).toHaveFocus());
});
