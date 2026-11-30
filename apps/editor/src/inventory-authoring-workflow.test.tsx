import {selectListTask} from './custom-page-test-controls';
import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {createProjectTemplate,loadProject,saveProject,readWebPlayerAppearance} from '@world-studio/project-domain';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:()=> <aside>原生静音预览另行验证</aside>}));
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));const change=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
it('creates editable inventory and variables in one history entry, cancels cleanly, authors cost/feedback and continues after save',()=>{
 const base=createProjectTemplate('我的游戏','inventory-authoring');let project=base;function Host(){const[p,setP]=useState(base);project=p;return <PlayerAppearanceSettings project={p} onChange={setP} onDirtyChange={vi.fn()}/>;}render(<Host/>);click('自定义页面');click('＋ 新建页面');click('新建可编辑背包');change('背包名称','我的道具袋');click('取消创建背包');expect(screen.getByRole('button',{name:'应用玩家外观'})).toBeDisabled();expect(project.variables).toEqual(base.variables);
 click('＋ 新建页面');click('新建可编辑背包');change('背包名称','我的道具袋');change('初始补给数量','3');click('创建背包并继续编辑');click('撤销外观调整');expect(screen.queryByRole('option',{name:'我的道具袋'})).toBeNull();click('重做外观调整');selectListTask('道具与操作');click('使用与效果');change('道具每次消耗','2');change('道具成功反馈','你恢复了体力。');fireEvent.click(screen.getByText('操作条件',{exact:true}));fireEvent.click(screen.getByLabelText('启用道具使用条件'));expect(screen.getByText('条件满足且持有足够数量时才可使用；不满足时保留按钮并显示原因。')).toBeInTheDocument();click('添加道具操作');change('道具操作文字','交给同伴');click('在共用详情放置操作按钮');click('应用玩家外观');const reopened=loadProject(saveProject(project)),pages=readWebPlayerAppearance(reopened)!.skin!.layout!.pages!,inventory=pages[0]!.lists![0]!.items[0]!.inventory!;expect(inventory.actions[0]).toMatchObject({cost:2,successText:'你恢复了体力。'});expect(inventory.actions[2]!.label).toBe('交给同伴');expect(pages[1]!.detailBindings!.actions).toHaveLength(3);expect(reopened.variables.variables).toHaveLength(base.variables.variables.length+4);expect(reopened.scripts).toEqual(base.scripts);
},20000);
