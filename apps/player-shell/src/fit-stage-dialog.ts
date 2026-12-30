/** A top-layer dialog uses viewport coordinates even inside a letterboxed game. */
export function fitStageDialog(dialog: HTMLDialogElement, stage: HTMLElement) {
  const fit = () => {
    const rect = stage.getBoundingClientRect();
    const left = Math.max(0, rect.left), top = Math.max(0, rect.top);
    Object.assign(dialog.style, { left: left + "px", top: top + "px",
      width: Math.max(0, Math.min(innerWidth, rect.right) - left) + "px",
      height: Math.max(0, Math.min(innerHeight, rect.bottom) - top) + "px" });
  };
  fit();
  const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(fit);
  observer?.observe(stage);
  window.addEventListener("resize", fit);
  window.addEventListener("scroll", fit, true);
  return () => {
    observer?.disconnect();
    window.removeEventListener("resize", fit);
    window.removeEventListener("scroll", fit, true);
    for (const property of ["left", "top", "width", "height"]) dialog.style.removeProperty(property);
  };
}
