import {isWebCustomPages,type WebCustomPage} from './web-custom-pages';
import type {WebLayoutBox,WebLayoutComponent} from './web-player-layout';

export const CUSTOM_DETAIL_LAYOUT_STARTS={article:'长文阅读',dossier:'图文档案',gallery:'图集详情'} as const;
export type CustomDetailLayoutStart=keyof typeof CUSTOM_DETAIL_LAYOUT_STARTS;
export function applyCustomDetailLayoutStart(page:WebCustomPage,start:CustomDetailLayoutStart):WebCustomPage {
 const bindings=page.detailBindings;if(!bindings?.body||!page.layout.components.some(c=>c.id===bindings.body&&c.kind==='text')||!Object.hasOwn(CUSTOM_DETAIL_LAYOUT_STARTS,start))throw Error('先为详情绑定有效的正文文字组件。');
 const fields=bindings.fields??[],rows=Math.ceil(fields.length/2),actions=bindings.actions??[],actionRows=Math.ceil(actions.length/2),actionTop=actionRows?82-actionRows*10:88,fieldTop=actionRows?actionTop-3-rows*8:88-rows*8,bodyTop=start==='gallery'?22:26,bodyBottom=rows?fieldTop-3:actionRows?actionTop-3:87;
 if(bodyBottom-bodyTop<8)throw Error('字段与操作占用较多，请减少绑定数量或在页面画布中自行安排。');
 const box=(x:number,y:number,width:number,height:number):WebLayoutBox=>({anchor:`${y>50?'bottom':'top'}-${x>50?'right':'left'}`,x:x>50?x+width-100:x,y:y>50?y+height-100:y,width,height});
 const look=(c:WebLayoutComponent,fontSize:number,padding:number)=>({...c,appearance:{...c.appearance,normal:{...c.appearance?.normal,fontSize,padding}}});
 const back=page.layout.components.find(c=>c.kind==='button'&&c.navigation?.kind==='back')?.id;
 const components=page.layout.components.map(c=>{
  if(c.id===bindings.title)return {...look(c,start==='gallery'?26:28,4),hidden:false,desktop:box(4,2,92,start==='gallery'?11:13),mobile:box(4,2,92,start==='gallery'?11:13)};
  if(c.id===bindings.category)return {...c,hidden:false,desktop:box(4,start==='gallery'?14:17,92,8),mobile:box(4,start==='gallery'?14:17,92,8)};
  if(c.id===bindings.body)return {...look(c,start==='article'?18:16,start==='gallery'?10:16),hidden:false,visibility:'all' as const,desktop:box(4,bodyTop,start==='dossier'?60:92,bodyBottom-bodyTop),mobile:box(4,bodyTop,92,bodyBottom-bodyTop)};
  if(c.id===bindings.image)return {...c,hidden:start!=='dossier',visibility:'desktop' as const,desktop:box(68,bodyTop,28,Math.min(45,bodyBottom-bodyTop)),mobile:c.mobile};
  const i=fields.findIndex(f=>f.componentId===c.id);if(i>=0)return {...look(c,14,4),hidden:false,desktop:box(4+(i%2)*47,fieldTop+Math.floor(i/2)*8,45,8),mobile:box(4+(i%2)*47,fieldTop+Math.floor(i/2)*8,45,8)};
  const a=actions.findIndex(b=>b.componentId===c.id);if(a>=0)return {...c,desktop:box(4+(a%2)*47,actionTop+Math.floor(a/2)*10,45,8),mobile:box(4+(a%2)*47,actionTop+Math.floor(a/2)*10,45,8)};
  if(c.id===bindings.actionFeedback)return {...c,desktop:box(4,82,92,8),mobile:box(4,82,92,8)};
  if(c.id===back)return {...c,desktop:box(15,90,70,8),mobile:box(10,90,80,8)};
  return c;
 });
 const next={...page,layout:{...page.layout,components}};if(!isWebCustomPages([next]))throw Error('详情布局参数无效。');return next;
}
export function updateCustomDetailBody(page:WebCustomPage,device:'desktop'|'mobile',patch:Partial<Pick<WebLayoutBox,'anchor'|'x'|'y'|'width'|'height'>>):WebCustomPage {
 const id=page.detailBindings?.body,body=page.layout.components.find(c=>c.id===id&&c.kind==='text');if(!body)throw Error('详情正文组件不存在。');const current=device==='mobile'?body.mobile??body.desktop:body.desktop,next={...page,layout:{...page.layout,components:page.layout.components.map(c=>c===body?{...c,[device]:{...current,...patch}}:c)}};
 if(!isWebCustomPages([next]))throw Error('位置需为−50到50的整数，宽度12–100%、高度8–90%；请检查正文容器参数。');return next;
}
