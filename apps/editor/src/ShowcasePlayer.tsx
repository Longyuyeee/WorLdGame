import { useEffect, useState } from "react";
import { createFormalWebArtifact } from "./formal-web-export";
import { loadShowcase, showcases, type ShowcaseId } from "./showcase-catalog";

// The public demo uses the same packaged player, media and save handling as the author's HTML export.
export function ShowcasePlayer({ id }: { id: ShowcaseId }) {
  const [html, setHtml] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    document.title = showcases[id].title;
    async function load() {
      const [archive, { default: runtime }] = await Promise.all([
        loadShowcase(id, { signal }), import("virtual:world-player-export"),
      ]);
      const result = await createFormalWebArtifact(archive.project, { read: async digest => archive.blobs.get(digest) ?? null }, runtime, signal);
      if (!signal.aborted) setHtml(result.html);
    }
    void load().catch(reason => { if (!signal.aborted) setError(reason instanceof Error ? reason.message : "无法打开试玩。"); });
    return () => controller.abort();
  }, [id, attempt]);
  if (html) return <iframe title={showcases[id].title} allowFullScreen srcDoc={html} className="studio-showcase-player"/>;
  return <main className="studio-showcase-loading"><h1>{showcases[id].title}</h1>
    {error ? <><p role="alert">{error}</p><button type="button" onClick={() => { setError(""); setAttempt(n => n + 1); }}>重试</button></> : <p role="status">正在载入试玩…</p>}
    <a href={location.pathname}>返回编辑器</a>
  </main>;
}
