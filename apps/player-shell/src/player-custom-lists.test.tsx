import {createCustomCardCanvas,updateCustomCardPartBox} from '@world-studio/project-domain';
import {createCustomRichBlock,customRichRun} from '@world-studio/project-domain';
import {defaultCustomListPresentation,customListPresentationStart,createCustomListField,defaultCustomListFields,readWebPlayerAppearance} from '@world-studio/project-domain';
import {defaultCustomListDiscovery,createWebCustomDetailPage} from '@world-studio/project-domain';
import {fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import {withProjectSettings} from '@world-studio/gal-settings';
import {createProjectTemplate,createWebCustomPage,createWebCustomPageList,createWebCustomListItem,applyWebPlayerAppearance,defaultWebLayoutContainerSettings,defaultWebLayoutSizingRules,defaultWebPlayerLayout,defaultWebPlayerSkin,loadProject,migrateS0Project,DEFAULT_WEB_PLAYER_APPEARANCE,type WebCustomPageList,type WebLayoutComponent} from '@world-studio/project-domain';
import {PlayerShell} from './PlayerShell';
import {PlayerCustomList} from './PlayerCustomList';
afterEach(()=>{vi.restoreAllMocks();localStorage.clear();});
function fixture(transform:(list:WebCustomPageList)=>WebCustomPageList=list=>list,shared=false){
  vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(1000);vi.spyOn(HTMLElement.prototype,'clientHeight','get').mockReturnValue(600);
  vi.spyOn(HTMLDialogElement.prototype,'showModal').mockImplementation(function(this:HTMLDialogElement){this.setAttribute('open','');});vi.spyOn(HTMLDialogElement.prototype,'close').mockImplementation(function(this:HTMLDialogElement){this.removeAttribute('open');});
  const base=createProjectTemplate('线索册','custom-list-shell'),scene=base.manifest.entrySceneId,listPage=createWebCustomPage('page_1','线索册'),details=shared?createWebCustomDetailPage('page_2','来信详情'):createWebCustomPage('page_2','来信详情','info'),list=transform({...createWebCustomPageList('layout_list_1'),items:Array.from({length:10},(_,i)=>{const item=createWebCustomListItem('layout_item_'+(i+1),'线索'+(i+1));return {...item,button:{...item.button,navigation:{kind:'page' as const,pageId:'page_2'}}};})});
  const entry={...createWebCustomListItem('layout_entry','打开线索册').button,id:'layout_entry',text:'打开线索册',action:'menu' as const,navigation:{kind:'page' as const,pageId:'page_1'}},layout=defaultWebPlayerLayout();
  return applyWebPlayerAppearance({...base,settings:withProjectSettings(base.settings,{text:{revealMode:'instant'}}),variables:{schemaVersion:1,variables:[{id:'seen',type:'boolean',name:'来信已读',scope:'story',defaultValue:false},{id:'unlocked',type:'boolean',name:'已解锁',scope:'story',defaultValue:false}]},scripts:{[scene]:{...base.scripts[scene]!,statements:[{id:'one',kind:'narration',textId:'line_one',text:'我停在这里，查看线索。'},{id:'two',kind:'narration',textId:'line_two',text:'故事的下一句。'},{id:'end',kind:'end',endingName:'完成'}]}}},{...DEFAULT_WEB_PLAYER_APPEARANCE,skin:{...defaultWebPlayerSkin(),layout:{...layout,reading:{...layout.reading,enabled:true,components:[entry]},pages:[{...listPage,lists:[list]},details]}}});
}
const row=(title:string)=>screen.getByRole('button',{name:title});
it('returns to the pending choice when resizing hides the custom page entry',async()=>{
 const width=window.innerWidth;
 window.innerWidth=390;
 try{
  const base=fixture(), appearance=readWebPlayerAppearance(base)!, skin=appearance.skin!, layout=skin.layout!;
  const entry=layout.reading.components[0]!;
  const reading={...layout.reading,components:[{...entry,viewportRules:[{
   id:'viewport_hide_wide',name:'宽画幅隐藏入口',range:{minWidth:801,maxWidth:null,minHeight:null,maxHeight:null},patch:{visibility:'hide'},
  }]}]};
  const story=loadProject(migrateS0Project({schemaVersion:0,id:'choice_page_return',title:'站台来信',entrySceneId:'station',characters:[],scenes:[
   {id:'station',title:'站台',statements:[{id:'mail_choice',kind:'choice',prompt:'把信交给谁？',
    options:[{id:'mail_left',label:'留给守夜人',targetSceneId:'stay'},{id:'mail_right',label:'带去下一站',targetSceneId:'leave'}]}]},
   {id:'stay',title:'留在站台',statements:[{id:'stay_end',kind:'end',endingName:'守夜'}]},
   {id:'leave',title:'列车启程',statements:[{id:'leave_end',kind:'end',endingName:'远行'}]},
  ]}).files);
  const project=applyWebPlayerAppearance(story,{...appearance,skin:{...skin,layout:{...layout,reading}}});
  const {container}=render(<PlayerShell project={project}/>);
  fireEvent.click(row('开始故事'));
  const pending=container.querySelector('main')!.dataset.runtimeStateHash;
  fireEvent.click(row('打开线索册'));
  window.innerWidth=960;
  fireEvent(window,new Event('resize'));
  await waitFor(()=>expect(screen.queryByRole('button',{name:'打开线索册'})).toBeNull());
  fireEvent.click(row('关闭页面'));
  expect(row('留给守夜人')).toHaveFocus();
  expect(container.querySelector('main')!.dataset.runtimeStateHash).toBe(pending);
 }finally{window.innerWidth=width;}
});
it('returns from details to the same list scroll position and selected row without advancing story',async()=>{
  const{container}=render(<PlayerShell project={fixture()}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));const before=container.querySelector('main')!.dataset.runtimeStateHash;
  fireEvent.click(screen.getByRole('button',{name:'打开线索册'}));const scroll=screen.getByLabelText('线索列表滚动内容');scroll.scrollTop=260;fireEvent.scroll(scroll);fireEvent.click(row('线索6'));expect(screen.getByRole('dialog',{name:'来信详情'})).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'← 返回上一页'}));
  await waitFor(()=>expect(row('线索6')).toHaveFocus());expect(screen.getByLabelText('线索列表滚动内容').scrollTop).toBe(260);fireEvent.click(screen.getByRole('button',{name:'关闭页面'}));expect(screen.getByRole('button',{name:'继续下一句'})).toHaveTextContent('我停在这里');expect(container.querySelector('main')!.dataset.runtimeStateHash).toBe(before);
});
it('restores focus and scroll after returning through a custom page component link',async()=>{
 const base=fixture(), appearance=readWebPlayerAppearance(base)!, skin=appearance.skin!, layout=skin.layout!;
 const [source,detail]=layout.pages!;
 const link={...createWebCustomListItem('layout_detail_link','阅读原始来信').button,
  navigation:{kind:'page' as const,pageId:detail!.id}};
 const excerpt:WebLayoutComponent={
  id:'layout_note',kind:'text',name:'档案注记',text:'这一段全文需要保留阅读位置。'.repeat(10),
  assetId:'',fit:'contain',action:'resume',desktop:link.desktop,mobile:null,
  sizing:{desktop:{...defaultWebLayoutSizingRules(),textFlow:{wrap:'wrap',overflow:'expand',maxLines:2}},mobile:null},
 };
 const sourceLayout={...source!.layout,components:[...source!.layout.components,excerpt,link],containers:[{
  id:'container_letters',name:'信件区',enabled:true,members:[excerpt,link].map(row=>({id:row.id,width:null,height:240,align:'inherit' as const})),
  desktop:{...defaultWebLayoutContainerSettings(),box:{anchor:'top-left' as const,x:0,y:0,width:100,height:20},
   heightMode:'fixed' as const,overflow:'scroll' as const},mobile:null,
 }]};
 const project=applyWebPlayerAppearance(base,{...appearance,skin:{...skin,layout:{...layout,pages:[{...source!,layout:sourceLayout},detail!]}}});
 render(<PlayerShell project={project}/>);
 fireEvent.click(row('开始故事'));
 fireEvent.click(row('打开线索册'));
 const scroller=screen.getByRole('group',{name:'信件区'});
 scroller.scrollTop=68;
 fireEvent.click(row('展开全文：档案注记'));
 fireEvent.scroll(screen.getByRole('region',{name:'全文正文'}),{target:{scrollTop:29}});
 fireEvent.click(row('收起全文'));
 fireEvent.click(row('阅读原始来信'));
 expect(screen.getByRole('dialog',{name:'来信详情'})).toBeVisible();
 fireEvent.click(row('← 返回上一页'));
 await waitFor(()=>expect(row('阅读原始来信')).toHaveFocus());
 expect(screen.getByRole('group',{name:'信件区'}).scrollTop).toBe(68);
 fireEvent.click(row('展开全文：档案注记'));
 expect(screen.getByRole('region',{name:'全文正文'}).scrollTop).toBe(29);
});
it('marks a read flag before opening details and renders its saved variable state on return',async()=>{
  render(<PlayerShell project={fixture(list=>({...list,items:list.items.map((item,i)=>i===0?{...item,readVariableId:'seen'}:item)}))}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));fireEvent.click(screen.getByRole('button',{name:'打开线索册'}));expect(row('线索1')).toHaveTextContent('未读');fireEvent.click(row('线索1'));
  await waitFor(()=>expect(screen.getByRole('dialog',{name:'来信详情'})).toBeInTheDocument());fireEvent.click(screen.getByRole('button',{name:'← 返回上一页'}));expect(row('线索1')).toHaveTextContent('已读');expect(row('线索1')).toHaveAttribute('aria-pressed','true');fireEvent.click(screen.getByRole('button',{name:'关闭页面'}));expect(screen.getByRole('button',{name:'继续下一句'})).toHaveTextContent('我停在这里');
});
it('hides undiscovered rows, disables locked cards, and shows an authored empty state without a fallback action',()=>{
  const condition={match:'all' as const,rules:[{variableId:'unlocked',operator:'eq' as const,value:true}]};
  const{unmount}=render(<PlayerShell project={fixture(list=>({...list,items:list.items.slice(0,2).map((item,i)=>({...item,button:{...item.button,conditions:i?{visible:condition}:{enabled:condition}}}))}))}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));fireEvent.click(screen.getByRole('button',{name:'打开线索册'}));expect(row('线索1')).toBeDisabled();expect(screen.queryByRole('button',{name:'线索2'})).toBeNull();fireEvent.click(row('线索1'));expect(screen.queryByRole('dialog',{name:'来信详情'})).toBeNull();unmount();
  render(<PlayerShell project={fixture(list=>({...list,showLocked:false,emptyText:'等待发现新的线索。',items:list.items.map(item=>({...item,button:{...item.button,conditions:{enabled:condition}}}))}))}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));fireEvent.click(screen.getByRole('button',{name:'打开线索册'}));expect(within(screen.getByRole('dialog',{name:'线索册'})).getByText('等待发现新的线索。')).toBeInTheDocument();
});

