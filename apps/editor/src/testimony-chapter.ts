import { createVariableEntity, type JsonObject, type ProjectCommand } from '@world-studio/project-domain';

export interface TestimonyLine { id: string; text: string; press: string; evidenceId: string }
export interface TestimonyEvidence { id: string; name: string; detail: string }
export interface TestimonyDraft {
  title: string;
  lines: TestimonyLine[];
  evidence: TestimonyEvidence[];
  chances: number;
  wrong: string;
  success: string;
  successScene: string;
  makeEntry: boolean;
}

export function initialTestimony(makeEntry: boolean): TestimonyDraft {
  return {
    title: '末班邮袋', makeEntry, chances: 3, successScene: '',
    lines: [
      { id: 'first', text: '最后一个寄件人是在八点四十五分离开的。', press: '收据上打着时间，我还记得他取走了找零。', evidenceId: '' },
      { id: 'second', text: '九点整，墙上的钟敲了九下，我才封上邮袋。', press: '我没看表，听见钟响才填写的时间。', evidenceId: 'repair' },
    ],
    evidence: [
      { id: 'repair', name: '挂钟维修单', detail: '十九点三十分拆下报时锤，次日清晨装回。指针照常走动。' },
      { id: 'receipt', name: '寄件收据', detail: '末位客人在二十点四十五分寄出挂号信，柜台留有签收联。' },
    ],
    wrong: '这份记录与刚才那句证词可以同时成立。再核对一下时间。',
    success: '钟可以走，却不可能报时。证人终于承认，封袋时间是事后补填的。',
  };
}

export function testimonyProblem(draft: TestimonyDraft, sceneIds: readonly string[]): string | null {
  if (!draft.title.trim()) return '请填写盘问名称。';
  if (!draft.evidence.length || draft.evidence.some(item => !item.name.trim() || !item.detail.trim())) return '请为每件证物填写名称和详情。';
  if (new Set(draft.evidence.map(item => item.name.trim())).size !== draft.evidence.length) return '请用不同的名字区分证物。';
  if (!draft.lines.length || draft.lines.some(line => !line.text.trim() || !line.press.trim())) return '请为每句证词填写正文和追问回应。';
  if (!draft.lines.some(line => line.evidenceId)) return '请至少给一句证词指定能指出矛盾的证物。';
  if (draft.lines.some(line => line.evidenceId && !draft.evidence.some(item => item.id === line.evidenceId))) return '有证词引用了已移除的证物，请重新选择。';
  if (!Number.isInteger(draft.chances) || draft.chances < 0 || draft.chances > 9) return '失误上限请选择 0 至 9 次。';
  if (!draft.success.trim() || !draft.wrong.trim()) return '请填写成功和失误反馈。';
  if (draft.successScene && !sceneIds.includes(draft.successScene)) return '成功后的目标场景已不存在，请重新选择。';
  return null;
}

type WithoutRevision<T> = T extends ProjectCommand ? Omit<T, 'commandId' | 'expectedRevision'> : never;
type ChapterCommand = WithoutRevision<ProjectCommand>;

