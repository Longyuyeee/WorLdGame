import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron';
import { spawn } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
app.setName('WorLd Packager');
const testProfile = process.argv.find(value => value.startsWith('--test-profile='))?.slice(15);
if (testProfile) app.setPath('userData', testProfile);
let window;
let building = false;
let completed;
let preview;
app.whenReady().then(async () => {
  window = new BrowserWindow({ width: 940, height: 790, minWidth: 580, minHeight: 520, show: !process.argv.includes('--test-hidden'), webPreferences: { preload: join(import.meta.dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  window.setMenu(null);
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.on('close', event => { if (building) { event.preventDefault(); window.webContents.send('progress', '正在打包，请等完成后再关闭窗口。'); } });
  ipcMain.handle('choose-directory', async () => {
    const result = await dialog.showOpenDialog(window, { properties: ['openDirectory', 'createDirectory'] });
    return result.canceled ? null : result.filePaths[0];
  });
  ipcMain.handle('choose-file', async (_event, kind) => {
    const filters = kind === 'keystore' ? [{ name: '签名密钥库', extensions: ['jks', 'keystore', 'p12', 'pfx'] }, { name: '所有文件', extensions: ['*'] }]
      : [{ name: 'WorLd 单文件游戏', extensions: ['html', 'htm'] }];
    const result = await dialog.showOpenDialog(window, { properties: ['openFile'], filters });
    return result.canceled ? null : result.filePaths[0];
  });
  ipcMain.handle('build', async (_event, { source, parent, name, platform = 'windows', code, signing, sdk, keystore, alias, storepass, keypass }) => {
    if (building) return { error: '正在打包，请稍候。' };
    completed = undefined;
    if (!source?.trim() || !parent?.trim() || !name?.trim() || /[<>:"/\\|?*]/.test(name) || /[. ]$/.test(name) || name === '.' || name === '..' || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)) return { error: '请选择游戏目录、保存位置，并填写有效的新文件夹名。' };
    const android = platform === 'android';
    if (!android && platform !== 'windows') return { error: '请选择有效的目标平台。' };
    building = true;
    const output = join(parent, android && !name.toLowerCase().endsWith('.apk') ? name + '.apk' : name);
    try {
      await new Promise((done, fail) => {
        const tool = android ? 'build-android-player.mjs' : 'build-windows-player.mjs';
        const args = [join(root, 'tools', tool), output, `--game=${source}`];
        const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
        if (android) {
          args.push('--version-code=' + code);
          if (sdk) args.push('--sdk=' + sdk);
          if (signing === 'release') {
            args.push('--release');
            Object.assign(env, { WORLD_ANDROID_KEYSTORE: keystore, WORLD_ANDROID_KEY_ALIAS: alias,
              WORLD_ANDROID_STORE_PASSWORD: storepass, WORLD_ANDROID_KEY_PASSWORD: keypass || storepass });
          }
        }
        const child = spawn(process.execPath, args, { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        let errors = '';
        child.stderr.on('data', data => { errors += data.toString(); });
        child.stdout.on('data', data => window.webContents.send('progress', data.toString().trim()));
        child.once('error', fail);
        child.once('exit', code => code === 0 ? done() : fail(new Error(errors.match(/Error: ([^\r\n]+)/)?.[1] ?? '打包失败，请检查可用磁盘空间与目录权限，并选择新的输出文件夹重试。')));
      });
      completed = { output, android };
      return { output, android };
    } catch (error) { return { error: error.message }; }
    finally { building = false; }
  });
  ipcMain.handle('open-output', async () => completed ? shell.openPath(completed.android ? dirname(completed.output) : completed.output) : '请先完成打包。');
  ipcMain.handle('play-output', async () => {
    if (!completed || completed.android || building) return '请先完成 Windows 打包。';
    if (preview) return '游戏已经启动，请切换到游戏窗口；退出游戏后可以再次试玩。';
    const environment = { ...process.env }; delete environment.ELECTRON_RUN_AS_NODE;
    const args = process.argv.includes('--test-hidden') ? ['--mute-audio', '--test-hidden', '--remote-debugging-port=9238', `--test-profile=${join(testProfile ?? app.getPath('userData'), 'preview')}`] : [];
    try {
      await new Promise((done, fail) => {
        const child = spawn(join(completed.output, 'WorLdPlayer.exe'), args, { env: environment, windowsHide: true, stdio: 'ignore' });
        preview = child;
        child.once('spawn', done);
        child.once('error', error => { preview = undefined; fail(error); });
        child.once('exit', () => { preview = undefined; if (!window.isDestroyed()) window.webContents.send('preview-ended'); });
      });
      return '';
    } catch { return '无法启动游戏，请检查游戏包是否被移动或删除，重新打包后再试。'; }
  });
  await window.loadFile(join(import.meta.dirname, 'index.html'));
});
app.on('window-all-closed', () => app.quit());
