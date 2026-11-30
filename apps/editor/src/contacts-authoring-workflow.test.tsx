import {selectListTask} from './custom-page-test-controls';
import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {createProjectTemplate,loadProject,saveProject,readWebPlayerAppearance} from '@world-studio/project-domain';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:()=> <aside>静音真实播放器另行验证</aside>}));
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));const change=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
it('creates contacts and independent variables in one history entry, edits tiers/effects/slots and saves the authored workflow',()=>{
 const base=createProjectTemplate('旅伴创作','contacts-authoring');let project=base;function Host(){const[p,setP]=useState(base);project=p;return <PlayerAppearanceSettings project={p} onChange={setP} onDirtyChange={vi.fn()}/>;}render(<Host/>);click('自定义页面');click('＋ 新建页面');click('新建可编辑联系人');change('联系人册名称','旅途中的朋友');click('取消创建联系人');expect(screen.getByRole('button',{name:'应用玩家外观'})).toBeDisabled();expect(project.variables).toEqual(base.variables);
 click('＋ 新建页面');click('新建可编辑联系人');change('联系人册名称','旅途中的朋友');change('联系人配色','rose');click('创建联系人并继续编辑');click('撤销外观调整');expect(screen.queryByRole('option',{name:'旅途中的朋友'})).toBeNull();click('重做外观调整');selectListTask('联系人与关系');click('关系档位');change('联系人关系档位','relation_2');change('联系人关系名称','旅途伙伴');change('联系人关系门槛','35');click('互动与效果');change('联系人互动文字','分享见闻');change('联系人成功反馈','你们交换了旅途故事。');fireEvent.click(screen.getByText('互动变量效果 · 1/8',{exact:true}));change('变量动作值','8');click('添加联系人互动');change('联系人互动文字','一起休息');click('在资料页放置互动按钮');click('应用玩家外观');const reopened=loadProject(saveProject(project)),pages=readWebPlayerAppearance(reopened)!.skin!.layout!.pages!,contact=pages[0]!.lists![0]!.items[0]!.contact!;expect(contact.tiers[1]).toMatchObject({from:35,label:'旅途伙伴'});expect(contact.actions[0]).toMatchObject({label:'分享见闻',successText:'你们交换了旅途故事。',effects:[{value:8}]});expect(contact.actions[2]!.label).toBe('一起休息');expect(pages[1]!.detailBindings!.actions).toHaveLength(4);expect(reopened.variables.variables).toHaveLength(base.variables.variables.length+6);expect(reopened.scripts).toEqual(base.scripts);
},20000);
