import { useId, useRef, useState } from "react";
import {
  WEB_LAYOUT_ACTION_LABELS, WEB_LAYOUT_SURFACE_LABELS, hasWebCredits, readWebCredits, webLayoutActions, webLayoutIsAdditional, webLayoutIsCollectionAction, webLayoutLocationMenu,
  type CanonicalProject, type WebCustomPage, type WebLayoutAction, type WebLayoutComponent, type WebLayoutSurface,
} from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";
import "./styles/layout-button-binding.css";

type Binding = WebLayoutAction | "custom-page" | "custom-back";
type ActionHint = { outcome: string; availability?: string };
const hints: Record<Binding, ActionHint> = {
  start: { outcome: "从作品开头进入故事。已有可恢复进度时，沿用播放器的确认流程。" },
  load: { outcome: "打开档案并切到「读取进度」。玩家选择已有档位后读取，从剧情中读取时会先确认。", availability: "设备需支持本机存档。空档位不能读取。" },
  save: { outcome: "打开档案并切到「保存进度」。玩家选择档位后才会写入。", availability: "到达可保存的剧情节点才能使用。场景回想中不可保存。" },
  menu: { outcome: "打开阅读菜单。关闭后回到当前剧情。" },
  history: { outcome: "沿用作品的历史入口设置。若已设置优先打开路线图，将先显示路线图。", availability: "尚未记录对白时，会显示空状态。" },
  readingLog: { outcome: "显示本次游玩的文字记录。即使历史入口默认打开路线图，也会先显示文字。", availability: "尚未记录对白时，会显示空状态。" },
  routeMap: { outcome: "打开当前作品的剧情路线图，由玩家选择位置和操作。", availability: "请先在页面工作台启用剧情路线图。场景回想中不可用。" },
  preferences: { outcome: "打开玩家设置。关闭后回到原来的内容。" },
  credits: { outcome: "打开制作名单。", availability: "先在作品里填写制作名单，玩家才可使用此按钮。" },
  additional: { outcome: "打开附加内容总览。各收藏项仍按作品进度解锁。", availability: "场景回想中不可打开。" },
  gallery: { outcome: "直接打开 CG 画廊。玩家在剧情里见过的画面可以查看，其他画面按作品设置显示锁定信息。" },
  music: { outcome: "直接打开音乐室。已收录的音乐可以播放，未解锁的音乐仍保持锁定。" },
  replay: { outcome: "直接打开场景回想。已达成对应结局且保留回想记录的场景可以重温。" },
  endings: { outcome: "直接打开结局收集。玩家可以查看已达成进度，未发现的结局按作品设置显示。" },
  currentEnding: { outcome: "打开结局收集，定位并高亮本次剧情到达的结局。", availability: "正式结局已有收藏记录时可用。场景回想中不可打开。" },
  artwork: { outcome: "隐藏对白和阅读控件，查看当前舞台。", availability: "仅在阅读且当前画面允许时使用。" },
  resume: { outcome: "关闭当前界面，返回原来的内容。" },
  caseMove: { outcome: "打开当前位置的移动菜单，沿用直达路线和进入条件。", availability: "到达已启用现场移动的调查地点时可用。在窄屏上会并入现场操作区。隐藏或不可用时显示原入口。" },
  caseTalk: { outcome: "打开当前位置的交谈菜单，沿用话题条件和已交谈状态。", availability: "当前位置有可列出的话题时可用。在窄屏上会并入现场操作区。隐藏或不可用时显示原入口。" },
  "custom-page": { outcome: "打开选择的自定义页面。关掉它会回到原来的内容。", availability: "目标页面需要存在并启用。" },
  "custom-back": { outcome: "回到上一个自定义页面。只有一页时，关闭自定义页面。" },
};