it('keeps read-only rows on the list and blocks a missing read variable instead of running navigation',async()=>{
 const {unmount}=render(<PlayerShell project={fixture(list=>({...list,items:[{...list.items[0]!,readVariableId:'seen',button:Object.fromEntries(Object.entries(list.items[0]!.button).filter(([key])=>key!=='navigation')) as unknown as typeof list.items[0]['button']}]}))}/>);
 fireEvent.click(screen.getByRole('button',{name:'开始故事'}));fireEvent.click(screen.getByRole('button',{name:'打开线索册'}));fireEvent.click(row('线索1'));await waitFor(()=>expect(row('线索1')).toHaveTextContent('已读'));expect(screen.getByRole('dialog',{name:'线索册'})).toBeInTheDocument();unmount();
 render(<PlayerShell project={fixture(list=>({...list,items:[{...list.items[0]!,readVariableId:'missing'}]}))}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));fireEvent.click(screen.getByRole('button',{name:'打开线索册'}));expect(row('线索1')).toBeDisabled();fireEvent.click(row('线索1'));expect(screen.queryByRole('dialog',{name:'来信详情'})).toBeNull();
});

it('restores the clicked row in an editor preview while leaving fresh preview creation free to retain author focus',async()=>{
 render(<PlayerShell project={fixture()} editorPreview={{autoStart:true,initialCustomPage:'page_1'}}/>);fireEvent.click(row('线索6'));fireEvent.click(screen.getByRole('button',{name:'← 返回上一页'}));await waitFor(()=>expect(row('线索6')).toHaveFocus());
});

