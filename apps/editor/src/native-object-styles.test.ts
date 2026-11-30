import {expect,it} from 'vitest';
import {defaultWebPlayerScreens,isWebPlayerScreens} from '@world-studio/project-domain';
import {applyNativeObjectStyle,captureNativeObjectStyle,captureNativeStyleRecipe,removeNativeObjectStyle,saveNativeObjectStyle,type NativeStyleOptions} from './native-object-styles';

import {styleFixture} from './native-object-style.fixture';
const source={surface:'save' as const,part:'card' as const,object:{id:'slot_one',part:'card' as const,label:'第一张卡片'}},target={surface:'save' as const,part:'card' as const,object:{id:'slot_two',part:'card' as const,label:'第二张卡片'}};
const defaults:NativeStyleOptions={content:'appearance',devices:'current',device:'desktop',state:'all',replace:false};

it('reuses exact fields across devices and states, with explicit resets and protection',()=>{
 const before=styleFixture(),recipe=captureNativeStyleRecipe('card','recipe','卡片圆角',{
  'common.normal.radius':21,'common.hover.radius':13,'mobileLayout.gap':undefined,
 });
 const saved=saveNativeObjectStyle(before,recipe);
 const take:NativeStyleOptions={...defaults,content:'all',devices:'both',replace:true};
 const next=applyNativeObjectStyle(saved,target,recipe,take);
 const row=next.objects!.save!.slot_two!;
 expect(row.common).toMatchObject({normal:{radius:21,background:'#ddeeff'},hover:{radius:13}});
 expect(row.mobileLayout).toEqual({width:96});
 expect(row.layout).toEqual(before.objects!.save!.slot_two!.layout);
 expect(applyNativeObjectStyle(saved,target,recipe,{...take,protect:true}).objects!.save!.slot_two!.mobileLayout).toEqual({width:96,gap:4});
 expect(applyNativeObjectStyle(saved,target,recipe,{...take,devices:'current',device:'mobile'}).objects!.save!.slot_two!.common).toEqual(before.objects!.save!.slot_two!.common);
 expect(applyNativeObjectStyle(saved,target,recipe,{...take,state:'normal'}).objects!.save!.slot_two!.common!.hover).toEqual(before.objects!.save!.slot_two!.common!.hover);
 expect(isWebPlayerScreens(JSON.parse(JSON.stringify(next)))).toBe(true);
 expect(()=>captureNativeStyleRecipe('card','invalid','非法字段',{'common.normal.unknown':undefined})).toThrow('字段');
 expect(isWebPlayerScreens({...saved,objectStyles:[{...recipe,recipe:{fields:['mobileLayout.gap']}}]})).toBe(false);
});

