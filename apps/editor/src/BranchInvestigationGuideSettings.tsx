import {
  BRANCH_INVESTIGATION_GUIDE_TEXT_LIMIT,
  BRANCH_INVESTIGATION_GUIDE_TITLE_LIMIT,
  type BranchInvestigationGuidance,
  type BranchInvestigationGuidanceStep,
  type SharedItem,
} from "@world-studio/project-domain";

export function BranchInvestigationGuideSettings({ guide, options, items, flags, onChange, ribbon }: {
  ribbon?: boolean;
  guide: BranchInvestigationGuidance;
  options: readonly { id: string; label: string }[];
  items: readonly SharedItem[];
  flags: readonly { id: string; name: string }[];
  onChange: (value: BranchInvestigationGuidance) => void;
}) {
  const available = options.filter(option => !guide.steps.some(row => row.optionId === option.id));
  function patchStep(index: number, step: BranchInvestigationGuidanceStep) {
    onChange({ ...guide, steps: guide.steps.map((row, i) => i === index ? step : row) });
  }
  function move(index: number, offset: number) {
    const next = [...guide.steps];
    const target = index + offset;
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange({ ...guide, steps: next });
  }
  return <details className="branch-investigation-progress-settings">
    <summary>下一步引导{guide.steps.length > 0 ? ` · ${guide.steps.length} 项` : ""}</summary>
    <p>按顺序显示第一条可执行、尚未完成的提示，并高亮对应操作。</p>
    {ribbon && guide.steps.length > 0 && <label><input type="checkbox" checked={!!guide.pinToScene}
      onChange={event=>{
        const {pinToScene,locate,markOption,...rest}=guide;
        onChange(event.target.checked ? {...rest,pinToScene:true} : rest);
      }}/>在横向指令带上方常显目标，标出对应指令和话题</label>}
    {ribbon && guide.pinToScene && guide.steps.length > 0 && <label><input type="checkbox" checked={!!guide.locate}
      onChange={event=>{
        const {locate,...rest}=guide;
        onChange(event.target.checked ? {...rest,locate:true} : rest);
      }}/>点击目标定位到物件、地点或话题（不会替玩家执行）</label>}
    {ribbon && guide.pinToScene && guide.steps.length > 0 && <label><input type="checkbox" checked={!!guide.markOption}
      onChange={event=>{
        const {markOption,...rest}=guide;
        onChange(event.target.checked ? {...rest,markOption:true} : rest);
      }}/>在选项上标出下一步，进入交谈或移动后收起定位提示</label>}
    {guide.steps.length > 0 && <label>引导标题<input aria-label="引导标题" value={guide.title} maxLength={BRANCH_INVESTIGATION_GUIDE_TITLE_LIMIT}
      onChange={event => onChange({ ...guide, title: event.currentTarget.value })} /></label>}
    {guide.steps.map((step, index) => {
      const name = options.find(option => option.id === step.optionId)?.label ?? step.optionId;
      const condition = !step.until ? "" : "itemId" in step.until ? `item:${step.until.itemId}` : `flag:${step.until.variableId}`;
      return <fieldset key={step.optionId} className="branch-investigation-guide-step">
        <legend>{name}</legend>
        <label>提示文字<input aria-label={`${name}的引导提示`} value={step.text} maxLength={BRANCH_INVESTIGATION_GUIDE_TEXT_LIMIT}
          onChange={event => patchStep(index, { ...step, text: event.currentTarget.value })} /></label>
        <label>完成条件<select aria-label={`${name}的引导完成条件`} value={condition} onChange={event => {
          const { until: _old, ...row } = step;
          const value = event.currentTarget.value;
          patchStep(index, value ? { ...row, until: value.startsWith("item:") ? { itemId: value.slice(5) } : { variableId: value.slice(5) } } : row);
        }}>
          <option value="">随选项可用性</option>
          {!!items.length && <optgroup label="持有时完成">
            {items.map(item => <option value={`item:${item.id}`} key={item.id}>{item.name}</option>)}
          </optgroup>}
          {!!flags.length && <optgroup label="变量为真时完成">
            {flags.map(flag => <option value={`flag:${flag.id}`} key={flag.id}>{flag.name}</option>)}
          </optgroup>}
        </select></label>
        <div className="branch-investigation-guide-order">
          <button type="button" aria-label={`上移${name}的引导`} disabled={index === 0} onClick={() => move(index, -1)}>上移</button>
          <button type="button" aria-label={`下移${name}的引导`} disabled={index + 1 === guide.steps.length} onClick={() => move(index, 1)}>下移</button>
          <button type="button" aria-label={`移除${name}的引导`}
            onClick={() => onChange({ ...guide, steps: guide.steps.filter(row => row !== step) })}>移除</button>
        </div>
      </fieldset>;
    })}
    {available.length > 0 && <label>添加引导<select aria-label="添加引导" value="" onChange={event => {
      const optionId = event.currentTarget.value;
      if (optionId) onChange({ ...guide, steps: [...guide.steps, { optionId, text: "" }] });
    }}>
      <option value="">选择要高亮的分支选项</option>
      {available.map(option => <option value={option.id} key={option.id}>{option.label}</option>)}
    </select></label>}
  </details>;
}