export function LayoutButtonBinding({ component, surface, surfaceLabel, resumeLabel, project, pages, onChange }: {
  component: WebLayoutComponent;
  surface: WebLayoutSurface;
  surfaceLabel?: string | undefined;
  resumeLabel?: string | undefined;
  project: CanonicalProject;
  pages: readonly WebCustomPage[];
  onChange: (component: WebLayoutComponent) => void;
}) {
  const current = component.navigation?.kind === "page" ? "custom-page" : component.navigation?.kind === "back" ? "custom-back" : component.action;
  const currentPage = component.navigation?.kind === "page" ? component.navigation.pageId : "";
  const [draft, setDraft] = useState<{ action: Binding; pageId: string }>();
  const trigger = useRef<HTMLButtonElement>(null);
  const radioGroup = useId();
  const inCustomPage = surfaceLabel !== undefined;
  const nativeActions = webLayoutActions(surface);
  const collectionOptions = nativeActions.filter(webLayoutIsCollectionAction);
  const investigationOptions = inCustomPage ? [] : nativeActions.filter(webLayoutLocationMenu);
  const pageOptions: readonly Binding[] = [...nativeActions.filter(action => !webLayoutIsCollectionAction(action) && !webLayoutLocationMenu(action)), "custom-page", ...(inCustomPage || current === "custom-back" ? ["custom-back" as const] : [])];
  const groups = [
    { name: "页面动作", options: pageOptions },
    ...(investigationOptions.length ? [{ name: "调查玩法", options: investigationOptions }] : []),
    ...(collectionOptions.length ? [{ name: "收藏与结局", options: collectionOptions }] : []),
  ];
  const destination = pages.find(page => page.id === (draft?.pageId ?? currentPage));
  const label = (action: Binding) => {
    if (action === "custom-page") return "打开自定义页面";
    if (action === "custom-back") return "返回自定义页面的上一页";
    if (action !== "resume") return WEB_LAYOUT_ACTION_LABELS[action];
    if (resumeLabel) return resumeLabel;
    if (inCustomPage) return "关闭自定义页面";
    if (surface === "ending") return "回到标题";
    if (surface === "menu" || surface === "additional") return "返回故事";
    if (webLayoutIsAdditional(surface)) return "返回收藏总览";
    return WEB_LAYOUT_ACTION_LABELS.resume;
  };
  const describe = (action: Binding): ActionHint => {
    if (action === "resume" && surface === "ending") return { outcome: "结束本次故事并回到标题。从场景回想进入时，返回原剧情。" };
    if (action === "resume" && inCustomPage) return { outcome: "关闭自定义页面，回到打开它之前的界面。" };
    if (action === "resume" && surface !== "additional" && webLayoutIsAdditional(surface)) return { outcome: "返回收藏总览，继续浏览其他收藏内容。" };
    return hints[action];
  };
  const availability = (action: Binding) => action === "credits" && !hasWebCredits(readWebCredits(project))
    ? "这个作品还没有填写制作名单。绑定可以保存，试玩时按钮暂不可用。"
    : action === "custom-page" && !pages.some(page => page.layout.enabled) ? "先创建并启用一个自定义页面。"
    : action === "custom-back" && !inCustomPage ? "此动作只在自定义页面内可用，请重新绑定。"
    : describe(action).availability ?? (collectionOptions.some(option => option === action) ? "仍可查看尚未解锁的分组和空列表。场景回想中不可打开。" : undefined);
  const originalPage = pages.find(page => page.id === currentPage && page.layout.enabled);
  const summary = current === "custom-page" ? originalPage ? "打开「" + originalPage.name + "」" : "自定义页面不可用" : label(current);
  const hasPages = pages.some(page => page.layout.enabled);
  const canApply = !!draft && groups.some(group => group.options.includes(draft.action)) && (draft.action !== "custom-page" || destination?.layout.enabled);
  const changed = !!draft && (draft.action !== current || draft.action === "custom-page" && draft.pageId !== currentPage);
  const interaction = component.interaction;
  const rule = interaction?.event ? interaction.then === interaction.event.otherwise.then
    ? interaction.then === "none" ? "现有按钮事件的两种结果都停在原画面。若需调用绑定，请在按钮事件中允许继续。" : undefined
    : "现有按钮事件只有允许继续的结果才会调用绑定。"
    : interaction?.then === "none" ? "现有变量动作设置为只修改变量。若需调用绑定，请把变量动作完成后的行为设为继续。" : undefined;
  const close = () => {
    setDraft(undefined);
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };
  const apply = () => {
    if (!draft || !canApply || !changed) return;
    const { navigation: _navigation, ...button } = component;
    if (draft.action === "custom-page") onChange({ ...button, navigation: { kind: "page", pageId: draft.pageId } });
    else if (draft.action === "custom-back") onChange({ ...button, navigation: { kind: "back" } });
    else onChange({ ...button, action: draft.action });
    close();
  };

  return <>
    <div className="layout-binding-summary">
      <div><strong>按钮动作</strong><span>{summary}</span></div>
      <button ref={trigger} type="button" aria-haspopup="dialog" onClick={() => setDraft({ action: current, pageId: currentPage })}>更改动作</button>
    </div>
    {rule && <small className="layout-binding-rule">{rule}</small>}
    {draft && <WorkspaceDialog title="绑定按钮动作"
      location={`${surfaceLabel ?? WEB_LAYOUT_SURFACE_LABELS[surface]} · ${component.name?.trim() || component.text}`}
      className="layout-binding-dialog" onClose={close}
      closeLabel="关闭动作绑定">
      <div className="layout-binding-body">
        <div className="layout-binding-choices">
          <fieldset>
            <legend>玩家点击时</legend>
            {groups.map(group => <div className="layout-binding-option-group" key={group.name}>
              {groups.length > 1 && <h4>{group.name}</h4>}
              {group.options.map(action => <label key={action} data-selected={draft.action === action}>
              <input type="radio" name={radioGroup} value={action} checked={draft.action === action}
                disabled={action === "custom-page" && !hasPages}
                onChange={() => setDraft({ action, pageId: draft.pageId })}/>
              <span>{label(action)}</span>
              {action === "custom-page" && !hasPages && <small>还没有可用页面</small>}
              </label>)}
            </div>)}
          </fieldset>
        </div>
        <aside className="layout-binding-outcome">
          <h3>玩家看到的结果</h3>
          <div className="layout-binding-result" aria-live="polite">
            <strong>{label(draft.action)}</strong>
            <p>{describe(draft.action).outcome}</p>
            {availability(draft.action) && <small>{availability(draft.action)}</small>}
          </div>
          {draft.action === "custom-page" && <label className="layout-binding-destination">目标页面
            <select aria-label="按钮打开的自定义页面" value={destination?.layout.enabled ? destination.id : ""} onChange={event => setDraft({ ...draft, pageId: event.currentTarget.value })}>
              <option value="">{draft.pageId ? "原目标不可用，请重新选择" : "选择目标页面"}</option>
              {pages.filter(page => page.layout.enabled).map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
            </select></label>}
          {rule && <p className="layout-binding-rule">{rule}</p>}
          <p>确认后可回到画布，用静音预览实际点击这个按钮。</p>
        </aside>
      </div>
      <footer className="layout-binding-footer">
        <button type="button" onClick={close}>取消</button>
        <button type="button" className="layout-binding-apply" disabled={!canApply || !changed} onClick={apply}>应用到按钮</button>
      </footer>
    </WorkspaceDialog>}
  </>;
}