it('combines search/category/sort, restores lookup and scroll after details, and renders each selected item in one template',async()=>{
 const project=fixture(list=>({...list,discovery:{...defaultCustomListDiscovery(),categories:[{id:'category_1',name:'来信'}]},items:list.items.map((item,i)=>({...item,categoryId:i%2?'':'category_1',detailText:'独立正文'+(i+1),readVariableId:i===0?'seen':''}))}),true);
 render(<PlayerShell project={project} editorPreview={{autoStart:true,initialCustomPage:'page_1'}}/>);
 fireEvent.change(screen.getByLabelText('线索列表搜索'),{target:{value:'线索'}});fireEvent.change(screen.getByLabelText('线索列表分类'),{target:{value:'category_1'}});fireEvent.change(screen.getByLabelText('线索列表排序'),{target:{value:'title-desc'}});
 expect(screen.queryByRole('button',{name:'线索2'})).toBeNull();expect(within(screen.getByRole('region',{name:'线索列表'})).getByRole('status')).toHaveTextContent('5 / 10');const scroll=screen.getByLabelText('线索列表滚动内容');scroll.scrollTop=140;fireEvent.scroll(scroll);fireEvent.click(row('线索3'));
 expect(screen.getByLabelText('详情正文')).toHaveTextContent('独立正文3');expect(screen.getByText('来信')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'← 返回上一页'}));await waitFor(()=>expect(row('线索3')).toHaveFocus());expect(screen.getByLabelText('线索列表搜索')).toHaveValue('线索');expect(screen.getByLabelText('线索列表分类')).toHaveValue('category_1');expect(screen.getByLabelText('线索列表排序')).toHaveValue('title-desc');expect(screen.getByLabelText('线索列表滚动内容').scrollTop).toBe(140);
 fireEvent.click(row('线索1'));await waitFor(()=>expect(screen.getByLabelText('详情正文')).toHaveTextContent('独立正文1'));fireEvent.click(screen.getByRole('button',{name:'← 返回上一页'}));expect(row('线索1')).toHaveTextContent('已读');
});
it('returns safely when marking read removes the active unread row, and clears empty results in one click',async()=>{
 render(<PlayerShell project={fixture(list=>({...list,discovery:defaultCustomListDiscovery(),items:[{...list.items[0]!,readVariableId:'seen',detailText:'阅读后离开未读列表。'}]}),true)} editorPreview={{autoStart:true,initialCustomPage:'page_1'}}/>);
 fireEvent.change(screen.getByLabelText('线索列表状态'),{target:{value:'unread'}});fireEvent.click(row('线索1'));await waitFor(()=>expect(screen.getByLabelText('详情正文')).toHaveTextContent('阅读后离开'));fireEvent.click(screen.getByRole('button',{name:'← 返回上一页'}));await waitFor(()=>expect(screen.getByLabelText('线索列表搜索')).toHaveFocus());expect(screen.getByText('没有找到符合条件的资料。')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'清除筛选'}));expect(row('线索1')).toHaveTextContent('已读');
});
it('uses an author-selected source item when previewing a shared detail directly',()=>{
 render(<PlayerShell project={fixture(list=>({...list,items:list.items.map((item,i)=>({...item,detailText:'正文'+i}))}),true)} editorPreview={{autoStart:true,initialCustomPage:'page_2',initialCustomListItem:{pageId:'page_1',listId:'layout_list_1',itemId:'layout_item_6'}}}/>);expect(screen.getByLabelText('详情正文')).toHaveTextContent('正文5');expect(screen.getByText('线索6')).toBeInTheDocument();
});

