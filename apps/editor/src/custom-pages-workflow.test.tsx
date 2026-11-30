import {useState} from 'react';
import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {createProjectTemplate,readWebPlayerAppearance,loadProject,saveProject,type CanonicalProject} from '@world-studio/project-domain';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:()=> <aside>真实静音播放器由Player用例和实机核对</aside>}));
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name})),field=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
it('takes the selected scopes to the next same-kind layer and adopts only the explicitly confirmed component',async()=>{
 const project=createProjectTemplate('连续取用','custom-page-sequential-preset'),apply=vi.fn();
 render(<PlayerAppearanceSettings project={project} onChange={apply} onDirtyChange={vi.fn()}/>);
 click('自定义页面');click('＋ 新建页面');click('页面起点：信息卡片');click('创建并编辑页面');
 click('选择组件：页面标题');click('图层取用预设：页面标题');
 const preset=screen.getByRole<HTMLOptionElement>('option',{name:'柔和便签'}).value;
 field('预设来源',preset);click('下一个同类组件 →');
 expect(screen.getByRole('dialog',{name:'为「页面内容」取用预设'})).toBeVisible();
 expect(screen.getByLabelText('预设来源')).toHaveValue(preset);
 click('← 上一个同类组件');
 fireEvent.click(screen.getByRole('checkbox',{name:'组合取用动效'}));
 click('采用并取用下一项');
 expect(screen.getByRole('dialog',{name:'为「页面内容」取用预设'})).toBeVisible();
 expect(screen.getByLabelText('预设来源')).toHaveFocus();
 expect(screen.getByLabelText('预设来源')).toHaveValue(preset);
 expect(screen.getByRole('checkbox',{name:'组合取用动效'})).not.toBeChecked();
 click('取消本次局部取用');
 await waitFor(()=>expect(screen.getByRole('button',{name:'图层取用预设：页面内容'})).toHaveFocus());
 click('应用玩家外观');
 const rows=readWebPlayerAppearance(apply.mock.calls[0]![0])!.skin!.layout!.pages![0]!.layout.components;
 expect(rows[0]!.appearance?.normal?.background).toBe('#272238');
 expect(rows[1]!.appearance?.normal?.background).not.toBe('#272238');
});
it('carries an adopted preset to the next page without applying it until confirmed',()=>{
 const project=createProjectTemplate('跨页面预设','custom-page-preset'),apply=vi.fn();
 render(<PlayerAppearanceSettings project={project} onChange={apply} onDirtyChange={vi.fn()}/>);
 click('自定义页面');click('＋ 新建页面');
 click('页面起点：信息卡片');
 field('新自定义页面名称','航海档案');
 click('创建并编辑页面');
 click('选择组件：页面标题');
 click('图层取用预设：页面标题');
 field('预设来源',screen.getByRole<HTMLOptionElement>('option',{name:'柔和便签'}).value);
 fireEvent.click(screen.getByRole('checkbox',{name:'组合取用动效'}));
 click('采用局部取用到页面草稿');
 click('＋ 新建页面');
 field('新自定义页面名称','信件');
 click('页面起点：信息卡片');
 click('创建并编辑页面');
 click('选择组件：页面内容');
 click('图层取用预设：页面内容');
 click('沿用上次 · 柔和便签');
 expect(screen.getByRole('checkbox',{name:'组合取用动效'})).not.toBeChecked();
 click('取消本次局部取用');
 click('应用玩家外观');
 const pages=readWebPlayerAppearance(apply.mock.calls[0]![0])!.skin!.layout!.pages!;
 expect(pages[0]!.layout.components[0]!.appearance?.normal?.background).toBe('#272238');
 expect(pages[1]!.layout.components[1]!.appearance?.normal?.background).not.toBe('#272238');
});

