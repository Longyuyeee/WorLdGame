import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {withProjectSettings} from '@world-studio/gal-settings';
import {createProjectTemplate,createWebCustomPage,applyWebPlayerAppearance,defaultWebPlayerLayout,defaultWebPlayerSkin,DEFAULT_WEB_PLAYER_APPEARANCE,type WebLayoutComponent} from '@world-studio/project-domain';
import {PlayerShell} from './PlayerShell';
afterEach(()=>{vi.restoreAllMocks();localStorage.clear();});
function fixture(){vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(1000);vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(600);vi.spyOn(HTMLDialogElement.prototype,'showModal').mockImplementation(function(this:HTMLDialogElement){this.setAttribute('open','');});vi.spyOn(HTMLDialogElement.prototype,'close').mockImplementation(function(this:HTMLDialogElement){this.removeAttribute('open');});
 const base=createProjectTemplate('自定义页面','custom-pages-shell'),id=base.manifest.entrySceneId,phone=createWebCustomPage('page_1','手机','phone'),info=createWebCustomPage('page_2','线索','info'),button:WebLayoutComponent={...phone.layout.components[2]!,id:'layout_open',text:'打开手机',action:'preferences',navigation:{kind:'page',pageId:'page_1'}};
 const details={...phone.layout.components[2]!,id:'layout_details',text:'查看线索',navigation:{kind:'page' as const,pageId:'page_2'},desktop:{...phone.layout.components[2]!.desktop,y:-28}};
 const pages=[{...phone,layout:{...phone.layout,components:[...phone.layout.components,details]}},info];
 const project={...base,settings:withProjectSettings(base.settings,{text:{revealMode:'instant'}}),variables:{schemaVersion:1 as const,variables:[{id:'score',name:'线索数',type:'number',scope:'story',defaultValue:0}]},scripts:{[id]:{...base.scripts[id]!,statements:[{id:'one',kind:'narration' as const,textId:'words_one',text:'仍然停留在这一句。'},{id:'two',kind:'narration' as const,textId:'words_two',text:'下一句。'},{id:'end',kind:'end' as const,endingName:'完成'}]}}};
 const skin={...defaultWebPlayerSkin(),layout:{...defaultWebPlayerLayout(),title:{...defaultWebPlayerLayout().title,enabled:true,components:[button]},reading:{...defaultWebPlayerLayout().reading,enabled:true,components:[button]},pages}};
 return {project:applyWebPlayerAppearance(project,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin}),skin,base:project};
}
it('opens from title and reading, links pages, goes back and restores the originating line and focus',async()=>{
 const {project}=fixture(),{container}=render(<PlayerShell project={project}/>);fireEvent.click(screen.getByRole('button',{name:'打开手机'}));expect(screen.getByRole('dialog',{name:'手机'})).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'关闭页面'}));await waitFor(()=>expect(screen.getByRole('button',{name:'打开手机'})).toHaveFocus());fireEvent.click(screen.getByRole('button',{name:'开始故事'}));const hash=container.querySelector('main')!.dataset.runtimeStateHash,entry=screen.getByRole('button',{name:'打开手机'});fireEvent.click(entry);fireEvent.click(screen.getByRole('button',{name:'查看线索'}));expect(screen.getByRole('dialog',{name:'线索'})).toBeInTheDocument();fireEvent.keyDown(window,{key:'Enter'});expect(container.querySelector('main')!.dataset.runtimeStateHash).toBe(hash);fireEvent.keyDown(screen.getByRole('dialog',{name:'线索'}),{key:'Escape'});expect(screen.getByRole('dialog',{name:'手机'})).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'关闭页面'}));await waitFor(()=>expect(entry).toHaveFocus());expect(container.querySelector('main')!.dataset.runtimeStateHash).toBe(hash);expect(screen.getByRole('button',{name:'继续下一句'})).toHaveTextContent('仍然停留在这一句。');
});
it('keeps back and close accessible in compact navigation and restores their originating buttons',async()=>{
 const f=fixture(),pages=f.skin.layout.pages.map(page=>({...page,headerMode:'compact' as const}));
 const project=applyWebPlayerAppearance(f.base,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...f.skin,layout:{...f.skin.layout,pages}}});
 render(<PlayerShell project={project}/>);
 const entry=screen.getByRole('button',{name:'打开手机'});
 fireEvent.click(entry);
 const home=screen.getByRole('dialog',{name:'手机'});
 expect(home).toHaveAttribute('data-custom-header','compact');
 expect(within(home).queryByRole('heading')).toBeNull();
 const link=within(home).getByRole('button',{name:'查看线索'});
 fireEvent.click(link);
 const detail=screen.getByRole('dialog',{name:'线索'});
 fireEvent.click(within(detail.querySelector('header')!).getByRole('button',{name:'返回上一页'}));
 const returned = within(screen.getByRole('dialog',{name:'手机'}));
 await waitFor(()=>expect(returned.getByRole('button',{name:'查看线索'})).toHaveFocus());
 fireEvent.click(returned.getByRole('button',{name:'关闭页面'}));
 await waitFor(()=>expect(entry).toHaveFocus());
});
it('renders inline background art as a decorative image behind the custom page',()=>{
 const f=fixture(),[phone,info]=f.skin.layout.pages;
 const media={assetId:'harbor',displayName:'夜港',mimeType:'image/png',url:'data:image/png;base64,iVBORw0KGgo='};
 const asset={assetId:media.assetId,kind:'background',displayName:media.displayName,
  source:{digest:`sha256:${'a'.repeat(64)}`,byteLength:8,mimeType:media.mimeType},
  assetIndexMetadata:{inspection:{status:'pass',width:1,height:1}}};
 const source={...f.base,assets:{...f.base.assets,assets:[asset]}};
 const project=applyWebPlayerAppearance(source,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...f.skin,layout:{...f.skin.layout,pages:[{...phone!,backgroundAssetId:media.assetId},info!]}}});
 render(<PlayerShell project={project} mediaAssets={[media]}/>);
 fireEvent.click(screen.getByRole('button',{name:'打开手机'}));
 const dialog=screen.getByRole('dialog',{name:'手机'}),background=dialog.querySelector('.player-custom-page-background');
 expect(background).toHaveAttribute('aria-hidden','true');
 expect(background?.querySelector('img')).toHaveAttribute('src',media.url);
});
it('executes a page variable group once before navigating and shows the new value without advancing story',async()=>{
 const f=fixture(),pages=f.skin.layout.pages,info=pages[1]!,phone=pages[0]!,get={...phone.layout.components.at(-1)!,text:'获得线索并查看',interaction:{then:'action' as const,operations:[{variableId:'score',operation:'add' as const,value:1}]}},value={...info.layout.components[0]!,id:'layout_value',text:'线索暂不可用',textBinding:{type:'number' as const,format:'decimal' as const,digits:0,grouping:false,variableId:'score',prefix:'线索数：',suffix:''}};
 const project=applyWebPlayerAppearance(f.base,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...f.skin,layout:{...f.skin.layout,pages:[{...phone,layout:{...phone.layout,components:[get]}},{...info,layout:{...info.layout,components:[value]}}]}}});render(<PlayerShell project={project}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));fireEvent.click(screen.getByRole('button',{name:'打开手机'}));fireEvent.click(screen.getByRole('button',{name:'获得线索并查看'}));await waitFor(()=>expect(screen.getByRole('dialog',{name:'线索'})).toBeInTheDocument());expect(within(screen.getByRole('dialog',{name:'线索'})).getByText('线索数：1')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'关闭页面'}));expect(screen.getByRole('button',{name:'继续下一句'})).toHaveTextContent('仍然停留在这一句。');
});
it('disables entries to inactive pages and back navigation at the origin without triggering their fallback actions',()=>{
 const f=fixture(),p=f.skin.layout.pages[0]!,project=applyWebPlayerAppearance(f.base,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...f.skin,layout:{...f.skin.layout,pages:[{...p,layout:{...p.layout,enabled:false}},f.skin.layout.pages[1]!]}}});render(<PlayerShell project={project}/>);expect(screen.getByRole('button',{name:'打开手机'})).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'打开手机'}));expect(screen.queryByRole('dialog',{name:'玩家设置'})).toBeNull();
});