it('renders authored parts/order, toolbar colors and labels while preserving read actions and shared details',async()=>{
 const base=defaultCustomListPresentation(),presentation={...base,labels:{...base.labels,read:'已经查看',unread:'新发现'},toolbar:{...base.toolbar,background:'#203b46',color:'#ffffff'},card:{...base.card,desktop:{...base.card.desktop,layout:'image-right' as const,order:['title','status'] as const,parts:{...base.card.desktop.parts,title:{...base.card.desktop.parts.title,fontSize:26,color:'#246677'}}}}};
 const{container}=render(<PlayerShell project={fixture(list=>({...list,presentation,items:list.items.map((item,i)=>i===0?{...item,readVariableId:'seen'}:item)}),true)} editorPreview={{autoStart:true,initialCustomPage:'page_1'}}/>);
 const button=row('线索1');expect(button.querySelector('.custom-list-card')).toHaveAttribute('data-card-layout','image-right');expect([...button.querySelectorAll('[data-card-part]')].map(el=>el.getAttribute('data-card-part'))).toEqual(['title','status']);expect(button.querySelector('[data-card-part=title]')).toHaveStyle({fontSize:'26px',color:'#246677'});expect(button).toHaveTextContent('新发现');expect(container.querySelector('[data-custom-list]')!.getAttribute('style')).toContain('--list-tool-background: #203b46');fireEvent.click(button);await waitFor(()=>expect(screen.getByRole('dialog',{name:'来信详情'})).toBeInTheDocument());fireEvent.click(screen.getByRole('button',{name:'← 返回上一页'}));expect(row('线索1')).toHaveTextContent('已经查看');
});
it('uses mobile and individual card designs, hides missing thumbnails when chosen, and keeps picture-only cards accessible',()=>{
 const width=window.innerWidth;window.innerWidth=390;try{
 const presentation=customListPresentationStart('image-top'),mobile={...presentation.card.desktop,layout:'text' as const,order:[]},individual={...presentation.card.desktop,layout:'image-right' as const,imageFallback:false,order:['title'] as const};
 const{unmount}=render(<PlayerShell project={fixture(list=>({...list,presentation:{...presentation,card:{desktop:presentation.card.desktop,mobile}},items:list.items.map((item,i)=>i===0?{...item,cardLayout:{desktop:individual,mobile:null}}:item)}))} editorPreview={{autoStart:true,initialCustomPage:'page_1'}}/>);
 expect(row('线索1').querySelector('.custom-list-card')).toHaveAttribute('data-card-layout','image-right');expect(row('线索1').querySelector('.custom-card-image')).toBeNull();expect(row('线索2').querySelector('.custom-list-card')).toHaveAttribute('data-card-layout','text');expect(row('线索2').querySelectorAll('[data-card-part]')).toHaveLength(0);expect(row('线索2')).toHaveAccessibleName('线索2');unmount();
 }finally{window.innerWidth=width;}
});
it('opens only clipped mobile summaries and restores focus and scroll without activating the card',async()=>{
 const width=window.innerWidth;window.innerWidth=390;
 try{
  const description='沿着月台向北，最后一扇窗里留着一盏灯。'.repeat(6);
  vi.spyOn(HTMLElement.prototype,'scrollHeight','get').mockImplementation(function(this:HTMLElement){
   return this.matches('[data-card-part=description]')&&this.textContent===description?this.clientHeight+30:this.clientHeight;
  });
  const project=fixture(list=>({...list,presentation:{...defaultCustomListPresentation(),expandSummaryOnMobile:true},items:list.items.map((item,i)=>i===0?{...item,description}:item)}),true);
  render(<PlayerShell project={project} editorPreview={{autoStart:true,initialCustomPage:'page_1'}}/>);
  const scroll=screen.getByLabelText('线索列表滚动内容'),card=row('线索1'),trigger=row('展开摘要：线索1');
  expect(screen.queryByRole('button',{name:'展开摘要：线索2'})).toBeNull();
  expect(card).not.toContainElement(trigger);
  scroll.scrollTop=73;
  fireEvent.click(trigger);
  const body=screen.getByRole('region',{name:'全文正文'});
  expect(body).toHaveTextContent(description);
  expect(card.closest('[data-custom-item]')).not.toHaveAttribute('data-active');
  expect(screen.queryByRole('dialog',{name:'来信详情'})).toBeNull();
  scroll.scrollTop=0;
  fireEvent.keyDown(body,{key:'Escape'});
  expect(scroll.scrollTop).toBe(73);
  expect(trigger).toHaveFocus();
  fireEvent.click(card);
  expect(screen.getByRole('dialog',{name:'来信详情'})).toBeInTheDocument();
  fireEvent.click(row('← 返回上一页'));
  await waitFor(()=>expect(row('线索1')).toHaveFocus());
  fireEvent.click(row('展开摘要：线索1'));
  window.innerWidth=960;
  fireEvent(window,new Event('resize'));
  expect(screen.queryByRole('button',{name:'展开摘要：线索1'})).toBeNull();
  expect(screen.getByRole('region',{name:'全文正文'})).toHaveTextContent(description);
  fireEvent.click(row('收起全文'));
  expect(row('线索1')).toHaveFocus();
 }finally{window.innerWidth=width;}
});
it('lets the player finish an open summary when a condition removes its card',()=>{
 const description='沿着月台向北，最后一扇窗里留着一盏灯。'.repeat(6);
 const project=fixture(list=>({...list,presentation:{...defaultCustomListPresentation(),expandSummaryOnMobile:true},
  items:list.items.map((item,i)=>i!==0?item:{...item,description,button:{...item.button,conditions:{
   visible:{match:'all',rules:[{variableId:'unlocked',operator:'eq',value:true}]}
  }}})}));
 const list=readWebPlayerAppearance(project)!.skin!.layout!.pages![0]!.lists![0]!;
 vi.spyOn(HTMLElement.prototype,'scrollHeight','get').mockImplementation(function(this:HTMLElement){
  return this.matches('[data-card-part=description]')?this.clientHeight+30:this.clientHeight;
 });
 const views={current:new Map()}, navigate=vi.fn();
 const draw=(unlocked:boolean)=><dialog open aria-label="线索册">
  <PlayerCustomList list={list} pageId="page_1" rect={{left:0,top:0,width:390,height:300}} compact views={views}
   components={{media:[],disabled:false,onAction:vi.fn(),actionEnabled:()=>true,variableValues:{unlocked}}} onItemNavigate={navigate}/>
 </dialog>;
 const view=render(draw(true)), scroll=screen.getByLabelText('线索列表滚动内容');
 scroll.scrollTop=73;
 fireEvent.click(row('展开摘要：线索1'));
 view.rerender(draw(false));
 expect(screen.queryByRole('button',{name:'线索1'})).toBeNull();
 expect(screen.getByRole('region',{name:'全文正文'})).toHaveTextContent(description);
 scroll.scrollTop=0;
 fireEvent.click(row('收起全文'));
 expect(scroll).toHaveFocus();
 expect(scroll.scrollTop).toBe(73);
 expect(navigate).not.toHaveBeenCalled();
});
it('shows authored field values in native cards and details, searches their content and returns to the same story sentence',()=>{
 const fields={...defaultCustomListFields(),definitions:[{...createCustomListField('field_place','地点','text'),defaultValue:'车站'},{...createCustomListField('field_level','等级','number'),defaultValue:0,suffix:'级'},{...createCustomListField('field_key','证物','boolean'),defaultValue:false}]},base=fixture(list=>({...list,fields,discovery:defaultCustomListDiscovery(),items:list.items.slice(0,2).map((item,i)=>({...item,fieldValues:{field_place:i?'地下站台':'广播室'}}))}),true),appearance=readWebPlayerAppearance(base)!,project=applyWebPlayerAppearance(base,{...appearance,skin:{...appearance.skin!,layout:{...appearance.skin!.layout!,pages:appearance.skin!.layout!.pages!.map(p=>p.id==='page_2'?createWebCustomDetailPage(p.id,p.name,fields.definitions):p)}}});
 const {container}=render(<PlayerShell project={project}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));const before=container.querySelector('main')!.dataset.runtimeStateHash;fireEvent.click(screen.getByRole('button',{name:'打开线索册'}));expect(row('线索1')).toHaveTextContent('广播室');expect(row('线索1')).toHaveTextContent('0级');expect(row('线索1')).toHaveTextContent('否');fireEvent.change(screen.getByLabelText('线索列表搜索'),{target:{value:'广播室'}});expect(screen.queryByRole('button',{name:'线索2'})).toBeNull();fireEvent.click(row('线索1'));expect(screen.getByText('地点：广播室',{exact:true})).toBeInTheDocument();expect(screen.getByText('等级：0级',{exact:true})).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'← 返回上一页'}));expect(screen.getByLabelText('线索列表搜索')).toHaveValue('广播室');fireEvent.click(screen.getByRole('button',{name:'关闭页面'}));expect(container.querySelector('main')!.dataset.runtimeStateHash).toBe(before);
});

