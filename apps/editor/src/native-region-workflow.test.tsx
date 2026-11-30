import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {defaultWebPlayerLayout,defaultWebPlayerScreens,webNativeRegionStyle,type WebPlayerScreens,type WebPlayerLayout,type WebNativeRegionSurface} from '@world-studio/project-domain';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';
import {PlayerLayoutSettings} from './PlayerLayoutSettings';
function Host(){
 const f=readingLayoutDirectFixture(),[screens,setScreens]=useState(defaultWebPlayerScreens()),[surface,setSurface]=useState<WebNativeRegionSurface>('save'),[device,setDevice]=useState<'desktop'|'mobile'>('desktop'),[selection,setSelection]=useState('primary'),[layout,setLayout]=useState<WebPlayerLayout>({...defaultWebPlayerLayout(),save:f.page,history:f.page});
 return <><button onClick={()=>setSurface('history')}>切换历史页</button><PlayerLayoutSettings key={surface} value={layout} surface={surface} project={f.project} screens={screens} onScreensChange={setScreens} onChange={setLayout} selection={selection} setSelection={setSelection} device={device} setDevice={setDevice} templates={[]} onTemplatesChange={vi.fn()}/><output data-testid='regions'>{JSON.stringify(screens)}</output></>;
}
it('edits native regions through the same workspace with sparse phone overrides, reset and cross-page reuse',()=>{
 render(<Host/>);fireEvent.click(screen.getByRole('button',{name:'外观与字体'}));fireEvent.click(screen.getByLabelText('自定义背景颜色'));fireEvent.change(screen.getByLabelText('区域背景颜色HEX'),{target:{value:'#fff3df'}});fireEvent.click(screen.getByLabelText('自定义字号'));fireEvent.change(screen.getByLabelText('区域字号'),{target:{value:'24'}});
 fireEvent.change(screen.getByLabelText('布局调整设备'),{target:{value:'mobile'}});fireEvent.click(screen.getByLabelText('自定义字号'));fireEvent.change(screen.getByLabelText('区域字号'),{target:{value:'18'}});let value=JSON.parse(screen.getByTestId('regions').textContent!) as WebPlayerScreens;expect(webNativeRegionStyle(value,'save','primary',true)).toMatchObject({fontSize:18,background:'#fff3df'});expect(value.regions!.save!.primary!.fontSize).toBe(24);
 fireEvent.click(screen.getByRole('button',{name:'恢复当前区域手机继承'}));value=JSON.parse(screen.getByTestId('regions').textContent!);expect(webNativeRegionStyle(value,'save','primary',true).fontSize).toBe(24);
 fireEvent.click(screen.getByRole('button',{name:'切换历史页'}));fireEvent.click(screen.getByRole('button',{name:'外观与字体'}));fireEvent.click(screen.getByText('从其他区域复用外观'));fireEvent.change(screen.getByLabelText('原生区域外观来源'),{target:{value:'save:primary:desktop'}});fireEvent.click(screen.getByRole('button',{name:'取用所选区域外观'}));value=JSON.parse(screen.getByTestId('regions').textContent!);expect(webNativeRegionStyle(value,'history','primary',true)).toMatchObject({background:'#fff3df',fontSize:24});expect(value.regions!.save!.secondary).toBeUndefined();
});