it('captures authored effective states and phone overrides without source object identities or native actions',()=>{
 const before=styleFixture(),style=captureNativeObjectStyle(before,source,'native_style_1','暖色卡片');
 expect(style).toMatchObject({id:'native_style_1',name:'暖色卡片',part:'card',common:{normal:{fontSize:24,color:'#45312c',background:'#ffe4b3'},hover:{background:'#bb7799'}},mobile:{normal:{fontSize:18,background:'#ffe4b3'}},layout:{width:78,gap:16,marginBlock:6},mobileLayout:{width:88,gap:10,marginBlock:4}});
 expect(style).not.toHaveProperty('object');expect(style).not.toHaveProperty('label');expect(style).not.toHaveProperty('surface');
 expect(captureNativeObjectStyle(before,{surface:'save',part:'card'},'group','组样式').common!.normal).not.toHaveProperty('background');expect(()=>captureNativeObjectStyle(defaultWebPlayerScreens(),source,'empty','空白')).toThrow('至少一项');
});
it('takes selected appearance fields or one state while keeping native identity, layout, phone exceptions, neighbours and stored source independent',()=>{
 const before=styleFixture(),style=captureNativeObjectStyle(before,source,'native_style_1','暖色卡片'),saved=saveNativeObjectStyle(before,style),next=applyNativeObjectStyle(saved,target,style,defaults);
 expect(next.objects!.save!.slot_two).toMatchObject({part:'card',label:'第二张卡片',common:{normal:{background:'#ffe4b3',radius:9,fontSize:24}},layout:before.objects!.save!.slot_two!.layout,mobileLayout:{width:96,gap:4}});
 expect(next.objects!.save!.slot_one).toEqual(before.objects!.save!.slot_one);expect(next.objectStyles![0]).toEqual(style);expect(saved.objects!.save!.slot_two!.common!.normal!.background).toBe('#ddeeff');
 const hover=applyNativeObjectStyle(saved,target,style,{...defaults,state:'hover',replace:true});expect(hover.objects!.save!.slot_two!.common!.normal).toEqual(before.objects!.save!.slot_two!.common!.normal);expect(hover.objects!.save!.slot_two!.common!.hover).toMatchObject({background:'#bb7799',fontSize:24});expect(hover.objects!.save!.slot_two!.mobile).toBeUndefined();
});
it('takes layout independently to the selected device or both, distinguishes overlay from replacement, and restricts incompatible objects',()=>{
 const before=styleFixture(),style=captureNativeObjectStyle(before,source,'native_style_1','暖色卡片');
 const phone=applyNativeObjectStyle(before,target,style,{...defaults,content:'layout',device:'mobile'});expect(phone.objects!.save!.slot_two!.layout).toEqual(before.objects!.save!.slot_two!.layout);expect(phone.objects!.save!.slot_two!.mobileLayout).toEqual(style.mobileLayout);expect(phone.objects!.save!.slot_two!.common).toEqual(before.objects!.save!.slot_two!.common);
 const both=applyNativeObjectStyle(before,target,{...style,layout:{gap:25},mobileLayout:{gap:12}},{...defaults,content:'layout',devices:'both',replace:true});expect(both.objects!.save!.slot_two!.layout).toEqual({gap:25});expect(both.objects!.save!.slot_two!.mobileLayout).toEqual({gap:12});
 const fallback=applyNativeObjectStyle(before,target,{id:'plain',name:'共用',part:'card',common:{normal:{fontSize:31}},layout:{gap:11}},{...defaults,content:'all',device:'mobile'});expect(fallback.objects!.save!.slot_two!.mobile!.normal!.fontSize).toBe(31);expect(fallback.objects!.save!.slot_two!.mobileLayout!.gap).toBe(11);
 expect(()=>applyNativeObjectStyle(before,{surface:'save',part:'text'},style,defaults)).toThrow('同类');const returnStyle={id:'button_style',name:'按钮',part:'button' as const,common:{normal:{background:'#112233'}}};expect(applyNativeObjectStyle(before,{surface:'history',part:'return'},returnStyle,defaults).parts!.history!.return!.common!.normal!.background).toBe('#112233');expect(isWebPlayerScreens(both)).toBe(true);
});
it('replaces multiple visual states together while keeping unselected states and the other device',()=>{
 const before=styleFixture(),style=captureNativeObjectStyle(before,source,'native_style_1','暖色卡片');
 const next=applyNativeObjectStyle(before,target,{...style,common:{...style.common,pressed:{background:'#bb4455'}}},{
  ...defaults,appearanceStates:['hover','pressed'],replace:true,
 });
 const updated=next.objects!.save!.slot_two!,original=before.objects!.save!.slot_two!;
 expect(updated.common).toMatchObject({normal:original.common!.normal,hover:{background:'#bb7799'},pressed:{background:'#bb4455'}});
 expect(updated.mobile).toEqual(original.mobile);
 expect(updated.layout).toEqual(original.layout);
});
it('saves, updates, renames and removes named styles with bounded unique identity; removing a source never changes applied objects',()=>{
 const before=styleFixture(),style=captureNativeObjectStyle(before,source,'native_style_1','暖色卡片'),saved=saveNativeObjectStyle(before,style);
 expect(()=>saveNativeObjectStyle(saved,{...style,id:'native_style_2'})).toThrow('同名');const renamed=saveNativeObjectStyle(saved,{...style,name:'奶油卡片'});expect(renamed.objectStyles).toHaveLength(1);expect(renamed.objectStyles![0]!.name).toBe('奶油卡片');
 const applied=applyNativeObjectStyle(renamed,target,style,defaults),removed=removeNativeObjectStyle(applied,style.id);expect(removed.objectStyles).toBeUndefined();expect(removed.objects).toEqual(applied.objects);
 const full={...before,objectStyles:Array.from({length:64},(_,i)=>({...style,id:'style_'+i,name:'方案'+i}))};expect(()=>saveNativeObjectStyle(full,style)).toThrow('64');expect(isWebPlayerScreens(full)).toBe(true);
});
