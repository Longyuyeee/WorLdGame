import {act,render,screen,waitFor} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {PlayerSkinPreview} from './player-skin-preview';
import {readingLayoutDirectFixture} from './reading-layout-direct.fixture';
vi.mock('virtual:world-player-export',()=>({default:{javascript:'',css:''}}));
it('keeps the same player document when changing plain native selection but still applies explicit state previews',async()=>{
 const f=readingLayoutDirectFixture(),binding={surface:'save' as const,page:f.page,selection:'native_object:one',device:'desktop' as const,onSelect:vi.fn(),onDevice:vi.fn(),onChange:vi.fn()},view=render(<PlayerSkinPreview project={f.project} reader={null} surface='save' setSurface={vi.fn()} layoutEditor={binding}/>),frame=await screen.findByTitle('游戏界面真实预览');await waitFor(()=>expect(frame.getAttribute('srcdoc')).toContain('world-project'));const first=frame.getAttribute('srcdoc');
 view.rerender(<PlayerSkinPreview project={f.project} reader={null} surface='save' setSurface={vi.fn()} layoutEditor={{...binding,selection:'native_object:two'}}/>);
 // Allow the document writer's debounce to run; selecting must not create a replacement document.
 await act(async()=>{await new Promise(resolve=>setTimeout(resolve,450));});expect(frame.getAttribute('srcdoc')).toBe(first);expect(first).not.toContain('layoutComponentState');
 view.rerender(<PlayerSkinPreview project={f.project} reader={null} surface='save' setSurface={vi.fn()} layoutEditor={{...binding,selection:'native_object:two',visualState:'hover'}}/>);await waitFor(()=>expect(frame.getAttribute('srcdoc')).toContain('native_object:two'));expect(frame.getAttribute('srcdoc')).toContain('"state":"hover"');
});
