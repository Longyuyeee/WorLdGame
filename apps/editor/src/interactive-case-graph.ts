import { createVariableEntity, type JsonObject } from '@world-studio/project-domain';
import { caseVerdict, type CaseRecipe } from './interactive-case';
import { locationConnections, locationRouteRule, ruleHint, type InvestigationRule } from './investigation-access';

export interface GeneratedScene {
  id: string;
  title: string;
  steps: JsonObject[];
}
export function caseGraph(recipe: CaseRecipe, key: string, storyCalls = false) {
  const chapter = 'chapter_play_' + key,
    scenes = new Map<string, GeneratedScene>(),
    variables = new Map<string, JsonObject>();
  const sid = (name: string) => 'scene_play_' + key + '_' + name;
  const vid = (name: string) => 'var_play_' + key + '_' + name;
  function variable(name: string, label: string, value: number | string) {
    const id = vid(name);
    variables.set(
      id,
      createVariableEntity(
        id,
        recipe.title + ' · ' + label,
        typeof value === 'number' ? 'number' : 'string',
        value,
        'story',
      ),
    );
    return id;
  }
  const phase = variable('round', '当前轮次', ''),
    active = variable('line', '当前陈述', ''),
    proof = variable('clue', '最近出示的线索', '');
  const caption = variable('caption', '陈述正文', ''),
    clueText = variable('detail', '查阅的线索详情', ''),
    outcome = variable('outcome', '最近判定（通过／驳回）', '');
  const chances = variable('chances', '剩余机会', recipe.chances);
  const eq = (v: string, s: string) => v + ' == ' + JSON.stringify(s);
  const step = (tag: string, data: JsonObject) => ({ tag, data });
  const set = (tag: string, v: string, expression: string) => step(tag, { kind: 'set', variable: v, expression });
  const jump = (to: string) => step('go', { kind: 'jump', targetLabel: sid(to) });
  const cond = (tag: string, expression: string, to: string) =>
    step(tag, { kind: 'condition', expression, targetLabel: sid(to) });
  const say = (text: string) => step('text', { kind: 'narration', text });
  const bg = (image: string) =>
    step('bg', {
      kind: 'direction',
      command: 'background',
      summary: image ? 'action=set asset=' + image : 'action=clear',
    });
  const opt = (tag: string, label: string, target: string, visibleWhen?: string) => ({
    id: tag,
    label,
    targetSceneId: sid(target),
    ...(visibleWhen ? { visibleWhen } : {}),
  });
  function investigationOption(
    tag: string,
    label: string,
    target: string,
    rule?: InvestigationRule,
    visibleWhen?: string,
  ) {
    const option = opt(tag, label, target, visibleWhen);
    if (!rule) return option;
    const expression = rule.requires
      .map((q) => vid('owned_' + q.clue) + ' >= ' + (q.state === 'found' ? 1 : 2))
      .join(rule.match === 'all' ? ' && ' : ' || ');
    const condition =
      visibleWhen && rule.locked === 'hide' ? visibleWhen + ' && (' + expression + ')' : expression;
    if (condition.length > 2000) throw Error('「' + label + '」的解锁条件超过运行时长度，请减少前置线索。');
    return rule.locked === 'hide'
      ? { ...option, visibleWhen: condition }
      : { ...option, enabledWhen: condition, disabledReason: ruleHint(recipe, rule) };
  }
  const menu = (prompt: string, options: JsonObject[]) => step('menu', { kind: 'choice', prompt, options });
  function add(name: string, title: string, ...steps: ReturnType<typeof step>[]) {
    const id = sid(name);
    scenes.set(id, {
      id,
      title,
      steps: steps.map(({ tag, data }) => {
        const stem = key + '_' + name + '_' + tag;
        return {
          ...data,
          id: 'step_' + stem,
          ...(data.kind === 'narration' || data.kind === 'dialogue' ? { textId: 'text_' + stem } : {}),
          ...(data.kind === 'choice'
            ? { options: (data.options as JsonObject[]).map((o) => ({ ...o, id: 'option_' + stem + '_' + o.id })) }
            : {}),
        };
      }),
    });
  }
  const clues = recipe.clues,
    rounds = recipe.rounds,
    labels = recipe.labels;
  const initialize = [
    set('phase', phase, JSON.stringify(rounds[0]!.id)),
    set('attempts', chances, String(recipe.chances)),
    set('proof', proof, '""'),
    set('detail', clueText, '""'),
    set('outcome', outcome, '""'),
  ];
  for (const c of clues)
    initialize.push(
      set('clue_' + c.id, variable('owned_' + c.id, c.name + ' · 取得状态', 0), c.place ? '0' : '1'),
    );
  for (const round of rounds)
    for (const line of round.lines)
      initialize.push(
        set(
          'press_' + line.id,
          variable('pressed_' + line.id, round.name + ' · 已追问 ' + (round.lines.indexOf(line) + 1), 0),
          '0',
        ),
      );
  const topicsById = recipe.places.flatMap(place =>
    (place.conversation?.topics ?? []).map(topic => ({ place, topic }))).sort((a, b) => a.topic.id.localeCompare(b.topic.id));
  for (const { place, topic } of topicsById)
    initialize.push(set('talked_' + topic.id, variable('talked_' + topic.id, place.name + ' · 已交谈 · ' + topic.label, 0), '0'));
  const visitMode = storyCalls ? variable('visit', '剧情接入方式', 0) : '';
  add('entry', recipe.title + ' · 入口', ...initialize, jump('map'));
  if (storyCalls) {
    add('visit', recipe.title + ' · 从剧情进入', set('visit', visitMode, '1'), jump('entry'));
    add('visit_optional', recipe.title + ' · 可提前结束', set('visit', visitMode, '2'), jump('entry'));

    add('return', '返回接入处', set('clear', visitMode, '0'), step('resume', { kind: 'return' }));
    add('withdraw', '提前结束本次挑战', set('outcome', outcome, '"未完成"'), jump('return'));
  }
  add(
    'map',
    labels.investigate,
    set('leave', active, '""'),
    set('cleartext', caption, '""'),
    bg(''),
    menu(labels.investigate, [
      ...recipe.places.map(p => investigationOption('place_' + p.id, p.name, 'place_' + p.id, p.access,
        locationConnections(recipe, p).inOverview ? undefined : 'false')),
      opt('bookaction', labels.list, 'book'),
      opt('phaseaction', labels.start, 'gate'),
    ]),
  );
  for (const place of recipe.places) {
    const actions: JsonObject[] = [];
    for (const c of clues) {
      if (c.place === place.id)
        actions.push(investigationOption('find_' + c.id, c.inspect, 'find_' + c.id, c.findAccess));
      if (c.updatePlace === place.id)
        actions.push(
          investigationOption(
            'update_' + c.id,
            c.updateInspect,
            'update_' + c.id,
            c.updateAccess,
            vid('owned_' + c.id) + ' >= 1',
          ),
        );
    }
    const direct = new Set(locationConnections(recipe, place).direct);
    const destinations = recipe.look.locationMenu
      ? recipe.places.filter(destination => destination.id !== place.id).map(destination =>
          investigationOption('move_' + destination.id, destination.name, 'place_' + destination.id,
            locationRouteRule(place, destination.id) ?? destination.access,
            direct.has(destination.id) ? undefined : 'false'))
      : [];
    const topics = place.conversation?.topics ?? [];
    add(
      'place_' + place.id,
      place.name,
      bg(place.image),
      menu(place.description, [
        ...actions, opt('back', '返回地点选择', 'map'), ...destinations,
        ...topics.map(topic => investigationOption('talk_' + topic.id, topic.label, 'topic_' + topic.id, topic.access)),
        ...(place.presentation ? [opt('present', '出示证物', 'place_' + place.id)] : []),
      ]),
    );
    for (const topic of topics) {
      const reply = topic.speakerId
        ? step('text', { kind: 'dialogue', speakerId: topic.speakerId, text: topic.reply })
        : say(topic.reply);
      add('topic_' + topic.id, place.name + ' · ' + topic.label, reply,
        set('mark', vid('talked_' + topic.id), '1'), jump('place_' + place.id));
    }
  }
  for (const c of clues) {
    const owned = vid('owned_' + c.id);
    if (c.place) {
      add(
        'find_' + c.id,
        '调查 · ' + c.name,
        cond('already', owned + ' >= 1', 'known_' + c.id),
        set('grant', owned, '1'),
        say(c.name + '｜' + c.detail),
        jump('place_' + c.place),
      );
      add('known_' + c.id, '已记录 · ' + c.name, say('已记录：' + c.name), jump('place_' + c.place));
    }
    if (c.updatePlace)
      add(
        'update_' + c.id,
        '核实 · ' + c.name,
        set('verify', owned, '2'),
        say(c.name + '｜' + c.updated),
        jump('place_' + c.updatePlace),
      );
  }
  add(
    'gate',
    labels.start,
    ...clues
      .filter((c) => c.required)
      .map((c) => cond('need_' + c.id, vid('owned_' + c.id) + ' == 0', 'need_' + c.id)),
    ...rounds.slice(1).map((r) => cond(r.id, eq(phase, r.id), 'round_' + r.id)),
    jump('round_' + rounds[0]!.id),
  );
  for (const c of clues.filter((c) => c.required))
    add(
      'need_' + c.id,
      '待寻找 · ' + c.name,
      say('还需取得「' + c.name + '」。可以回现场继续调查。'),
      jump('map'),
    );
  add(
    'book',
    labels.list,
    menu(labels.list, [
      ...clues.map((c) => opt('item_' + c.id, c.name, 'detail_' + c.id, vid('owned_' + c.id) + ' >= 1')),
      opt('back', '返回', 'resume'),
    ]),
  );
  add(
    'resume',
    '返回当前陈述',
    ...rounds.flatMap((r) => r.lines.map((l) => cond(l.id, eq(active, l.id), 'line_' + l.id))),
    jump('map'),
  );
  for (const c of clues) {
    const buttons = [
      opt('use', labels.submit, 'use_' + c.id, active + ' != ""'),
      opt('back', '返回' + labels.list, 'book'),
    ];
    add(
      'detail_' + c.id,
      c.name,
      ...(c.updatePlace ? [cond('verified', vid('owned_' + c.id) + ' == 2', 'verified_' + c.id)] : []),
      set('detail', clueText, JSON.stringify(c.detail)),
      bg(c.image),
      menu(c.name + '｜' + c.detail, buttons),
    );
    if (c.updatePlace)
      add(
        'verified_' + c.id,
        c.name + ' · 已核实',
        set('detail', clueText, JSON.stringify(c.updated)),
        bg(c.image),
        menu(c.name + '｜' + c.updated, buttons),
      );
    const tests: ReturnType<typeof step>[] = [];
    for (const r of rounds)
      for (const l of r.lines) {
        if (l.solutions.includes(c.id)) {
          if (l.updatedOnly.includes(c.id)) {
            const check = 'check_' + l.id + '_' + c.id;
            tests.push(cond('match_' + l.id, eq(active, l.id), check));
            add(
              check,
              '核实判定 · ' + c.name,
              cond('valid', vid('owned_' + c.id) + ' == 2', 'pass_' + r.id),
              say(caseVerdict(recipe, r, l, c.id, false).text),
              jump('miss'),
            );
          } else tests.push(cond('match_' + l.id, eq(active, l.id), 'pass_' + r.id));
        } else if (l.rejections.some((x) => x.clue === c.id)) {
          const reject = 'reject_' + l.id + '_' + c.id;
          tests.push(cond('reject_' + l.id, eq(active, l.id), reject));
          add(reject, '驳回 · ' + c.name, say(caseVerdict(recipe, r, l, c.id).text), jump('miss'));
        }
      }
    add(
      'use_' + c.id,
      labels.submit + ' · ' + c.name,
      set('last', proof, JSON.stringify(c.id)),
      ...tests,
      jump('wrong'),
    );
  }
  add('wrong', '失误反馈', say(recipe.wrong), jump('miss'));
  add(
    'miss',
    '处理失误',
    set('outcome', outcome, '"驳回"'),
    ...(recipe.chances
      ? [
          set('lose', chances, chances + ' - 1'),
          cond('empty', chances + ' <= 0', 'retry'),
          menu(
            '还可以继续核对。',
            Array.from({ length: Math.max(1, recipe.chances - 1) }, (_, i) =>
              opt('n' + (i + 1), '继续（剩余 ' + (i + 1) + ' 次）', 'resume', chances + ' == ' + (i + 1)),
            ),
          ),
        ]
      : [jump('resume')]),
  );
  add(
    'retry',
    '本轮重试',
    menu('本轮机会已用尽，已取得的线索会保留。', [
      opt('retry', '重试本轮', 'reset'),
      ...(storyCalls ? [opt('withdraw', '结束本次挑战', 'withdraw', visitMode + ' == 2')] : []),
    ]),
  );
  add(
    'reset',
    '恢复本轮',
    ...rounds.slice(1).map((r) => cond(r.id, eq(phase, r.id), 'reset_' + r.id)),
    jump('reset_' + rounds[0]!.id),
  );
  rounds.forEach((r, i) => {
    const round = 'round_' + r.id;
    add(
      'reset_' + r.id,
      '开始 · ' + r.name,
      set('attempts', chances, String(recipe.chances)),
      set('phase', phase, JSON.stringify(r.id)),
      ...r.lines.map((l) => set('clear_' + l.id, vid('pressed_' + l.id), '0')),
      jump(round),
    );
    const choices = r.lines.flatMap((l) => {
      const ready = l.after ? vid('pressed_' + l.after) + ' == 1' : '';
      if (!l.revised) return [opt('line_' + l.id, l.text, 'line_' + l.id, ready)];
      const visible = (n: number) => [ready, vid('pressed_' + l.id) + ' == ' + n].filter(Boolean).join(' && ');
      return [
        opt('line_' + l.id, l.text, 'line_' + l.id, visible(0)),
        opt('revised_' + l.id, l.revised, 'line_' + l.id, visible(1)),
      ];
    });
    add(
      round,
      r.name,
      set('clear', active, '""'),
      set('cleartext', caption, '""'),
      bg(r.image),
      menu(r.name + '｜' + r.goal, [...choices, opt('back', '返回' + labels.investigate, 'map')]),
    );
    const navigation = recipe.look.testimonyNavigation;
    function adjacentOptions(index: number, direction: 'previous' | 'next', label: string) {
      const neighbors = direction === 'previous' ? r.lines.slice(0, index).reverse() : r.lines.slice(index + 1);
      const skipped: string[] = [];
      const choices: ReturnType<typeof opt>[] = [];
      for (const line of neighbors) {
        const requirement = line.after ? vid('pressed_' + line.after) : '';
        if (requirement && skipped.includes(requirement)) continue;
        const visibility = [...skipped.map(variable => variable + ' != 1'), ...(requirement ? [requirement + ' == 1'] : [])].join(' && ');
        choices.push(opt('nav_' + direction + '_' + line.id, label, 'line_' + line.id, visibility));
        if (!requirement) break;
        skipped.push(requirement);
      }
      return choices;
    }
    r.lines.forEach((l, index) => {
      const actions = [
        opt('press', labels.press, 'press_' + l.id),
        opt('dossier', labels.list, 'book'),
        opt('list', '返回' + r.name, round),
        ...(navigation ? [
          ...adjacentOptions(index, 'previous', navigation.previous),
          ...adjacentOptions(index, 'next', navigation.next),
        ] : []),
      ];
      add(
        'line_' + l.id,
        r.name + ' · ' + l.text.slice(0, 18),
        set('active', active, JSON.stringify(l.id)),
        ...(l.revised ? [cond('revised', vid('pressed_' + l.id) + ' == 1', 'revised_' + l.id)] : []),
        set('caption', caption, JSON.stringify(l.text)),
        bg(r.image),
        menu(l.text, actions),
      );
      if (l.revised)
        add(
          'revised_' + l.id,
          '修订 · ' + l.text.slice(0, 18),
          set('caption', caption, JSON.stringify(l.revised)),
          bg(r.image),
          menu(l.revised, actions),
        );
      add(
        'press_' + l.id,
        labels.press + ' · ' + l.text.slice(0, 18),
        set('pressed', vid('pressed_' + l.id), '1'),
        say(l.press),
        jump('line_' + l.id),
      );
    });
    const next = rounds[i + 1];
    add(
      'pass_' + r.id,
      '通过 · ' + r.name,
      set('outcome', outcome, '"通过"'),
      bg(r.image),
      say(r.success),
      ...(next
        ? [jump('reset_' + next.id)]
        : [
            ...(recipe.result ? [set('result', recipe.result, 'true')] : []),
            ...(storyCalls ? [cond('return', visitMode + ' >= 1', 'return')] : []),
            step(
              'finish',
              recipe.exit
                ? { kind: 'jump', targetLabel: recipe.exit }
                : { kind: 'end', endingName: recipe.labels.ending },
            ),
          ]),
    );
  });
  return { chapter, entry: sid('entry'), scenes, variables };
}
