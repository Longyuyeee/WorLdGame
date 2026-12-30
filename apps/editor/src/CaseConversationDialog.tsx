import { useState } from 'react';
import type { CanonicalProject } from '@world-studio/project-domain';
import { caseConversationProblem, newCaseTopic, type CaseConversation, type CasePlace, type CaseRecipe, type CaseTopic } from './interactive-case';
import { InvestigationAccessDialog } from './InvestigationAccessDialog';
import { CaseMenuItemAppearanceDialog } from './CaseMenuItemAppearanceDialog';
import { WorkspaceDialog } from './WorkspaceDialog';

export function CaseConversationDialog({ place, recipe, project, hints, onClose, onApply }: {
  place: CasePlace;
  recipe: CaseRecipe;
  project: CanonicalProject;
  hints: Readonly<Record<string, string>>;
  onClose: () => void;
  onApply: (conversation: CaseConversation | undefined) => void;
}) {
  const [draft, setDraft] = useState<CaseConversation>(() => structuredClone(place.conversation ?? { label: '交谈', topics: [] }));
  const [selected, setSelected] = useState(draft.topics[0]?.id ?? '');
  const [accessOpen, setAccessOpen] = useState(false);
  const [menuItemOpen, setMenuItemOpen] = useState(false);
  const index = draft.topics.findIndex(topic => topic.id === selected);
  const topic = draft.topics[index];
  const issue = caseConversationProblem(draft);
  const characters = project.characters.characters;

  function patchTopic(patch: Partial<CaseTopic>) {
    setDraft(current => ({
      ...current, topics: current.topics.map(row => row.id === selected ? { ...row, ...patch } : row),
    }));
  }
  function move(delta: number) {
    const topics = [...draft.topics];
    const [entry] = topics.splice(index, 1);
    topics.splice(index + delta, 0, entry!);
    setDraft({ ...draft, topics });
  }

  return <WorkspaceDialog title="现场交谈" location={place.name}
    className="testimony-chapter-dialog case-conversation-dialog" onClose={onClose}>
    <div className="testimony-body">
      <section>
        <label>交谈按钮文字
          <input aria-label="交谈按钮文字" maxLength={48} value={draft.label}
            onChange={event => setDraft({ ...draft, label: event.target.value })} />
        </label>
      </section>
      <div className="case-conversation-grid">
        <section aria-label="话题列表" className="case-conversation-list">
          {draft.topics.map((row, i) => <button key={row.id} type="button" aria-pressed={row.id === selected}
            onClick={() => setSelected(row.id)}>{row.label.trim() || '未命名话题 ' + (i + 1)}</button>)}
          <button type="button" onClick={() => {
            const next = newCaseTopic();
            setDraft({ ...draft, topics: [...draft.topics, next] });
            setSelected(next.id);
          }}>添加话题</button>
        </section>
        {topic && <section aria-label="编辑话题">
          <label>话题名称
            <input aria-label="话题名称" maxLength={48} value={topic.label}
              onChange={event => patchTopic({ label: event.target.value })} />
          </label>
          <label>说话人
            <select aria-label="说话人" value={topic.speakerId} onChange={event => patchTopic({ speakerId: event.target.value })}>
              <option value="">旁白</option>
              {topic.speakerId && !characters.some(character => character.id === topic.speakerId) &&
                <option value={topic.speakerId}>原角色不可用，请重新选择</option>}
              {characters.map(character => <option key={String(character.id)} value={String(character.id)}>
                {String(character.displayName ?? character.id)}
              </option>)}
            </select>
          </label>
          {hints['topic/' + topic.id] && !topic.speakerId && <small>来源作品的说话人是「{hints['topic/' + topic.id]}」，可重新选择。</small>}
          <label>回应
            <textarea aria-label="回应" rows={4} value={topic.reply} onChange={event => patchTopic({ reply: event.target.value })} />
          </label>
          <div className="case-actions">
            <button type="button" aria-haspopup="dialog" onClick={() => setAccessOpen(true)}>
              解锁条件 · {topic.access ? topic.access.requires.length + ' 项' : '无前置线索'}
            </button>
            <button type="button" aria-haspopup="dialog" onClick={() => setMenuItemOpen(true)}>话题卡片</button>
            <button type="button" aria-label="上移话题" disabled={index === 0} onClick={() => move(-1)}>上移</button>
            <button type="button" aria-label="下移话题" disabled={index === draft.topics.length - 1} onClick={() => move(1)}>下移</button>
            <button type="button" onClick={() => {
              const topics = draft.topics.filter(row => row.id !== selected);
              setDraft({ ...draft, topics });
              setSelected(topics[Math.min(index, topics.length - 1)]?.id ?? '');
            }}>移除话题</button>
          </div>
        </section>}
      </div>
    </div>
    {issue && <p className="case-error" role="status">{issue}</p>}
    <footer className="testimony-footer">
      <button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!!issue}
        onClick={() => onApply(draft.topics.length ? draft : undefined)}>采用交谈设置</button>
    </footer>
    {menuItemOpen && topic && <CaseMenuItemAppearanceDialog kind="talk" label={topic.label.trim() || '未命名话题'}
      look={recipe.look} value={topic.menuItem} onClose={() => setMenuItemOpen(false)}
      onApply={menuItem => {
        const { menuItem: _previous, ...fields } = topic;
        const next = menuItem ? { ...fields, menuItem } : fields;
        setDraft(current => ({ ...current, topics: current.topics.map(row => row.id === selected ? next : row) }));
        setMenuItemOpen(false);
      }} />}
    {accessOpen && topic && <InvestigationAccessDialog
      recipe={{ ...recipe, places: recipe.places.map(row => row.id === place.id ? { ...row, conversation: draft } : row) }}
      target={{ kind: 'talk', id: topic.id }} onClose={() => setAccessOpen(false)}
      onApply={access => {
        const { access: _previous, ...fields } = topic;
        const next = access ? { ...fields, access } : fields;
        setDraft({ ...draft, topics: draft.topics.map(row => row.id === selected ? next : row) });
        setAccessOpen(false);
      }} />}
  </WorkspaceDialog>;
}
