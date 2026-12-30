import { useState } from "react";
import { isSharedItemDocument, itemDocumentLimits, type SharedItemDocument } from "@world-studio/project-domain";
import { WorkspaceDialog } from "./WorkspaceDialog";

export function ItemDocumentDialog({ name, value, onApply, onClose }: {
  name: string;
  value: SharedItemDocument | undefined;
  onApply: (value?: SharedItemDocument) => void;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(value?.label ?? "阅览原文");
  const [pages, setPages] = useState(value?.pages ?? [{ title: "", text: "" }]);
  const [index, setIndex] = useState(0);
  const current = pages[index];
  function move(delta: number) {
    const next = pages.slice();
    next.splice(index + delta, 0, ...next.splice(index, 1));
    setPages(next);
    setIndex(index + delta);
  }
  function edit(patch: Partial<SharedItemDocument["pages"][number]>) {
    setPages(pages.map((page, i) => i === index ? { ...page, ...patch } : page));
  }
  return <WorkspaceDialog title="文字附件" location={name} onClose={onClose} className="item-document-editor"
    footer={<footer className="item-book-authoring-footer"><button type="button" onClick={onClose}>取消</button>
      <button type="button" className="studio-primary" disabled={!!pages.length && !isSharedItemDocument({ label, pages })}
        onClick={() => onApply(pages.length ? { label: label.trim(), pages: pages.map(page => ({ title: page.title.trim(), text: page.text.trim() })) } : undefined)}>
        {pages.length ? "采用到条目草稿" : "移除附件入口"}</button></footer>}>
    <div className="item-archive-entry-fields">
      <label>入口名称<input value={label} maxLength={itemDocumentLimits.label} onChange={event => setLabel(event.target.value)}/></label>
      {current && <label>编辑页<select aria-label="编辑页" value={index} onChange={event => setIndex(Number(event.target.value))}>
        {pages.map((page, i) => <option key={i} value={i}>{i + 1} / {pages.length}　{page.title || "未命名页"}</option>)}
      </select></label>}
      <div className="item-book-preview-tools">
        <button type="button" disabled={pages.length >= itemDocumentLimits.pages}
          onClick={() => { setIndex(pages.length); setPages([...pages, { title: "", text: "" }]); }}>添加页</button>
        {current && <><button type="button" disabled={!index} onClick={() => move(-1)}>前移</button>
          <button type="button" disabled={index === pages.length - 1} onClick={() => move(1)}>后移</button>
          <button type="button" onClick={() => {
            setPages(pages.filter((_, i) => i !== index));
            setIndex(Math.max(0, Math.min(index, pages.length - 2)));
          }}>移除此页</button></>}
      </div>
      {current && <><label>页标题<input value={current.title} maxLength={itemDocumentLimits.title}
        onChange={event => edit({ title: event.target.value })}/></label>
        <label>正文<textarea rows={7} value={current.text} maxLength={itemDocumentLimits.text}
          onChange={event => edit({ text: event.target.value })}/></label></>}
    </div>
  </WorkspaceDialog>;
}
