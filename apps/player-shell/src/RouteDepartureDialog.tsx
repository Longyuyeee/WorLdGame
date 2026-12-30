import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { WebRouteGuide } from "@world-studio/project-domain";
import "./player-route-map.css";

export function matchesRouteReminder(guide: WebRouteGuide | undefined, choiceId: string | undefined, optionId: string) {
  if (!choiceId || guide?.action !== "place" || !guide.beforeLeaving) return false;
  const target = guide.beforeLeaving.option;
  return !target || (target.choiceId === choiceId && target.optionId === optionId);
}

export type DepartureAction = "place" | "skip" | "manage" | "cancel";

export function RoutePrompt<Action extends string>({ accent, cancel, onResolve, children }: {
  accent: string;
  cancel: Action;
  onResolve: (action: Action) => void;
  children: (finish: (action: Action) => void, title: string, description: string) => ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId(), description = useId();
  const resolved = useRef(false);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector("button")?.focus({preventScroll: true});
    return () => element.close();
  }, []);
  function finish(action: Action) {
    if (resolved.current) return;
    resolved.current = true;
    dialog.current?.close();
    onResolve(action);
  }
  return <dialog ref={dialog} className="route-departure" aria-labelledby={title} aria-describedby={description}
    style={{ "--route-accent": accent } as CSSProperties}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); finish(cancel); }}
    onKeyUp={event => event.stopPropagation()}
    onKeyDown={event => {
      event.stopPropagation();
      if (event.repeat && ["Enter", " ", "Escape"].includes(event.key)) event.preventDefault();
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const body = event.currentTarget.querySelector<HTMLElement>("[data-prompt-scroll]");
      if (body && ["ArrowDown", "ArrowUp", "PageUp", "PageDown"].includes(event.key)) {
        event.preventDefault();
        const delta = event.key.startsWith("Page") ? body.clientHeight * 0.9 : 40;
        body.scrollTop += event.key.endsWith("Up") ? -delta : delta;
        return;
      }
      const backward = event.key === "ArrowLeft" || (event.key === "Tab" && event.shiftKey);
      if (!backward && event.key !== "ArrowRight" && event.key !== "Tab") return;
      event.preventDefault();
      const buttons = Array.from(event.currentTarget.querySelectorAll("button"));
      const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(index + (backward ? -1 : 1) + buttons.length) % buttons.length]?.focus();
    }}>
    {children(finish, title, description)}
  </dialog>;
}

export function RouteDepartureDialog({ name, count, limit, option, prompt, accent, onResolve }: {
  name: string;
  count: number;
  limit: number;
  option: string;
  prompt: string | undefined;
  accent: string;
  onResolve: (action: DepartureAction) => void;
}) {
  const full = count >= limit;
  return <RoutePrompt<DepartureAction> accent={accent} cancel="cancel" onResolve={onResolve}>
    {(finish, title, description) => <>
        <header><strong>◇　{name}　{count} / {limit}</strong><span>{option}</span></header>
        <h2 id={title}>{full ? name + "已满" : "离开前放置" + name + "？"}</h2>
        <p id={description}>{full ? "可先在路线图中移除一枚旧标记，再回来选择。直接继续不会覆盖已有标记。"
          : prompt || "放置后，可以从路线图回到这里再做选择。"}</p>
        <footer>
          <button type="button" onClick={() => finish(full ? "manage" : "place")}>{full ? "管理标记" : "放置并继续"}</button>
          <button type="button" onClick={() => finish("skip")}>直接继续</button>
          <button type="button" data-route-cancel onClick={() => finish("cancel")}>取消</button>
        </footer>
    </>}
  </RoutePrompt>;
}
