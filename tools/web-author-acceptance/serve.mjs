import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const port = 4873;
const authority = `127.0.0.1:${port}`;
const url = `http://${authority}/`;
const web = new URL('./web/', import.meta.url);
const contentTypes = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  wasm: 'application/wasm',
};

try {
  await readFile(new URL('index.html', web));
} catch {
  console.error('缺少编辑器文件，请重新完整解压验收包。');
  process.exit(1);
}

const server = createServer(async (request, response) => {
  if (request.headers.host !== authority) return response.writeHead(404).end();
  if (request.method !== 'GET' && request.method !== 'HEAD') return response.writeHead(405, { Allow: 'GET, HEAD' }).end();
  const path = request.url?.split('?')[0] ?? '';
  const file = path === '/' ? 'index.html' : /^\/assets\/[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+$/.test(path) ? path.slice(1) : null;
  if (!file) return response.writeHead(404).end();
  try {
    const bytes = await readFile(new URL(file, web));
    response.writeHead(200, {
      'Content-Type': contentTypes[file.split('.').at(-1)] ?? 'application/octet-stream',
      'Content-Length': bytes.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : bytes);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE'
    ? `启动地址已被占用。如果已打开这份验收包，回到 ${url} 继续。`
    : `编辑器启动失败：${error.message}`);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  console.log(`WorLd Studio 已启动。请在 Chrome 或 Edge 打开 ${url}，保存后才能关闭本窗口。`);
  if (process.argv.includes('--open')) {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], error => {
      if (error) console.log(`请将地址 ${url} 复制到浏览器打开。`);
    });
  }
});
