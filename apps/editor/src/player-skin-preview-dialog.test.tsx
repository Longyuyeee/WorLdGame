import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { PlayerSkinPreview } from './player-skin-preview';
import { createProjectTemplate, defaultWebPageLayout } from '@world-studio/project-domain';
vi.mock('virtual:world-player-export', () => ({ default: { javascript: '', css: '' } }));

it('starts a fresh isolated session on motion-sample replay while ordinary page previews keep their session identity',async()=>{
 const project=createProjectTemplate('会话重播','018f08d8-71a1-7bc2-a627-2f4a843ee460'),props={project,reader:null,surface:'reading' as const,setSurface:vi.fn()};
 const id=(frame:HTMLIFrameElement)=>{const doc=new DOMParser().parseFromString(frame.srcdoc,'text/html');return JSON.parse(doc.getElementById('world-project')!.textContent!).project.manifest.projectId;};
 const sourceId=project.manifest.projectId,root=render(<PlayerSkinPreview {...props} resetProgressOnReplay/>),first=await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览'),initial=id(first);fireEvent.click(screen.getByRole('button',{name:'重播效果'}));await waitFor(()=>expect(id(screen.getByTitle<HTMLIFrameElement>('游戏界面真实预览'))).not.toBe(initial));expect(project.manifest.projectId).toBe(sourceId);root.unmount();
 render(<PlayerSkinPreview {...props}/>);const ordinary=id(await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览'));fireEvent.click(screen.getByRole('button',{name:'重播效果'}));await screen.findByTitle('游戏界面真实预览');expect(id(screen.getByTitle<HTMLIFrameElement>('游戏界面真实预览'))).toBe(ordinary);
});

it('replays a stopped story fragment on request and labels isolated reaction previews', async()=>{
 const project=createProjectTemplate('连续回应','018f08d8-71a1-7bc2-a627-2f4a843ee460');
 const props={project,reader:null,surface:'reading' as const,setSurface:vi.fn(),storyPreview:project,storyPreviewLabel:'单项试看 · 第2段反应'};
 const view=render(<PlayerSkinPreview {...props}/>);await screen.findByTitle('游戏界面真实预览');
 fireEvent.click(screen.getByRole('button',{name:'停止预览'}));expect(screen.queryByTitle('游戏界面真实预览')).toBeNull();
 view.rerender(<PlayerSkinPreview {...props} storyReplay={1}/>);await screen.findByTitle('游戏界面真实预览');expect(screen.getByText(/单项试看 · 第2段反应/u)).toBeVisible();
});

it('isolates native picking from game input and exits by Escape without applying changes', async () => {
  const project = createProjectTemplate('画面选择', '018f08d8-71a1-7bc2-a627-2f4a843ee460'), select = vi.fn();
  render(<PlayerSkinPreview project={project} reader={null} surface="reading" setSurface={vi.fn()} readingObject={{ target: 'text', state: 'normal' }} onSelectReadingObject={select} />);
  const frame = await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览');
  fireEvent.click(screen.getByRole('button', { name: '从画面选择对象' })); expect(frame).toHaveAttribute('inert'); expect(frame).toHaveStyle({ pointerEvents: 'none' });
  await waitFor(() => expect(frame.getAttribute('srcdoc')).toContain('"readingObjectPicking":true'));
  expect(select).not.toHaveBeenCalled(); fireEvent.keyDown(window, { key: 'Escape' }); expect(frame).not.toHaveAttribute('inert'); expect(screen.getByRole('button', { name: '从画面选择对象' })).toHaveFocus();
});

it('opens the current preview on request and can be closed and opened again without leaving the editor', async () => {
  const props = { project: null, reader: null, surface: 'title' as const, setSurface: vi.fn() };
  function Host() {
    const [request, setRequest] = useState(0);
    return <><button onClick={() => setRequest(value => value + 1)}>预览效果</button><PlayerSkinPreview {...props} openRequest={request} /></>;
  }
  render(<Host />); const trigger = screen.getByRole('button', { name: '预览效果' });
  expect(screen.queryByRole('dialog')).toBeNull();
  trigger.focus(); fireEvent.click(trigger);
  const dialog = await screen.findByRole('dialog', { name: '放大外观预览' });
  expect(within(dialog).getByText(/静音/)).toBeVisible();
  fireEvent.click(within(dialog).getByRole('button', { name: '收起预览' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(trigger).toHaveFocus());
  fireEvent.click(trigger);
  const reopened = await screen.findByRole('dialog', { name: '放大外观预览' });
  fireEvent(reopened, new Event('cancel', { bubbles: true }));
  expect(screen.queryByRole('dialog')).toBeNull();
  await waitFor(() => expect(trigger).toHaveFocus());
});

it('stops the actual story preview by unloading its frame and replays the current draft on demand', async () => {
  const project = createProjectTemplate('静音动效', '018f08d8-71a1-7bc2-a627-2f4a843ee150');
  render(<PlayerSkinPreview project={project} reader={null} surface="reading" setSurface={vi.fn()} storyPreview={project} />);
  const frame = await screen.findByTitle('游戏界面真实预览');
  fireEvent.click(screen.getByRole('button', { name: '停止预览' }));
  expect(screen.queryByTitle('游戏界面真实预览')).toBeNull();
  expect(screen.getByText('已停止预览，重播可查看当前草稿。')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '重播效果' }));
  expect(await screen.findByTitle('游戏界面真实预览')).not.toBe(frame);
});

it('stops and replays the component page preview while leaving its authoring binding intact', async () => {
  const project = createProjectTemplate('组件预览', '018f08d8-71a1-7bc2-a627-2f4a843ee446'), onChange = vi.fn();
  const layoutEditor = { surface: 'title' as const, page: { ...defaultWebPageLayout('title'), enabled: true }, selection: 'primary', device: 'desktop' as const, onSelect: vi.fn(), onDevice: vi.fn(), onChange };
  render(<PlayerSkinPreview project={project} reader={null} surface="title" setSurface={vi.fn()} layoutEditor={layoutEditor} />);
  const frame = await screen.findByTitle('游戏界面真实预览'); fireEvent.click(screen.getByRole('button', { name: '编辑预览布局' }));
  await waitFor(() => expect(frame.getAttribute('srcdoc')).toContain('"layoutMotionPaused":true'));
  fireEvent.click(screen.getByRole('button', { name: '停止预览' }));
  expect(screen.queryByTitle('游戏界面真实预览')).toBeNull(); expect(screen.getByRole('button', { name: '停止预览' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: '重播效果' })); expect(await screen.findByTitle('游戏界面真实预览')).not.toBe(frame); expect(onChange).not.toHaveBeenCalled();
});

it('shows a fixed transfer-preview page and lets an author stop its motion without a layout binding', async () => {
  const project = createProjectTemplate('组件包', '018f08d8-71a1-7bc2-a627-2f4a843ee453');
  render(<PlayerSkinPreview project={project} reader={null} surface="title" setSurface={vi.fn()} fixedSurface allowStop />);
  expect(screen.queryByLabelText('外观预览页面')).toBeNull(); expect(screen.getByText('标题画面 · 组件预览')).toBeVisible();
  await screen.findByTitle('游戏界面真实预览'); fireEvent.click(screen.getByRole('button', { name: '停止预览' })); expect(screen.queryByTitle('游戏界面真实预览')).toBeNull();
});

it('keeps authored line effects active when previewing a complete performance instead of an isolated effect draft',async()=>{const project=createProjectTemplate('整段正文效果','performance-reading'),sceneId=project.manifest.entrySceneId,line={textId:'performance_words'};render(<PlayerSkinPreview project={project} storyPreview={project} reader={null} surface='reading' setSurface={vi.fn()} respectReadingLineOverrides readingScope={{sceneId,textId:String(line.textId)}}/>);const frame=await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览'),doc=new DOMParser().parseFromString(frame.srcdoc,'text/html'),payload=JSON.parse(doc.getElementById('world-project')!.textContent!);expect(payload.editorPreview).toMatchObject({ignoreReadingLineOverrides:false,readingLineDraft:false,useProjectTextReveal:true});});
