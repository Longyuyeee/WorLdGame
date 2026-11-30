import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('请在 Windows x64 上构建此验收包。');
const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(process.argv[2] ?? resolve(root, 'dist/web-author-acceptance/WorLd-Studio-Web-作者验收包.zip'));
const web = resolve(root, 'apps/editor/dist');
const launcher = [
  '@echo off',
  'setlocal',
  'chcp 65001 >nul',
  'pushd "%~dp0" || exit /b 1',
  'set "studio_open=--open"',
  'if "%~1"=="--no-open" set "studio_open="',
  '"runtime\\node.exe" "serve.mjs" %studio_open%',
  'set "studio_exit=%errorlevel%"',
  'popd',
  'if not "%studio_exit%"=="0" pause',
  'exit /b %studio_exit%',
  '',
].join('\r\n');
const entries = {
  'web/index.html': await readFile(resolve(web, 'index.html')),
  '打开编辑器.cmd': Buffer.from(launcher),
  '作者任务清单.txt': await readFile(resolve(root, 'docs/acceptance/web-author/作者任务清单.txt')),
  '回港前的信号-验收样章.zip': await readFile(resolve(root, 'evidence/web-author-acceptance/signal-story-starter.zip')),
  'serve.mjs': await readFile(resolve(root, 'tools/web-author-acceptance/serve.mjs')),
  'runtime/node.exe': await readFile(process.execPath),
  'runtime/LICENSE.txt': await readFile(resolve(dirname(process.execPath), 'LICENSE')),
};
for (const file of await readdir(resolve(web, 'assets'), { withFileTypes: true })) {
  if (!file.isFile() || !/^[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)+$/.test(file.name)) throw Error(`无法打包编辑器资源：${file.name}`);
  entries[`web/assets/${file.name}`] = await readFile(resolve(web, 'assets', file.name));
}

await mkdir(dirname(output), { recursive: true });
await writeFile(output, zipSync(entries, { level: 6 }), { flag: 'wx' });
console.log(output);
