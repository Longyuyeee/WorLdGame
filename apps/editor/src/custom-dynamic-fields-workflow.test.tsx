import {selectListTask} from './custom-page-test-controls';
import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,createWebCustomPage,createWebCustomPageList,createCustomListField,defaultCustomListFields,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,readWebPlayerAppearance,saveProject,loadProject} from '@world-studio/project-domain';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:()=> <aside>静音原生预览单独验证</aside>}));
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
const change=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
it('authors per-item bindings, common number format, conditions and discovery with history and saved fallback values',()=>{
 const base=createProjectTemplate('动态资料','dynamic-fields-workflow'),list={...createWebCustomPageList('layout_list_1'),fields:{...defaultCustomListFields(),definitions:[{...createCustomListField('field_count','数量','number'),suffix:'份',defaultValue:7}]},items:createWebCustomPageList('layout_list_1').items.map(i=>({...i,fieldValues:{field_count:3}}))},pages=[{...createWebCustomPage('page_1','动态资料'),lists:[list]}];
 const initial=applyWebPlayerAppearance({...base,variables:{...base.variables,variables:[{id:'count',name:'第一份数量',type:'number',scope:'story',defaultValue:0},{id:'count2',name:'第二份数量',type:'number',scope:'story',defaultValue:12},{id:'show',name:'显示资料',type:'boolean',scope:'story',defaultValue:true}]}},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages}}});let project=initial;
 function Host(){const[p,setP]=useState(initial);project=p;return <PlayerAppearanceSettings project={p} onChange={setP} onDirtyChange={vi.fn()}/>;}render(<Host/>);
 click('自定义页面');click('列表与数据 · 1');selectListTask('自定义字段');click('数据与条件');change('字段剧情变量','count');click('清除此字段数据与条件');expect(screen.getByLabelText('字段剧情变量')).toHaveValue('');click('撤销外观调整');expect(screen.getByLabelText('字段剧情变量')).toHaveValue('count');
 fireEvent.click(screen.getByText('此条目的字段显隐条件',{exact:true}));fireEvent.click(screen.getByLabelText('按条件控制当前用途'));change('条件1变量','show');change('条件1比较值','true');change('正在编辑的列表条目',list.items[1]!.button.id);change('字段剧情变量','count2');change('正在编辑的列表条目',list.items[0]!.button.id);expect(screen.getByLabelText('字段剧情变量')).toHaveValue('count');
 click('设计字段');fireEvent.click(screen.getByText('数值显示格式',{exact:true}));fireEvent.click(screen.getByLabelText('自定义字段数值格式'));change('字段小数位数','1');fireEvent.click(screen.getByLabelText('字段千位分隔'));selectListTask('搜索与分类');fireEvent.click(screen.getByText('按自定义字段筛选与排序',{exact:true}));change('列表查找字段','field_count');change('列表初始排序','field-desc');click('应用玩家外观');
 const saved=loadProject(saveProject(project)),actual=readWebPlayerAppearance(saved)!.skin!.layout!.pages![0]!.lists![0]!;expect(actual.items[0]!.fieldSources!.field_count).toEqual({variableId:'count',visibleWhen:{match:'all',rules:[{variableId:'show',operator:'eq',value:true}]}});expect(actual.items[1]!.fieldSources!.field_count!.variableId).toBe('count2');expect(actual.items.map(i=>i.fieldValues!.field_count)).toEqual([3,3]);expect(actual.fields!.definitions[0]!.numberFormat).toEqual({style:'decimal',digits:1,grouping:true});expect(actual.discovery!.sort).toBe('field-desc');expect(saved.scripts).toEqual(base.scripts);
 selectListTask('自定义字段');click('设计字段');click('移除此字段');click('撤销外观调整');expect(screen.getByLabelText('自定义字段名称')).toHaveValue('数量');click('数据与条件');expect(screen.getByLabelText('字段剧情变量')).toHaveValue('count');
},20000);