it('opens each rich item in a shared detail, keeps fields and main artwork separate, and returns without changing story state',async()=>{
 const content={version:1 as const,blocks:[{...createCustomRichBlock('block_text'),kind:'paragraph' as const,runs:[{...customRichRun('首条图文正文'),bold:true}],align:'left' as const,fontSize:18,lineHeight:1.7,gap:12},{...createCustomRichBlock('block_picture','image'),kind:'image' as const,assetId:'',caption:'正文第二张图',alt:'资料图',width:90,height:200,mobileHeight:120,fit:'contain' as const,radius:8,gap:10}]};
 const project=fixture(list=>({...list,items:list.items.map((item,i)=>i===0?{...item,detailContent:content}:item)}),true),{container}=render(<PlayerShell project={project}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));const before=container.querySelector('main')!.dataset.runtimeStateHash;fireEvent.click(row('打开线索册'));fireEvent.click(row('线索1'));expect(screen.getByRole('region',{name:'详情正文'})).toHaveTextContent('首条图文正文');expect(screen.getByText('正文第二张图')).toBeInTheDocument();fireEvent.click(row('← 返回上一页'));fireEvent.click(row('线索2'));expect(screen.queryByText('首条图文正文')).toBeNull();expect(screen.queryByRole('region',{name:'详情正文'})).toBeNull();expect(screen.getByLabelText('详情正文')).toHaveTextContent('在这里写条目的摘要');expect(container.querySelector('main')!.dataset.runtimeStateHash).toBe(before);
});

