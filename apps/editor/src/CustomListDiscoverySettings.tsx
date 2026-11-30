import {customListSortOptions,defaultCustomListDiscovery,type WebCustomPageList} from '@world-studio/project-domain';

export function CustomListDiscoverySettings({list,onChange}:{list:WebCustomPageList;onChange:(next:WebCustomPageList)=>void}) {
 const value=list.discovery??defaultCustomListDiscovery();
 const patch=(change:Partial<Pick<typeof value,'enabled'|'search'|'searchPlaceholder'|'stateFilter'|'allowSort'|'sort'|'noResultsText'|'categories'>>)=>onChange({...list,discovery:{...value,...change}});
 const add=()=>{const id=Array.from({length:13},(_,i)=>`category_${i+1}`).find(id=>!value.categories.some(c=>c.id===id))!;let name='新分类',i=2;while(value.categories.some(c=>c.name===name))name='新分类'+i++;patch({categories:[...value.categories,{id,name}]});};
 return <section aria-label='列表搜索与分类设置'>
  <label><input type='checkbox' aria-label='启用列表查找工具' checked={!!list.discovery?.enabled} onChange={e=>patch({enabled:e.target.checked})}/>启用玩家查找工具</label>
  <small>搜索标题、摘要和分类名称。筛选只影响查看结果，不会改变作者的条目顺序。进入详情再返回会保留查找位置。</small>
  <label><input type='checkbox' aria-label='允许搜索列表' checked={value.search} onChange={e=>patch({search:e.target.checked})}/>搜索框</label>
  <label>搜索提示<input aria-label='列表搜索提示' maxLength={80} value={value.searchPlaceholder} onChange={e=>patch({searchPlaceholder:e.target.value})}/></label>
  <label><input type='checkbox' aria-label='允许按已读和解锁筛选' checked={value.stateFilter} onChange={e=>patch({stateFilter:e.target.checked})}/>已读、未读与未解锁筛选</label>
  <label><input type='checkbox' aria-label='允许玩家调整列表排序' checked={value.allowSort} onChange={e=>patch({allowSort:e.target.checked})}/>玩家可以切换排序</label>
  <label>初始排序<select aria-label='列表初始排序' value={value.sort} onChange={e=>patch({sort:e.target.value as typeof value.sort})}>{Object.entries(customListSortOptions({...list,discovery:value})).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
  {!!list.fields?.definitions.length&&<details><summary>按自定义字段筛选与排序</summary><label>使用哪个字段<select aria-label='列表查找字段' value={value.fieldTools?.fieldId??''} onChange={e=>{const {fieldTools:_,...rest}=value;onChange({...list,discovery:e.target.value?{...value,fieldTools:{fieldId:e.target.value,filter:true,sort:true}}:{...rest,sort:value.sort.startsWith('field-')?'manual':value.sort}});}}><option value=''>不启用字段工具</option>{list.fields.definitions.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label>{value.fieldTools&&<><label><input type='checkbox' aria-label='允许字段值筛选' checked={value.fieldTools.filter} onChange={e=>onChange({...list,discovery:{...value,fieldTools:{...value.fieldTools!,filter:e.target.checked}}})}/>按字段当前值筛选</label><label><input type='checkbox' aria-label='允许字段数值排序' checked={value.fieldTools.sort} onChange={e=>onChange({...list,discovery:{...value,sort:!e.target.checked&&value.sort.startsWith('field-')?'manual':value.sort,fieldTools:{...value.fieldTools!,sort:e.target.checked}}})}/>按字段升降序</label><small>使用剧情当前值；数值按原始数值排序，0和关闭状态参与筛选，空值与隐藏字段排在末尾。隐藏字段不进入搜索或筛选选项。</small></>}</details>}
  <label>无匹配结果提示<input aria-label='列表无匹配提示' maxLength={160} value={value.noResultsText} onChange={e=>patch({noResultsText:e.target.value})}/></label>
  <h5>分类 · {value.categories.length}/12</h5>
  {value.categories.map((category,index)=><div className='custom-list-editor-row' key={category.id}><label>分类 {index+1}<input aria-label={`列表分类${index+1}名称`} maxLength={30} value={category.name} onChange={e=>patch({categories:value.categories.map(c=>c.id===category.id?{...c,name:e.target.value}:c)})}/></label><button type='button' aria-label={`删除分类${index+1}`} onClick={()=>onChange({...list,discovery:{...value,categories:value.categories.filter(c=>c.id!==category.id)},items:list.items.map(item=>item.categoryId===category.id?{...item,categoryId:''}:item)})}>删除分类</button></div>)}
  <button type='button' disabled={value.categories.length>=12} onClick={add}>添加列表分类</button>
  <small>删除分类后，相关条目归入“未分类”，内容仍保留。未读筛选只显示已绑定已读开关且开关为否的条目。</small>
 </section>;
}
