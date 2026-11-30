import {afterEach,expect,it,vi} from 'vitest';
import {measureLayoutContentHeight,measureLayoutContentSize} from './use-layout-content-size';
afterEach(()=>vi.restoreAllMocks());
it('uses the clamped visible height for multiline summaries while keeping the complete natural width and live text',()=>{
 const wrapper=document.createElement('div');wrapper.dataset.layoutTextOverflow='ellipsis';wrapper.dataset.layoutTextWrap='wrap';wrapper.dataset.layoutTextLines='2';wrapper.innerHTML='<p>完整的多行内容仍然保留</p>';document.body.append(wrapper);
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){const copy=this.firstElementChild as HTMLElement|null;return new DOMRect(0,0,this.style.width==='max-content'?520:200,copy?.style.getPropertyValue('-webkit-line-clamp')==='2'?48:240);});
 expect(measureLayoutContentSize(wrapper,200,true)).toEqual({height:48,naturalWidth:520});expect(wrapper.textContent).toBe('完整的多行内容仍然保留');expect(wrapper.firstElementChild!.getAttribute('style')).toBeNull();expect(document.querySelector('[data-layout-measuring]')).toBeNull();wrapper.remove();
});
it('measures fractional line height upwards at the exact allocated width, without touching the live control or leaving duplicate identities',()=>{
 const wrapper=document.createElement('div');wrapper.dataset.layoutComponent='layout_1';wrapper.style.height='40px';const content=document.createElement('button');content.id='live-action';content.textContent='多行按钮';wrapper.append(content);document.body.append(wrapper);
 let probeWidth='',hidden=false;vi.spyOn(HTMLElement.prototype,'offsetHeight','get').mockReturnValue(217);vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){if(this.hasAttribute('data-layout-measuring')){probeWidth=this.style.width;hidden=this.getAttribute('aria-hidden')==='true'&&!this.hasAttribute('data-layout-component')&&!this.querySelector('[id]');}return new DOMRect(0,0,356.7,217.25);});
 expect(measureLayoutContentHeight(wrapper,356.7)).toBe(218);expect(probeWidth).toBe('356.7px');expect(hidden).toBe(true);expect(wrapper.style.height).toBe('40px');expect(document.getElementById('live-action')).toBe(content);expect(document.querySelector('[data-layout-measuring]')).toBeNull();wrapper.remove();
});
it('measures natural text width separately from wrapping height and removes the single temporary probe',()=>{
 const wrapper=document.createElement('div');wrapper.dataset.layoutComponent='layout_1';wrapper.innerHTML='<p>文字内容</p>';document.body.append(wrapper);const widths:string[]=[];
 vi.spyOn(HTMLElement.prototype,'getBoundingClientRect').mockImplementation(function(this:HTMLElement){widths.push(this.style.width);return new DOMRect(0,0,this.style.width==='max-content'?143.25:356.7,217.25);});
 expect(measureLayoutContentSize(wrapper,356.7,true)).toEqual({height:218,naturalWidth:144});expect(widths).toEqual(['356.7px','max-content']);expect(document.querySelector('[data-layout-measuring]')).toBeNull();expect(wrapper.dataset.layoutComponent).toBe('layout_1');wrapper.remove();
});
