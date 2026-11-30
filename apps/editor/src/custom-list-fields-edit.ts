import {CUSTOM_LIST_FIELD_LIMIT,createCustomListField,defaultCustomListFields,type CustomListField,type WebCustomPageList} from '@world-studio/project-domain';
export function addCustomListField(list:WebCustomPageList,type:CustomListField['type'],id:string):WebCustomPageList{
 const fields=list.fields??defaultCustomListFields();if(fields.definitions.length>=CUSTOM_LIST_FIELD_LIMIT)throw Error('每个列表最多8个自定义字段。');
 let serial=fields.definitions.length+1;while(fields.definitions.some(f=>f.label===`新字段${serial}`))serial++;
 return {...list,itemHeight:Math.max(list.itemHeight,220),fields:{...fields,definitions:[...fields.definitions,createCustomListField(id,`新字段${serial}`,type)]}};
}
export function removeCustomListField(list:WebCustomPageList,id:string):WebCustomPageList {
 const next={...list,fields:{...(list.fields??defaultCustomListFields()),definitions:list.fields?.definitions.filter(f=>f.id!==id)??[]},items:list.items.map(item=>{if(!item.fieldValues&&!item.fieldSources&&item.inventory?.quantityFieldId!==id&&item.contact?.affinityFieldId!==id&&item.contact?.relationshipFieldId!==id)return item;return {...item,...(item.contact?{contact:{...item.contact,affinityFieldId:item.contact.affinityFieldId===id?'':item.contact.affinityFieldId,relationshipFieldId:item.contact.relationshipFieldId===id?'':item.contact.relationshipFieldId}}:{}),...(item.inventory?.quantityFieldId===id?{inventory:{...item.inventory,quantityFieldId:''}}:{}),...(item.fieldSources?{fieldSources:Object.fromEntries(Object.entries(item.fieldSources).filter(([key])=>key!==id))}:{}),...(item.fieldValues?{fieldValues:Object.fromEntries(Object.entries(item.fieldValues).filter(([key])=>key!==id))}:{})};})};
 if(next.discovery?.fieldTools?.fieldId===id){const {fieldTools:_,...rest}=next.discovery;next.discovery={...rest,sort:rest.sort.startsWith('field-')?'manual':rest.sort};}return next;
}
export function removeCustomListFieldOption(list:WebCustomPageList,fieldId:string,optionId:string):WebCustomPageList{
 const field=list.fields?.definitions.find(f=>f.id===fieldId);if(!field||field.type!=='choice'||field.options.length<=1)throw Error('单选字段至少保留一个选项。');
 return {...list,fields:{...list.fields!,definitions:list.fields!.definitions.map(f=>f.id===fieldId?{...f,defaultValue:f.defaultValue===optionId?null:f.defaultValue,options:f.options.filter(o=>o.id!==optionId)}:f)},items:list.items.map(item=>item.fieldValues?.[fieldId]===optionId?{...item,fieldValues:{...item.fieldValues,[fieldId]:null}}:item)};
}