it('creates and edits a custom page, copies it, wires an entry, protects referenced deletion and saves/reopens the original story',()=>{
 const base=createProjectTemplate('自己的界面','custom-pages-author'),changed=vi.fn();let project:CanonicalProject=base;function Host(){const [p,setP]=useState(base);project=p;return <PlayerAppearanceSettings project={p} onChange={next=>{changed(next);setP(next);}} onDirtyChange={vi.fn()}/>;}render(<Host/>);click('自定义页面');click('＋ 新建页面');field('新自定义页面名称','手机');click('页面起点：手机主页');click('创建并编辑页面');expect(screen.getByLabelText('正在编辑的自定义页面')).toHaveValue('page_1');click('选择组件：页面内容');click('内容与动作');field('组件文字','昨晚收到了一封没有署名的信。');click('页面设置');click('复制当前页面');expect(screen.getByLabelText('正在编辑的自定义页面')).toHaveValue('page_2');click('页面设置');field('自定义页面名称','线索');click('保存页面设置');field('正在编辑的自定义页面','page_1');click('页面设置');field('自定义页面入口位置','reading');click('放置当前页面入口');expect(screen.getByRole('button',{name:'删除当前页面'})).toBeDisabled();click('定位已有入口');expect(screen.getByLabelText('组件名称')).toHaveValue('手机入口');click('应用玩家外观');expect(changed).toHaveBeenCalledOnce();const layout=readWebPlayerAppearance(project)!.skin!.layout!;expect(layout.pages).toHaveLength(2);expect(layout.pages![0]!.layout.components[1]!.text).toContain('没有署名');expect(layout.reading.components).toHaveLength(1);expect(layout.reading.components[0]!.navigation).toEqual({kind:'page',pageId:'page_1'});expect(project.scripts).toEqual(base.scripts);const reopened=loadProject(saveProject(project));expect(readWebPlayerAppearance(reopened)!.skin!.layout).toEqual(layout);
});
it('keeps invalid names in the dialog, cancels edits, and authors navigation without changing variable groups or motion',()=>{
 const base=createProjectTemplate('页面动作','custom-pages-actions');render(<PlayerAppearanceSettings project={base} onChange={vi.fn()} onDirtyChange={vi.fn()}/>);click('自定义页面');click('＋ 新建页面');field('新自定义页面名称','资料');click('创建并编辑页面');click('页面设置');field('自定义页面名称','');expect(screen.getByRole('button',{name:'保存页面设置'})).toBeDisabled();click('放弃本次修改');expect(screen.getByLabelText('正在编辑的自定义页面')).toHaveDisplayValue('资料');click('选择组件：返回按钮');click('内容与动作');
 click('更改动作');
 fireEvent.click(screen.getByRole('radio',{name:'打开自定义页面'}));
 expect(screen.getByLabelText('按钮打开的自定义页面')).toHaveValue('');
 expect(screen.getByRole('button',{name:'应用到按钮'})).toBeDisabled();
 field('按钮打开的自定义页面','page_1');
 click('应用到按钮');
 click('更改动作');
 fireEvent.click(screen.getByRole('radio',{name:'返回自定义页面的上一页'}));
 click('应用到按钮');
 expect(screen.queryByLabelText('按钮打开的自定义页面')).toBeNull();expect(screen.getByRole('button',{name:'应用玩家外观'})).toBeEnabled();expect(within(screen.getByLabelText('按钮点击动作')).getByLabelText('点击时修改变量')).not.toBeChecked();
});

it('clears only authored components and keeps the custom page enabled and its entries valid through undo',()=>{
 const base=createProjectTemplate('清空页面','custom-pages-clear');render(<PlayerAppearanceSettings project={base} onChange={vi.fn()} onDirtyChange={vi.fn()}/>);click('自定义页面');click('＋ 新建页面');click('创建并编辑页面');click('页面设置');click('放置当前页面入口');click('完成');click('清空页面组件');expect(screen.queryByLabelText('选择组件：页面标题')).toBeNull();expect(screen.getByRole('button',{name:'应用玩家外观'})).toBeEnabled();click('撤销外观调整');expect(screen.getByLabelText('选择组件：页面标题')).toBeInTheDocument();
});
