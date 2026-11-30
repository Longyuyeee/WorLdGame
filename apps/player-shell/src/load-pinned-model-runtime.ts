function loadScript(url: string, sha384: string, label: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.crossOrigin = "anonymous";
    script.integrity = "sha384-" + sha384;
    script.referrerPolicy = "no-referrer";
    const finish = (error?: string) => {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
      error ? reject(Error(error)) : resolve();
    };
    const timer = setTimeout(() => finish(`连接 ${label} 运行时超时，暂用静态替代图。`), 5000);
    script.onload = () => finish();
    script.onerror = () => finish(`无法加载 ${label} 运行时，暂用静态替代图。`);
    document.head.append(script);
  });
}

export async function loadPinnedModelRuntime(urls: readonly [string, ...string[]], sha384: string, label: string): Promise<void> {
  for (const url of urls) {
    try { await loadScript(url, sha384, label); return; }
    catch (error) { if (url === urls.at(-1)) throw error; }
  }
}
