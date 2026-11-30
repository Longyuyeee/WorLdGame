import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {createProjectTemplate} from '@world-studio/project-domain';
import {PlayerSkinPreview} from './player-skin-preview';
vi.mock('virtual:world-player-export',()=>({default:{javascript:'',css:''}}));
it('sends live external test values over the bounded bridge without replacing the iframe or its document',async()=>{
 const base=createProjectTemplate('条件试看','reading-events-preview'),project={...base,variables:{...base.variables,variables:[{id:'flag',name:'开关',type:'boolean',scope:'story',defaultValue:false}]}},props={project,reader:null,surface:'reading' as const,setSurface:vi.fn(),respectReadingLineOverrides:true},view=render(<PlayerSkinPreview {...props} testVariableValues={{flag:false}}/>),frame=await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览'),doc=frame.srcdoc,post=vi.spyOn(frame.contentWindow!,'postMessage');
 const payload=JSON.parse(new DOMParser().parseFromString(doc,'text/html').getElementById('world-project')!.textContent!);fireEvent(window,new MessageEvent('message',{source:frame.contentWindow,data:{kind:'world-layout-preview-ready',projectId:payload.project.manifest.projectId,token:payload.editorPreview.layoutVariablePreviewToken}}));
 view.rerender(<PlayerSkinPreview {...props} testVariableValues={{flag:true}}/>);await waitFor(()=>expect(post).toHaveBeenCalledWith(expect.objectContaining({kind:'world-layout-set-test-values',values:{flag:true},token:expect.any(String),revision:expect.any(Number)}),'*'));expect(screen.getByTitle('游戏界面真实预览')).toBe(frame);expect(frame.srcdoc).toBe(doc);expect(project.variables.variables[0]?.defaultValue).toBe(false);
},15000);
