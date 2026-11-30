import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {expect,it,vi} from 'vitest';
import {webReadingLinePerformance} from '@world-studio/project-domain';
import {JointPerformanceTransferDialog} from './JointPerformanceTransferDialog';
import {jointFileFixture} from './joint-performance-file.fixture';
vi.mock('./player-skin-preview',()=>({PlayerSkinPreview:({storyPreview}:any)=><output data-testid='portable-preview'>{JSON.stringify(storyPreview.ui.preservedFields.webPlayerAppearance.skin)}</output>}));

it('reads a real portable file into a candidate, requires mappings, previews and adopts both halves once',async()=>{
 const f=jointFileFixture(),apply=vi.fn(),close=vi.fn();render(<JointPerformanceTransferDialog project={f.target} skin={f.targetSkin} stage={{cues:[],waitForEnd:true,hold:0,restoreText:true}} scope={f.scope} statements={f.target.scripts[f.scope.sceneId]!.statements as any} lineId='line' reader={null} onApply={apply} onClose={close}/>);
 const file=new File([JSON.stringify(f.file)],'跨作月台.worldjoint.json',{type:'application/json'});Object.defineProperty(file,'text',{value:async()=>JSON.stringify(f.file)});fireEvent.change(screen.getByLabelText('导入完整组合文件'),{target:{files:[file]}});
 await screen.findByLabelText('完整组合素材：character:actor');expect(screen.getByRole('button',{name:'采用完整组合到共同草稿'})).toBeDisabled();expect(apply).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('完整组合素材：character:actor'),{target:{value:'target_actor'}});fireEvent.change(screen.getByLabelText('完整组合素材：font:source_font'),{target:{value:'target_font'}});
 fireEvent.click(screen.getByRole('button',{name:'③ 对象与响应'}));fireEvent.change(screen.getByLabelText(`对应变量：${f.file.variables.find(r=>r.id===f.flag)!.name}`),{target:{value:'target_flag'}});fireEvent.change(screen.getByLabelText(`完整组合响应来源：${f.rule.id}`),{target:{value:f.mapping.events[f.rule.id]}});
 await waitFor(()=>expect(screen.getByRole('button',{name:'采用完整组合到共同草稿'})).toBeEnabled());fireEvent.click(screen.getByRole('button',{name:'静音试看完整组合'}));expect(screen.getByTestId('portable-preview')).toHaveTextContent('asset:target_font');
 fireEvent.click(screen.getByRole('button',{name:'当前演出'}));expect(screen.getByTestId('portable-preview')).not.toHaveTextContent('asset:target_font');
 fireEvent.click(screen.getByRole('button',{name:'取用结果'}));expect(screen.getByTestId('portable-preview')).toHaveTextContent('asset:target_font');
 expect(apply).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'采用完整组合到共同草稿'}));expect(apply).toHaveBeenCalledOnce();expect(close).toHaveBeenCalledOnce();expect(webReadingLinePerformance(apply.mock.calls[0]![1],f.scope)!.value.devices).toBeDefined();
},20000);
it('abandons a loaded source without modifying the parent draft',async()=>{
 const f=jointFileFixture(),apply=vi.fn(),close=vi.fn();render(<JointPerformanceTransferDialog project={f.project} skin={f.skin} stage={f.preset.stage} scope={f.scope} statements={f.project.scripts[f.scope.sceneId]!.statements as any} lineId='line' reader={null} onApply={apply} onClose={close}/>);fireEvent.click(screen.getByRole('button',{name:'用当前共同草稿开始对应'}));fireEvent.click(screen.getByRole('button',{name:'放弃本次对应并返回'}));expect(close).toHaveBeenCalledOnce();expect(apply).not.toHaveBeenCalled();
});
