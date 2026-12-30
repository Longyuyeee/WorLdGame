import type { ReactNode } from "react";

export function PosterTitleMenu({children}: {children?: ReactNode}) {
  return <div className="player-poster-menu" onKeyDown={event => {
    const vertical = !!event.currentTarget.closest("[data-title-sidebar]");
    const previous = vertical ? "ArrowUp" : "ArrowLeft";
    const next = vertical ? "ArrowDown" : "ArrowRight";
    if (event.key !== previous && event.key !== next) return;
    if (!(event.target instanceof HTMLButtonElement) || event.target.closest("dialog")) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"))
      .filter(button => !button.closest("dialog") && button.getClientRects().length);
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    event.stopPropagation();
    const step = event.key === next ? 1 : -1;
    buttons[(index + step + buttons.length) % buttons.length]?.focus({preventScroll:true});
  }}>{children}</div>;
}
