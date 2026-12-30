import { cp, mkdir, mkdtemp, rename, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('请在 Windows x64 上生成作者打包器。');
const root = resolve(import.meta.dirname, '..');
const runtime = join(root, 'node_modules/electron/dist');
if (!await stat(join(runtime, 'electron.exe')).then(s => s.isFile(), () => false)) throw Error('请先安装项目使用的 Windows x64 Electron 运行时。');
const output = join(root, 'apps/editor/public/downloads/world-game-packager-win-x64.zip');
await mkdir(dirname(output), { recursive: true });
const stage = await mkdtemp(join(tmpdir(), 'world-author-tools-'));
const archive = await mkdtemp(join(dirname(output), '.world-build-'));
try {
  const kit = join(stage, 'WorLd-Game-Packager');
  const paths = ['apps/android-player/GameActivity.java', 'apps/windows-player/main.mjs', 'tools/windows-package-ui',
    'tools/build-windows-player.mjs', 'tools/build-android-player.mjs', 'tools/standalone-player-input.mjs', 'build-native-game.cmd', 'node_modules/electron/dist'];
  for (const path of paths) {
    const destination = join(kit, path);
    await mkdir(dirname(destination), { recursive: true });
    await cp(join(root, path), destination, { recursive: true });
  }
  const file = join(archive, basename(output));
  await promisify(execFile)('tar.exe', ['-caf', file, '-C', stage, basename(kit)], { windowsHide: true });
  await rename(file, output);
  console.log(output);
} finally {
  await rm(stage, { recursive: true, force: true });
  await rm(archive, { recursive: true, force: true });
}
