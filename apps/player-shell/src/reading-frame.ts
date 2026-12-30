import type { CSSProperties } from "react";
import { resolveWebReadingToolbarButton, type ReadingFrame, type ReadingPanel, type ReadingRect, type WebPlayerSkin } from "@world-studio/project-domain";

export function readingRectStyle(r:ReadingRect):CSSProperties {
  return {left:r.x+"%",top:r.y+"%",width:r.width+"%",height:r.height+"%"};
}

// Both preview and game use the stage width, independent of browser zoom and letterboxing.
export function readingPanelStyle(panel:ReadingPanel, label?:string):CSSProperties {
  const max=label ? panel.width/(Array.from(label).length+2) : Infinity;
  // Single-line labels also have to fit vertically in a 16:9 stage.
  const size=Math.min(panel.size*100/1366,max,label ? panel.height*9/16/1.4 : Infinity);
  return {
    ...readingRectStyle(panel),
    "--rf-ink":panel.ink, "--rf-fill":panel.fill+Math.round(panel.opacity*2.55).toString(16).padStart(2,"0"),
    "--rf-width":panel.width / 100, "--rf-height":panel.height / 100, "--rf-type":size / 100,
    "--rf-size":size+"cqw", "--rf-align":panel.align,
    "--rf-pack":panel.align==="left" ? "flex-start" : panel.align==="right" ? "flex-end" : "center",
  } as CSSProperties;
}

// Allow room for the inter-button gap and padding when fitting a long menu label.
export function readingBar(frame: ReadingFrame, skin?: WebPlayerSkin, command?: string, shortcut?: string) {
  const { content } = resolveWebReadingToolbarButton(skin?.readingToolbar?.buttons, "menu");
  const title = command || content?.label?.trim() || "菜单";
  const label = content?.display === "icon" ? "☰" : content?.display === "text" || command ? title : title+" ☰";
  return { label, style: readingPanelStyle(frame.bar,
    shortcut ? (frame.showHistory ? "历史　" : "") + shortcut+"　　"+label+"　" : frame.showHistory ? "历史　"+label+"　" : label) };
}