// All playable state is represented by standard story instructions and variables.
// This keeps save/load, the scene editor and each exported player on the same path.
export function buildTestimonyChapter(draft: TestimonyDraft, sceneIds: readonly string[], key: string) {
  const problem = testimonyProblem(draft, sceneIds);
  if (problem) throw Error(problem);
  const prefix = 'case_' + key;
  const chapterId = 'chapter_' + prefix;
  const scene = (suffix: string) => 'scene_' + prefix + '_' + suffix;
  const position = 'var_' + prefix + '_line';
  const remaining = 'var_' + prefix + '_chances';
  const entry = scene('opening'), dossier = scene('dossier'), resume = scene('resume');
  const wrong = scene('wrong'), success = scene('success'), retry = scene('retry');
  const lineScene = (index: number) => scene('line_' + (index + 1));
  const title = draft.title.trim();
  const commands: ChapterCommand[] = [{ kind: 'chapter.create', chapterId, title }];
  const variable = (id: string, name: string, value: number) => commands.push({ kind: 'variable.create', variable: createVariableEntity(id, title + ' · ' + name, 'number', value, 'story') });
  variable(position, '当前证词', 1);
  if (draft.chances) variable(remaining, '剩余机会', draft.chances);
  let serial = 0;
  const id = (kind: string) => kind + '_' + prefix + '_' + ++serial;
  const jump = (targetLabel: string) => ({ kind: 'jump', targetLabel });
  const condition = (expression: string, targetLabel: string) => ({ kind: 'condition', expression, targetLabel });
  const set = (target: string, expression: string) => ({ kind: 'set', variable: target, expression });
  const narrate = (text: string) => ({ kind: 'narration', textId: id('text'), text: text.trim() });
  const option = (label: string, targetSceneId: string) => ({ id: id('opt'), label, targetSceneId });
  const choice = (prompt: string, options: JsonObject[]) => ({ kind: 'choice', prompt, options });
  const add = (sceneId: string, name: string, statements: JsonObject[]) => {
    commands.push({ kind: 'scene.create', sceneId, chapterId, title: name });
    for (const statement of statements) commands.push({ kind: 'statement.insert', sceneId, statement: { ...statement, id: id('stmt') } });
  };
  add(entry, title + ' · 开始盘问', [...(draft.chances ? [set(remaining, String(draft.chances))] : []), jump(lineScene(0))]);
  draft.lines.forEach((line, index) => {
    const press = scene('press_' + (index + 1));
    const actions = [option('追问这句', press), option('查看证物册', dossier)];
    if (draft.lines.length > 1) actions.push(option('下一句证词', lineScene((index + 1) % draft.lines.length)),
      option('上一句证词', lineScene((index + draft.lines.length - 1) % draft.lines.length)));
    add(lineScene(index), '证词 ' + (index + 1), [set(position, String(index + 1)), choice(line.text.trim(), actions)]);
    add(press, '追问 ' + (index + 1), [narrate(line.press), jump(lineScene(index))]);
  });
  add(dossier, '证物册', [choice('查看哪件证物？', [
    ...draft.evidence.map((item, i) => option(item.name.trim(), scene('item_' + (i + 1)))), option('返回当前证词', resume),
  ])]);
  draft.evidence.forEach((item, index) => {
    const present = scene('present_' + (index + 1));
    add(scene('item_' + (index + 1)), '证物 · ' + item.name.trim(), [choice(item.name.trim() + '｜' + item.detail.trim(),
      [option('出示这件证物', present), option('返回证物册', dossier)])]);
    const matches = draft.lines.flatMap((line, i) => line.evidenceId === item.id ? [condition(position + ' == ' + (i + 1), success)] : []);
    add(present, '出示 · ' + item.name.trim(), [...matches, jump(wrong)]);
  });
  add(resume, '回到当前证词', [...draft.lines.slice(1).map((_, i) => condition(position + ' == ' + (i + 2), lineScene(i + 1))), jump(lineScene(0))]);
  const feedback: JsonObject[] = [];
  if (draft.chances) feedback.push(set(remaining, remaining + ' - 1'), condition(remaining + ' <= 0', retry));
  if (draft.chances > 1) {
    feedback.push(choice(draft.wrong.trim(), Array.from({ length: draft.chances - 1 }, (_, i) => ({
      ...option('继续盘问（剩余 ' + (i + 1) + ' 次）', resume), visibleWhen: remaining + ' == ' + (i + 1),
    }))));
  } else feedback.push(narrate(draft.wrong), jump(resume));
  add(wrong, '出示失误', feedback);
  if (draft.chances) add(retry, '重新盘问', [choice(draft.wrong.trim() + ' 本轮机会已用尽。', [option('重新盘问', entry)])]);
  add(success, '指出矛盾', [narrate(draft.success), draft.successScene ? jump(draft.successScene) : { kind: 'end', endingName: title + ' · 结案' }]);
  if (draft.makeEntry) commands.push({ kind: 'scene.set-entry', sceneId: entry });
  return { entry, commands };
}
