import {PlayerCustomListCard} from './PlayerCustomListCard';
import {defaultCustomListPresentation} from '@world-studio/project-domain';
import {useLayoutEffect,useRef,useState,type MutableRefObject,type CSSProperties} from 'react';
import {contactKnown,customListSortOptions,customListFieldOptions,queryCustomList,customListItemComponent,resolveWebLayoutConditions,resolveWebLayoutText,type CustomListQuery,type CustomItemContext,type WebLayoutNavigation,type WebCustomPageList,type WebCustomListItem} from '@world-studio/project-domain';
import {PlayerLayoutComponents,type PlayerLayoutComponentsProps} from './PlayerLayout';
import {PlayerExcerptContext,PlayerExcerptPanel,PlayerLayoutExcerpt,usePlayerExcerptViewer} from './PlayerLayoutExcerpt';
import type {LayoutRect} from './player-layout';
import './player-custom-list.css';

export interface CustomListView extends Partial<CustomListQuery> {top:number;active:string;}
export type CustomListViews = MutableRefObject<Map<string,CustomListView>>;
export function PlayerCustomList({list,pageId,rect,compact,components,views,onItemNavigate}: {
  list:WebCustomPageList;pageId:string;rect:LayoutRect;compact:boolean;
  components:Omit<PlayerLayoutComponentsProps,'rows'|'scope'>;views:CustomListViews;
  onItemNavigate:(context:CustomItemContext,navigation:WebLayoutNavigation,trigger:HTMLButtonElement,source:'pointer'|'touch'|'keyboard')=>void;
}) {
  const key=`${pageId}:${list.id}`,root=useRef<HTMLDivElement>(null),search=useRef<HTMLInputElement>(null),cached=views.current.get(key);
  const excerptViewer=usePlayerExcerptViewer();
  const [active,setActive]=useState(cached?.active??'');
  const [query,setQuery]=useState<CustomListQuery>({fieldValue:cached?.fieldValue??'all',query:cached?.query??'',category:cached?.category??'all',state:cached?.state??'all',sort:cached?.sort??list.discovery?.sort??'manual'});
  const values=components.variableValues??{},settings=list.discovery,result=queryCustomList(list,values,compact,query),fieldTools=settings?.fieldTools,toolField=list.fields?.definitions.find(f=>f.id===fieldTools?.fieldId),fieldOptions=customListFieldOptions(list,values,compact);
  const remember=(id=active)=>{if(root.current)views.current.set(key,{...query,top:root.current.scrollTop,active:id});};
  const changeQuery=(patch:Partial<CustomListQuery>)=>{const next={...query,...patch};setQuery(next);setActive('');if(root.current)root.current.scrollTop=0;views.current.set(key,{...next,top:0,active:''});};
  useLayoutEffect(()=>{
    const element=root.current!,saved=views.current.get(key);if(saved)element.scrollTop=saved.top;
    const frame=requestAnimationFrame(()=>{
      if(saved?.active){const button=element.querySelector<HTMLElement>(`[data-custom-item="${saved.active}"] .player-layout-component > button:not(:disabled)`);(button??search.current??element).focus({preventScroll:true});}
      if(saved)element.scrollTop=saved.top;
    });
    return()=>{cancelAnimationFrame(frame);};
  },[key]);
  const presentation=list.presentation??defaultCustomListPresentation();
  const expandSummaries=compact&&presentation.expandSummaryOnMobile===true;
  const [clippedSummaries,setClippedSummaries]=useState<ReadonlySet<string>>(()=>new Set());
  const visibleItems=result.items.map(item=>item.button.id).join(',');
  useLayoutEffect(()=>{
    const scroll=root.current;
    if(!expandSummaries||!scroll)return;
    const summaries=[...scroll.querySelectorAll<HTMLElement>('.custom-list-description, [data-card-part="description"]')];
    const measure=()=>{
      const clipped=new Set<string>();
      for(const summary of summaries){
        const item=summary.closest<HTMLElement>('[data-custom-item]');
        const boundary=summary.closest<HTMLElement>('[data-card-slot="description"], .player-layout-component > button');
        if(!item?.dataset.customItem||!boundary||!summary.clientHeight)continue;
        const text=summary.getBoundingClientRect(),box=boundary.getBoundingClientRect();
        if(summary.scrollHeight>summary.clientHeight+1||text.top<box.top-1||text.bottom>box.bottom+1)clipped.add(item.dataset.customItem);
      }
      setClippedSummaries(previous=>previous.size===clipped.size&&[...clipped].every(id=>previous.has(id))?previous:clipped);
    };
    measure();
    const observer=typeof ResizeObserver==='undefined'?undefined:new ResizeObserver(measure);
    observer?.observe(scroll);
    for(const summary of summaries){
      observer?.observe(summary);
      const boundary=summary.closest('[data-card-slot="description"], .player-layout-component > button');
      if(boundary)observer?.observe(boundary);
    }
    let disposed=false;
    void scroll.ownerDocument.fonts?.ready.then(()=>{if(!disposed)measure();});
    return()=>{disposed=true;observer?.disconnect();};
  },[expandSummaries,list,visibleItems]);
  const previewItem=components.statePreview?.customListId===list.id?components.statePreview.componentId:undefined;
  useLayoutEffect(()=>{if(!previewItem)return;const frame=requestAnimationFrame(()=>root.current?.querySelector<HTMLElement>(`[data-custom-item="${previewItem}"]`)?.scrollIntoView?.({block:'nearest'}));return()=>cancelAnimationFrame(frame);},[previewItem,rect.width,rect.height]);
  const content=(item:WebCustomListItem)=>{
    const locked=!resolveWebLayoutConditions(item.button.conditions,values).enabled||!contactKnown(item,values),read=!!item.readVariableId&&values[item.readVariableId]===true;
    const image=components.media.find(media=>media.assetId===item.assetId),category=settings?.categories.find(c=>c.id===item.categoryId);
    if(list.presentation||item.cardLayout||list.fields?.definitions.length||item.contact||item.avatarFrame||item.avatarFrameMobile){const layout=item.cardLayout??presentation.card;return <PlayerCustomListCard item={item} style={compact?layout.mobile??layout.desktop:layout.desktop} labels={presentation.labels} category={category?.name??''} lockedText={list.lockedText} locked={locked} read={read} values={values} media={components.media} fields={list.fields} compact={compact}/>;}
    return <><span className='custom-list-thumbnail' aria-hidden='true'>{image?<img src={image.url} alt=''/>:<span>▤</span>}</span><span className='custom-list-copy'>{category&&<span className='custom-list-category'>{category.name}</span>}<strong>{resolveWebLayoutText(item.button,values)}</strong><span className='custom-list-description'>{item.description}</span><small>{locked?list.lockedText:read?'已读':item.readVariableId?'未读':item.button.navigation?'查看详情 →':'点击选择'}</small></span></>;
  };
  return <PlayerExcerptContext.Provider value={excerptViewer}>
  <section className='player-custom-list' style={{...rect,...(list.presentation?{'--list-tool-background':presentation.toolbar.background,'--list-tool-color':presentation.toolbar.color,'--list-tool-border':presentation.toolbar.border,'--list-tool-accent':presentation.toolbar.accent,'--list-tool-radius':`${presentation.toolbar.radius}px`,'--list-tool-font':`${presentation.toolbar.fontSize}px`}:{}),'--custom-list-columns':compact?list.mobileColumns:list.columns,'--custom-list-gap':`${list.gap}px`,'--custom-list-item-height':`${list.itemHeight}px`} as CSSProperties} data-custom-list={list.id} aria-label={list.name}>
    {settings?.enabled&&<div className='custom-list-toolbar'>
      {settings.search&&<input ref={search} type='search' aria-label={`${list.name}搜索`} placeholder={settings.searchPlaceholder} maxLength={120} value={query.query} onChange={e=>changeQuery({query:e.target.value})}/>}
      {!!settings.categories.length&&<select aria-label={`${list.name}分类`} value={query.category} onChange={e=>changeQuery({category:e.target.value})}><option value='all'>全部分类</option>{settings.categories.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}<option value='_uncategorized'>未分类</option></select>}
      {settings.stateFilter&&<select aria-label={`${list.name}状态`} value={query.state} onChange={e=>changeQuery({state:e.target.value as CustomListQuery['state']})}><option value='all'>全部状态</option><option value='unread'>未读</option><option value='read'>已读</option><option value='locked'>尚未解锁</option></select>}
      {fieldTools?.filter&&toolField&&<select aria-label={`${list.name}按${toolField.label}筛选`} value={query.fieldValue??'all'} onChange={e=>changeQuery({fieldValue:e.target.value})}><option value='all'>全部{toolField.label}</option>{query.fieldValue&&query.fieldValue!=='all'&&!fieldOptions.some(o=>o.value===query.fieldValue)&&<option value={query.fieldValue}>当前值已不在可见条目中</option>}{fieldOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select>}
      {settings.allowSort&&<select aria-label={`${list.name}排序`} value={query.sort} onChange={e=>changeQuery({sort:e.target.value as CustomListQuery['sort']})}>{Object.entries(customListSortOptions(list)).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select>}
      <span className='custom-list-count' role='status'>{result.items.length} / {result.total} 项{result.filtered&&<button type='button' onClick={()=>changeQuery({query:'',category:'all',state:'all',fieldValue:'all'})}>清除筛选</button>}</span>
    </div>}
    <div className='custom-list-scroll' ref={root} onScroll={()=>remember()} tabIndex={0} aria-label={`${list.name}滚动内容`}>
      {!result.items.length?<p className='custom-list-empty'>{result.total&&result.filtered?settings?.noResultsText:list.emptyText}</p>:<div className='custom-list-grid'>{result.items.map(item=>{
        let component=customListItemComponent(item);
        if(item.readVariableId&&!component.conditions?.selected)component={...component,conditions:{...component.conditions,selected:{match:'all',rules:[{variableId:item.readVariableId,operator:'eq',value:true}]}}};
        const navigate=(navigation:WebLayoutNavigation,trigger:HTMLButtonElement,source:'pointer'|'touch'|'keyboard')=>onItemNavigate({origin:{pageId,listId:list.id,itemId:item.button.id},item,listName:list.name,categoryName:settings?.categories.find(c=>c.id===item.categoryId)?.name??'未分类',...(list.fields?{fields:list.fields.definitions}:{})},navigation,trigger,source);
        return <div key={component.id} data-custom-item={component.id} data-active={active===component.id||undefined} data-read={!!item.readVariableId&&values[item.readVariableId]===true||undefined} onClickCapture={event=>{if((event.target as HTMLElement).closest('.player-layout-component > button:not(:disabled)')){remember(component.id);setActive(component.id);}}}>
          <PlayerLayoutComponents {...components} disabled={components.disabled||!contactKnown(item,values)} statePreview={components.statePreview?.customListId&&components.statePreview.customListId!==list.id?undefined:components.statePreview} buttonLabel={component=>resolveWebLayoutText(component,values)} inline rows={[{component,rect:{left:0,top:0,width:0,height:0},inline:true}]} scope={key} onNavigate={navigate} onVariableAction={(component,trigger,source)=>components.onVariableAction?.(component,trigger,source,()=>{if(component.navigation)navigate(component.navigation,trigger,source);else if(component.action!=='resume')components.onAction(component.action,trigger,source);})} onAction={(action,trigger,source)=>{if(action!=='resume')components.onAction(action,trigger,source);}} renderButtonContent={()=>content(item)}/>
          {presentation.expandSummaryOnMobile&&item.description.trim()&&contactKnown(item,values)&&resolveWebLayoutConditions(component.conditions,values).enabled&&
            <PlayerLayoutExcerpt layoutId={component.id} text={item.description} name={resolveWebLayoutText(component,values)} disabled={components.disabled}
              available={expandSummaries&&clippedSummaries.has(component.id)} summary
              returnFocus={()=>root.current?.querySelector<HTMLElement>(`[data-custom-item="${component.id}"] .player-layout-component > button:not(:disabled)`)??root.current}/>}
        </div>;
      })}</div>}
    </div>
  </section>
  {excerptViewer.active&&<PlayerExcerptPanel viewer={excerptViewer}/>}
  </PlayerExcerptContext.Provider>;
}
