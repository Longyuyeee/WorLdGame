import {useState} from 'react';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {applyWebPlayerAppearance,createProjectTemplate,createWebCustomPage,createWebCustomDetailPage,createWebCustomPageList,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,readWebPlayerAppearance,loadProject,saveProject,type CanonicalProject} from '@world-studio/project-domain';
import {captureCustomListComposition} from './custom-list-compositions';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
import {App} from './App';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({project}:{project:CanonicalProject|null})=><aside data-testid='variable-preview'>{JSON.stringify(project?.variables.variables)}</aside>}));
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
const field=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
function source(){
 const base=createProjectTemplate('组合变量创作','composition-variable-authoring'),root=createWebCustomPage('page_1','来源资料','info'),detail=createWebCustomDetailPage('page_2','共享详情'),list=createWebCustomPageList('layout_list_1');
 const variables={...base.variables,preservedFields:{authorNote:'保留元数据'},variables:[{id:'seen',name:'已读',type:'boolean',scope:'story',defaultValue:false},{id:'permit',name:'解锁',type:'boolean',scope:'story',defaultValue:false},{id:'score',name:'好感',type:'number',scope:'story',defaultValue:0},{id:'route',name:'路线',type:'string',scope:'story',defaultValue:'原路线'}]};
 const pages=[{...root,layout:{...root.layout,components:root.layout.components.map((c,i)=>i===0?{...c,textBinding:{variableId:'route',type:'string' as const,prefix:'',suffix:''}}:c)},lists:[{...list,items:list.items.map(item=>({...item,readVariableId:'seen',button:{...item.button,navigation:{kind:'page' as const,pageId:'page_2'},conditions:{enabled:{match:'all' as const,rules:[{variableId:'permit',operator:'eq' as const,value:true}]}},interaction:{then:'action' as const,operations:[{variableId:'score',operation:'add' as const,value:1}]}}}))}]},detail];
 return applyWebPlayerAppearance({...base,variables},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),pages},listCompositions:captureCustomListComposition([],pages,'page_1',list.id,variables.variables,'变量资料组合')}});
}
const open=()=>{click('自定义页面');click('模板与复用');click('资料组合模板 · 1');};
it('keeps new variable definitions in the real writing shell after leaving and reopening appearance settings',()=>{
 const base=source(),appearance=()=>fireEvent.click(within(screen.getByRole('navigation',{name:'主要功能'})).getByRole('button',{name:'游戏外观'}));render(<App initialProject={base}/>);appearance();open();field('对应变量：已读','$new');field('新变量名称：已读','外壳保存已读');field('新变量初始值：已读','true');click('采用整份资料组合');click('应用玩家外观');click('返回创作');appearance();open();
 expect(within(screen.getByLabelText('对应变量：已读')).getByRole('option',{name:'外壳保存已读 · 布尔 · 故事'})).toBeInTheDocument();
});
it('previews all typed new defaults and commits variables, pages and entry together with undo before and after applying and save/reopen',()=>{
 const base=source();let project=base;function Host(){const[p,setP]=useState(base);project=p;return <PlayerAppearanceSettings project={p} onDirtyChange={vi.fn()} onChange={setP}/>;}render(<Host/>);open();click('为全部角色新建变量');
 field('新变量名称：已读','新册已读');field('新变量初始值：已读','true');field('新变量名称：解锁','新册解锁');field('新变量初始值：解锁','true');field('新变量作用域：解锁','meta');field('新变量初始值：好感','-2.75');field('新变量作用域：好感','chapter');field('新变量初始值：路线','雨夜线');field('新变量作用域：路线','scene');
 const preview=within(screen.getByRole('dialog',{name:'资料组合模板'})).getByTestId('variable-preview');expect(preview).toHaveTextContent('新册已读');expect(preview).toHaveTextContent('-2.75');expect(preview).toHaveTextContent('雨夜线');expect(project).toEqual(base);
 click('采用整份资料组合');expect(project).toEqual(base);expect(screen.getByLabelText('正在编辑的自定义页面')).toHaveValue('page_3');click('撤销外观调整');expect(screen.getByLabelText('正在编辑的自定义页面')).toHaveValue('page_1');click('重做外观调整');click('应用玩家外观');
 expect(project.variables.variables).toHaveLength(8);expect(project.variables.preservedFields).toEqual(base.variables.preservedFields);expect(project.variables.variables.slice(0,4)).toEqual(base.variables.variables);const created=project.variables.variables.slice(4);expect(created.find(v=>v.name==='新册已读')!.defaultValue).toBe(true);expect(created.find(v=>v.name==='新册解锁')!.scope).toBe('meta');expect(created.find(v=>v.type==='number')).toMatchObject({defaultValue:-2.75,scope:'chapter'});expect(created.find(v=>v.type==='string')).toMatchObject({defaultValue:'雨夜线',scope:'scene'});
 const pages=readWebPlayerAppearance(project)!.skin!.layout!.pages!,item=pages[2]!.lists![0]!.items[0]!;expect(item.readVariableId).toBe(created.find(v=>v.name==='新册已读')!.id);expect(item.button.conditions!.enabled!.rules[0]!.variableId).toBe(created.find(v=>v.name==='新册解锁')!.id);expect(item.button.interaction!.operations[0]!.variableId).toBe(created.find(v=>v.type==='number')!.id);expect(pages[2]!.layout.components[0]!.textBinding!.variableId).toBe(created.find(v=>v.type==='string')!.id);expect(project.scripts).toEqual(base.scripts);
 click('撤销外观调整');click('应用玩家外观');expect(project.variables).toEqual(base.variables);expect(readWebPlayerAppearance(project)!.skin!.layout!.pages).toHaveLength(2);click('重做外观调整');click('应用玩家外观');expect(project.variables.variables).toHaveLength(8);const reopened=loadProject(saveProject(project));expect(reopened.variables).toEqual(project.variables);expect(readWebPlayerAppearance(reopened)).toEqual(readWebPlayerAppearance(project));
});
it('leaves no variables on cancel and creates only the roles still selected when mixing existing and new variables',()=>{
 const base=source();let project=base;render(<PlayerAppearanceSettings project={base} onDirtyChange={vi.fn()} onChange={p=>{project=p;}}/>);open();click('为全部角色新建变量');field('新变量名称：已读','暂存');click('关闭资料组合模板');expect(screen.getByRole('button',{name:'应用玩家外观'})).toBeDisabled();expect(project).toEqual(base);
 click('模板与复用');click('资料组合模板 · 1');field('对应变量：已读','$new');field('新变量名称：已读','只新建已读');field('对应变量：好感','$new');field('新变量名称：好感','稍后不采用');field('对应变量：好感','score');click('采用整份资料组合');click('应用玩家外观');expect(project.variables.variables).toHaveLength(5);expect(project.variables.variables.at(-1)!.name).toBe('只新建已读');expect(project.variables.variables.some(v=>v.name==='暂存'||v.name==='稍后不采用')).toBe(false);
});
it('blocks conflicting names and incomplete numeric input, skips drafts in static mode, and discards or restores shared drafts',()=>{
 const base=source();let project=base;function Host(){const[p,setP]=useState(base);project=p;return <PlayerAppearanceSettings project={p} onDirtyChange={vi.fn()} onChange={setP}/>;}render(<Host/>);open();field('对应变量：好感','$new');field('新变量名称：好感','已读');expect(screen.getByRole('button',{name:'采用整份资料组合'})).toBeDisabled();expect(screen.getByRole('dialog',{name:'资料组合模板'})).toHaveTextContent('已存在');field('新变量名称：好感','新好感');field('新变量初始值：好感','');expect(screen.getByRole('button',{name:'采用整份资料组合'})).toBeDisabled();
 field('资料组合变量模式','static');click('采用整份资料组合');click('应用玩家外观');expect(project.variables).toEqual(base.variables);
 click('模板与复用');click('资料组合模板 · 1');field('对应变量：已读','$new');field('新变量名称：已读','可以放弃');click('采用整份资料组合');click('放弃外观修改');expect(screen.getByRole('button',{name:'应用玩家外观'})).toBeDisabled();expect(project.variables).toEqual(base.variables);click('撤销外观调整');click('应用玩家外观');expect(project.variables.variables.at(-1)!.name).toBe('可以放弃');
});
