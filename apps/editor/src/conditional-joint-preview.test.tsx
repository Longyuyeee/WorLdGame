import {fireEvent,render,screen} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {PlayerSkinPreview,skinPreviewProject} from './player-skin-preview';
import {conditionalJointFixture} from './conditional-joint.fixture';
import {createPlayerCore,dispatchPlayerCoreIntentV1,createPlayerCoreSnapshotV1} from '@world-studio/player-core';
import {derivePlayerStagePresentationV1} from '../../player-shell/src/player-presentation-adapter';
import {createProjectTemplate} from '@world-studio/project-domain';
vi.mock('virtual:world-player-export',()=>({default:{javascript:'',css:''}}));
it('accepts bounded conditional run reports only from the current iframe, token and isolated project',async()=>{
 const f={project:createProjectTemplate('条件消息桥','conditional-bridge')},status=vi.fn();render(<PlayerSkinPreview project={f.project} respectReadingLineOverrides reader={null} surface='reading' setSurface={vi.fn()} onConditionalPerformanceStatus={status}/>);const frame=await screen.findByTitle<HTMLIFrameElement>('游戏界面真实预览'),payload=JSON.parse(new DOMParser().parseFromString(frame.srcdoc,'text/html').getElementById('world-project')!.textContent!),row={id:'reading_event_1',name:'真实条件',active:true,paused:false,elapsed:300,applied:2,total:3,reading:'active',error:''},data={kind:'world-conditional-performance-status',token:payload.editorPreview.layoutVariablePreviewToken,projectId:payload.project.manifest.projectId,rows:[row]},send=(value:unknown,source:MessageEventSource|null=frame.contentWindow)=>fireEvent(window,new MessageEvent('message',{source,data:value}));
 send(data,null);send({...data,token:'old'});send({...data,projectId:'other'});send({...data,rows:[{...row,elapsed:-1}]});expect(status).not.toHaveBeenCalled();send(data);expect(status).toHaveBeenCalledExactlyOnceWith([row]);
},10000);
it('previews the actual preceding visual context instead of the first background and actor with a default camera',()=>{
 const f=conditionalJointFixture(),project=skinPreviewProject(f.project,'reading','context_preview',undefined,undefined,undefined,f.scope,true)!,core=dispatchPlayerCoreIntentV1(createPlayerCore(project),project,{kind:'primary'}),snapshot=createPlayerCoreSnapshotV1(core),stage=derivePlayerStagePresentationV1(snapshot,f.media);expect(stage.cameraTransform).toContain('scale(1.1)');expect(stage.characters[0]?.x).toBe(20);expect(snapshot.presentation.kind).toBe('narration');expect(project.manifest.entrySceneId).toBe(f.scope.sceneId);
});
