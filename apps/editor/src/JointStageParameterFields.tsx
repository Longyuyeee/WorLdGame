import type { CanonicalProject } from '@world-studio/project-domain';
import type { JointPerformanceFile, JointStageSelection } from './joint-performance-file';
import type { PerformanceArrangement } from './performance-arrangement';
import type { JointStageParameterPick } from './joint-stage-parameters';
import { keepJointStageParameters } from './joint-stage-parameters';
import { performanceFamily } from './performance-part-reuse';
import { performanceLabel } from './PerformanceCueFields';
import { PerformancePartRecipeFields } from './PerformancePartRecipeFields';

export function JointStageParameterFields({ file, cueIds, selection, current, project, onChange }: {
  file: JointPerformanceFile;
  selection: JointStageSelection;
  cueIds: readonly string[];
  current: PerformanceArrangement;
  project: CanonicalProject;
  onChange: (id: string, value: JointStageParameterPick) => void;
}) {
  const picks = selection.parameters?.picks ?? {};
  return <section className='joint-stage-parameter-fields' aria-label='对应动作及取用参数'>
    <h3>对应本段已有动作</h3>
    {file.stage.cues.filter(cue => cueIds.includes(cue.id)).map(cue => {
      const saved = Object.hasOwn(picks, cue.id) ? picks[cue.id] : undefined;
      const pick = saved ?? { targetId: '', recipe: keepJointStageParameters(cue) };
      const targets = current.cues.filter(row => performanceFamily(row) === performanceFamily(cue));
      return <fieldset key={cue.id}>
        <legend>{performanceLabel(cue, project)} · {cue.at} ms</legend>
        <label>目标动作<select aria-label={`取用参数的目标动作：${cue.id}`} value={targets.some(row => row.id === pick.targetId) ? pick.targetId : ''}
          onChange={event => onChange(cue.id, { ...pick, targetId: event.target.value })}>
          <option value=''>选择本段同类型动作</option>
          {targets.map(row => <option value={row.id} key={row.id}>{performanceLabel(row, project)} · {row.at} ms</option>)}
        </select></label>
        {!targets.length && <small>本段没有同类型动作。可返回整段演出工作台先添加目标动作。</small>}
        {targets.some(row => row.id === pick.targetId) && <details>
          <summary>调整取用参数</summary>
          <PerformancePartRecipeFields source={cue} recipe={pick.recipe} prefix={`完整组合 ${cue.id} `}
            onChange={recipe => onChange(cue.id, { ...pick, recipe })}/>
        </details>}
      </fieldset>;
    })}
  </section>;
}
