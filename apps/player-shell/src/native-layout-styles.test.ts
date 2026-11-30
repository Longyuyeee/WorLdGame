import {expect,it} from 'vitest';
import {defaultWebPlayerScreens,type WebPlayerScreens} from '@world-studio/project-domain';
import {nativeLayoutDeclarations} from './native-layout-styles';
import {nativePartStyles} from './native-part-styles';

it('renders independent axes and edges after unified values with safe native flow and wrapping declarations',()=>{
 const css=nativeLayoutDeclarations({gap:12,rowGap:5,columnGap:24,marginBlock:8,marginTop:-4,paddingTop:18,paddingRight:26,direction:'column-reverse',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',alignSelf:'stretch',textWrap:'preserve'});
 expect(css).toContain('gap:12px!important;');expect(css).toContain('row-gap:5px!important;column-gap:24px!important');expect(css.indexOf('margin-top:-4px')).toBeGreaterThan(css.indexOf('margin-block:8px'));expect(css).toContain('padding-top:18px!important;padding-right:26px!important');expect(css).toContain('display:flex!important;flex-direction:column-reverse!important');expect(css).toContain('white-space:pre-wrap!important');expect(css).toContain('overflow-wrap:anywhere!important');expect(css).not.toContain('undefined');expect(nativeLayoutDeclarations({})).toBe('');
});
it('keeps authored edges independent of button state padding and lets explicitly styled children override container text/align defaults',()=>{
 const screens:WebPlayerScreens={...defaultWebPlayerScreens(),objects:{save:{card:{part:'card',label:'卡片',common:{normal:{padding:12},hover:{padding:30}},layout:{paddingTop:6,direction:'row',alignItems:'center',textWrap:'wrap'},mobileLayout:{paddingTop:10,direction:'column'}},child:{part:'button',label:'内部按钮',layout:{alignSelf:'flex-end',textWrap:'nowrap'}}}}},css=nativePartStyles(screens);
 expect(css).toContain('padding:30px!important');expect(css).toContain(':is(*,[data-native-part]):is(*,[data-native-part]){padding-top:6px!important');expect(css).toContain('@media(max-width:800px),(max-height:480px)');expect(css).toContain('padding-top:10px!important');expect(css).toContain(':where(p,strong,span,small,time,label,legend){white-space:normal!important');expect(css).toContain('>:where(*){align-self:auto!important}');expect(css).toContain('align-self:flex-end!important');expect(css).toContain('white-space:nowrap!important');
});