it("executes exactly the selected button-event branch and tests it again against saved story variables", async () => {
 const f=fixture(),[phone,info]=f.skin.layout.pages;
 const get:WebLayoutComponent={...phone!.layout.components.at(-1)!,text:"检查一次灯柜",
  interaction:{then:"action",operations:[{variableId:"score",operation:"add",value:1}],
   event:{match:"all",groups:[{match:"all",rules:[{variableId:"score",operator:"eq",value:0}]}],otherwise:{then:"none",operations:[]}}}};
 const reading=f.skin.layout.reading;
 const project=applyWebPlayerAppearance(f.base,{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...f.skin,layout:{...f.skin.layout,reading,pages:[{...phone!,layout:{...phone!.layout,components:[get]}},info!]}}});
 const {container}=render(<PlayerShell project={project}/>);
 fireEvent.click(screen.getByRole("button",{name:"开始故事"}));
 fireEvent.click(screen.getByRole("button",{name:"打开手机"}));
 fireEvent.click(screen.getByRole("button",{name:get.text}));
 await screen.findByRole("dialog",{name:"线索"});
 fireEvent.keyDown(screen.getByRole("dialog",{name:"线索"}),{key:"Escape"});
 const original=screen.getByRole("dialog",{name:"手机"}), cursor=container.querySelector("main")!.dataset.historyCursor;
 fireEvent.click(within(original).getByRole("button",{name:get.text}));
 expect(screen.getByRole("dialog",{name:"手机"})).toBeInTheDocument();
 expect(screen.queryByRole("dialog",{name:"线索"})).toBeNull();
 expect(container.querySelector("main")!.dataset.historyCursor).toBe(cursor);
});
