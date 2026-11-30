import {useState} from 'react';
import {fireEvent,render,screen,within} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {type WebPlayerLayout,type WebLayoutSurface,defaultWebPlayerLayout} from '@world-studio/project-domain';
import {PlayerLayoutSettings} from './PlayerLayoutSettings';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';
import type {LayoutDevice} from './player-layout-edit';

function Host({surface='save',customPage=false}:{surface?:WebLayoutSurface;customPage?:boolean}){
 const f=readingLayoutDirectFixture(),[layout,setLayout]=useState<WebPlayerLayout>({...defaultWebPlayerLayout(),[surface]:{...f.page,components:f.page.components.map(row=>({...row,action:'resume'}))}}),[device,setDevice]=useState<LayoutDevice>('desktop'),[selected,setSelected]=useState('layout_bookmark'),[editing,setEditing]=useState(false);
 return <><PlayerLayoutSettings project={f.project} value={layout} surface={surface} customPage={customPage} onChange={setLayout} selection={selected} setSelection={setSelected} device={device} setDevice={setDevice} canvasEditing={editing} onCanvasEditingChange={setEditing} templates={[]} onTemplatesChange={vi.fn()}/><output data-testid='page'>{JSON.stringify(layout[surface])}</output><output data-testid='canvas'>{String(editing)}</output></>;
}
it('uses the same editing toggle, fields and per-object device workflow on a functional page',()=>{
 render(<Host/>);const start=screen.getByTestId('page').textContent;fireEvent.click(screen.getByRole('button',{name:'在画面中移动与缩放'}));expect(screen.getByTestId('canvas')).toHaveTextContent('true');expect(screen.getByTestId('page')).toHaveTextContent(start!);
 fireEvent.change(screen.getByLabelText('组件宽度'),{target:{value:'28'}});fireEvent.click(screen.getByRole('button',{name:'将当前对象布局复制到手机'}));
 expect(JSON.parse(screen.getByTestId('page').textContent!).components[0].mobile.width).toBe(40);
 const adopt=()=>within(screen.getByRole('dialog',{name:'跨设备布局'})).getByRole('button',{name:'采用到手机布局'});
 expect(adopt()).toBeEnabled();fireEvent.click(adopt());
 fireEvent.change(screen.getByLabelText('布局调整设备'),{target:{value:'mobile'}});expect(screen.getByLabelText('组件宽度')).toHaveValue(28);
 fireEvent.change(screen.getByLabelText('组件宽度'),{target:{value:'42'}});fireEvent.click(screen.getByRole('button',{name:'手机组件恢复跟随桌面'}));
 expect(adopt()).toBeEnabled();fireEvent.click(adopt());
 expect(screen.getByLabelText('组件宽度')).toHaveValue(28);expect(JSON.parse(screen.getByTestId('page').textContent!).components[0].mobile).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'结束画面布局编辑'}));expect(screen.getByTestId('canvas')).toHaveTextContent('false');
});
it('keeps device tools available on a custom page and disables geometry when its object is locked',()=>{
 render(<Host surface='menu' customPage/>);fireEvent.click(screen.getByRole('button',{name:'锁定组件：书签按钮'}));expect(screen.getByLabelText('组件宽度')).toBeDisabled();expect(within(screen.getByLabelText('当前对象的设备布局')).getByRole('button',{name:'将当前对象布局复制到手机'})).toBeDisabled();fireEvent.click(screen.getByRole('button',{name:'解锁组件：书签按钮'}));expect(screen.getByLabelText('组件宽度')).toBeEnabled();
});