it('places fields before the hidden visual title in a free card while preserving its accessible button, native details and story state',()=>{
 const presentation=defaultCustomListPresentation(),canvas=updateCustomCardPartBox(updateCustomCardPartBox(createCustomCardCanvas(presentation.card.desktop),'fields',{x:0,y:0,width:100,height:26}),'title',{visible:false}),fields={...defaultCustomListFields(),definitions:[{...createCustomListField('field_place','地点','text'),defaultValue:'广播室'}]},project=fixture(list=>({...list,fields,presentation:{...presentation,card:{desktop:{...presentation.card.desktop,canvas},mobile:null}}}),true),{container}=render(<PlayerShell project={project}/>);fireEvent.click(screen.getByRole('button',{name:'开始故事'}));const before=container.querySelector('main')!.dataset.runtimeStateHash;fireEvent.click(row('打开线索册'));const button=row('线索1');expect(button.querySelector('[data-card-layout=free]')).not.toBeNull();expect(button.querySelector('[data-card-slot=title]')).toBeNull();expect(button.querySelector('[data-card-slot=fields]')).toHaveStyle({left:'0%',top:'0%',width:'100%',height:'26%'});expect(within(button).getByRole('listitem',{name:'地点：广播室'})).toBeInTheDocument();fireEvent.click(button);expect(screen.getByLabelText('详情正文')).toHaveTextContent('在这里写条目的摘要');fireEvent.click(row('← 返回上一页'));expect(row('线索1')).toBeInTheDocument();expect(container.querySelector('main')!.dataset.runtimeStateHash).toBe(before);
});
