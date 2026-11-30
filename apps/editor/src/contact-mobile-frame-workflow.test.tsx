import {useState} from 'react';
import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it} from 'vitest';
import {defaultContactAvatarFrame,type WebCustomListItem} from '@world-studio/project-domain';
import {ContactMobileFrameSettings} from './ContactMobileFrameSettings';
import {contactIdentityFixture} from './contact-identity.fixture';
it('edits and cancels independent base/state phone crops through the single-person editor and restores inheritance',()=>{
 const f=contactIdentityFixture(),source=f.appearance.skin.layout!.pages![0]!.lists![0]!.items[0]!,base={...defaultContactAvatarFrame(),zoom:180};let item:WebCustomListItem={...source,avatarFrame:base,contact:{...source.contact!,identity:{...f.identity,states:f.identity.states.map(s=>({...s,avatarFrame:{...base,zoom:240}}))}}};function Host(){const[value,setValue]=useState(item);item=value;return <><ContactMobileFrameSettings project={f.project} item={value} reader={null} onChange={setValue}/><ContactMobileFrameSettings project={f.project} item={value} stateId='contact_look_1' reader={null} onChange={setValue}/></>;}render(<Host/>);const click=(name:string)=>fireEvent.click(screen.getByRole('button',{name})),zoom=(value:string)=>fireEvent.change(screen.getByLabelText('头像取景缩放',{exact:true}),{target:{value}});
 fireEvent.click(screen.getByText('基础手机头像取景',{exact:true}));click('编辑基础手机头像取景');zoom('210');click('取消头像取景');expect(item.avatarFrameMobile).toBeUndefined();click('编辑基础手机头像取景');zoom('210');click('应用头像取景');expect(item.avatarFrameMobile!.zoom).toBe(210);expect(item.avatarFrame!.zoom).toBe(180);
 fireEvent.click(screen.getByText('此状态手机头像取景',{exact:true}));click('编辑此状态手机头像取景');expect(screen.getByLabelText('头像取景缩放')).toHaveValue(240);zoom('320');click('应用头像取景');expect(item.contact!.identity!.states[0]!.avatarFrameMobile!.zoom).toBe(320);click('取消此状态手机独立取景');expect(item.contact!.identity!.states[0]!.avatarFrameMobile).toBeUndefined();expect(item.contact!.identity!.states[0]!.when).toEqual(f.identity.states[0]!.when);expect(item.avatarFrameMobile!.zoom).toBe(210);
});
