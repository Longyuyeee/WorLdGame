import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {createProjectTemplate,readWebPlayerAppearance,loadProject,saveProject,type CanonicalProject} from '@world-studio/project-domain';
import {PlayerAppearanceSettings} from './PlayerAppearanceSettings';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:()=> <aside>原生静音预览单独核对</aside>}));
const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name}));
const field=(name:string,value:string)=>fireEvent.change(screen.getByLabelText(name),{target:{value}});
function start(){click('自定义页面');click('＋ 新建页面');click('新建线索列表页面');click('使用图文排版');}
it('authors selected word styles, mixed blocks and device-specific images, then saves and reopens the shared detail',()=>{
 const base=createProjectTemplate('图文线索','rich-workflow');let project:CanonicalProject=base;function Host(){const[p,setP]=useState(base);project=p;return <PlayerAppearanceSettings project={p} onDirtyChange={vi.fn()} onChange={setP}/>;}render(<Host/>);start();field('内容块文字','夜车驶过广播室。');const input=screen.getByLabelText('内容块文字') as HTMLTextAreaElement;input.setSelectionRange(4,7);fireEvent.select(input);click('加粗');field('所选文字颜色','#7855bc');click('应用文字颜色');expect(screen.getByLabelText('文字块格式预览').querySelector('span[style*=bold]')).toHaveTextContent('广播室');
 field('新内容块类型','heading');click('插入内容块');field('内容块文字','调查记录');field('文字块对齐','center');field('新内容块类型','image');click('插入内容块');field('正文配图说明','窗外的月台');field('配图手机高度','160');field('配图宽度','85');field('新内容块类型','list');click('插入内容块');field('内容块文字','核对车票\n确认时刻');click('新建并用于本列表的共用详情页');click('应用玩家外观');
 const pages=readWebPlayerAppearance(project)!.skin!.layout!.pages!,content=pages[0]!.lists![0]!.items[0]!.detailContent!;expect(content.blocks).toHaveLength(4);expect(content.blocks[0]).toMatchObject({runs:[{text:'夜车驶过',bold:false},{text:'广播室',bold:true,color:'#7855bc'},{text:'。',bold:false}]});expect(content.blocks[2]).toMatchObject({kind:'image',caption:'窗外的月台',mobileHeight:160,width:85});expect(pages[1]!.detailBindings!.body).toBeTruthy();expect(project.scripts).toEqual(base.scripts);expect(readWebPlayerAppearance(loadProject(saveProject(project)))!.skin).toEqual(readWebPlayerAppearance(project)!.skin);
});
it('copies and reorders blocks independently, undoes removal and plain conversion, and preserves another entry',()=>{
 render(<PlayerAppearanceSettings project={createProjectTemplate('图文历史','rich-history')} onDirtyChange={vi.fn()} onChange={vi.fn()}/>);start();field('内容块文字','原始正文');click('复制内容块');field('内容块文字','副本独立正文');click('上移内容块');click('移除内容块');expect(screen.getByLabelText('内容块文字')).toHaveValue('原始正文');click('撤销外观调整');expect(screen.getByRole('navigation',{name:'详情内容块'})).toHaveTextContent('副本独立正文');fireEvent.click(screen.getByText('改回纯文本',{exact:true}));click('转为纯文本');expect(screen.getByLabelText('列表条目详情正文')).toHaveValue('副本独立正文\n原始正文');click('撤销外观调整');expect(screen.queryByLabelText('列表条目详情正文')).toBeNull();field('正在编辑的列表条目','layout_item_2');expect(screen.getByLabelText('列表条目详情正文')).toHaveValue('');expect(screen.getByRole('button',{name:'使用图文排版'})).toBeInTheDocument();
});
