import type {WebNativePartLayout} from '@world-studio/project-domain';

/** Stable order keeps independent sides/axes above the older unified values. */
export function nativeLayoutDeclarations(layout:WebNativePartLayout):string {
 const fields={width:'width',minHeight:'min-height',gap:'gap',marginBlock:'margin-block',rowGap:'row-gap',columnGap:'column-gap',paddingTop:'padding-top',paddingRight:'padding-right',paddingBottom:'padding-bottom',paddingLeft:'padding-left',marginTop:'margin-top',marginRight:'margin-right',marginBottom:'margin-bottom',marginLeft:'margin-left',flexWrap:'flex-wrap',alignItems:'align-items',justifyContent:'justify-content',alignSelf:'align-self'} as const;
 const rules=Object.entries(fields).flatMap(([key,css])=>{const value=layout[key];return value===undefined?[]:[`${css}:${value}${typeof value==='number'?key==='width'?'%':'px':''}!important`];});
 if(layout.direction)rules.push('display:flex!important',`flex-direction:${layout.direction}!important`);
 if(layout.textWrap)rules.push(nativeTextWrapDeclarations(layout.textWrap));
 return rules.join(';');
}
export function nativeTextWrapDeclarations(value:NonNullable<WebNativePartLayout['textWrap']>):string {
 return `white-space:${value==='wrap'?'normal':value==='preserve'?'pre-wrap':'nowrap'}!important;overflow-wrap:${value==='nowrap'?'normal':'anywhere'}!important;${value==='nowrap'?'':'-webkit-line-clamp:unset!important;line-clamp:unset!important'}`;
}
