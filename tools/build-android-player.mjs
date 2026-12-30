import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import { access, copyFile, link, mkdir, mkdtemp, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, delimiter, dirname, extname, join, resolve } from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { readStandaloneGame, androidGameId } from './standalone-player-input.mjs';

const execute = promisify(execFile);
const androidSource = resolve(import.meta.dirname, '../apps/android-player/GameActivity.java');
const suffix = process.platform === 'win32' ? '.exe' : '';
const exists = path => access(path).then(() => true, () => false);
const xml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const usage = '用法：node tools/build-android-player.mjs <新文件.apk> --game=<单文件 HTML> [--sdk=<SDK 目录>] [--version-code=1] [--release]';

async function run(bin, args, cwd, env = process.env) {
  try { return await execute(bin, args, { cwd, env, windowsHide: true, maxBuffer: 4 * 1024 * 1024 }); }
  catch (error) {
    if (error.code === 'ENOENT') throw Error('找不到构建工具 ' + basename(bin) + '。请检查 JDK 17+ 和 Android SDK 安装位置。');
    throw Error(basename(bin) + ' 执行失败：' + (error.stderr?.trim() || error.stdout?.trim() || error.code));
  }
}

async function testKey(keytool, cwd) {
  const dir = join(homedir(), '.world-studio', 'android');
  const key = join(dir, 'preview.p12');
  if (await exists(key)) return key;
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const staging = await mkdtemp(join(dir, 'preview-'));
  try {
    const candidate = join(staging, 'preview.p12');
    await run(keytool, ['-genkeypair', '-noprompt', '-storetype', 'PKCS12', '-keystore', candidate,
      '-alias', 'preview', '-storepass', 'android', '-keypass', 'android', '-keyalg', 'RSA', '-keysize', '2048',
      '-validity', '10000', '-dname', 'CN=WorLd Studio Local Preview'], cwd);
    // A concurrent first build may have already installed its complete key.
    try { await link(candidate, key); } catch (error) { if (error.code !== 'EEXIST') throw error; }
    return key;
  } finally { await rm(staging, { recursive: true, force: true }); }
}

async function build() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    game: { type: 'string' }, sdk: { type: 'string' }, 'version-code': { type: 'string', default: '1' }, release: { type: 'boolean' },
  } });
  if (positionals.length !== 1 || extname(positionals[0]).toLowerCase() !== '.apk' || !values.game) throw Error(usage);
  const output = resolve(positionals[0]);
  if (await exists(output)) throw Error('APK 已存在，请更换输出文件名。');
  const code = Number(values['version-code']);
  if (!/^\d+$/.test(values['version-code']) || !Number.isSafeInteger(code) || code < 1 || code > 2100000000) throw Error('安卓版本序号必须为 1 至 2100000000 之间的整数。');
  const release = !!values.release;
  const keyEnv = { ...process.env };
  let key = keyEnv.WORLD_ANDROID_KEYSTORE, alias = keyEnv.WORLD_ANDROID_KEY_ALIAS;
  if (release && (!key || !alias || !keyEnv.WORLD_ANDROID_STORE_PASSWORD)) throw Error('发行签名需要密钥库、别名和密码。');
  keyEnv.WORLD_ANDROID_KEY_PASSWORD ||= keyEnv.WORLD_ANDROID_STORE_PASSWORD;
  if (release) {
    key = resolve(key);
    if (!(await exists(key))) throw Error('找不到发行密钥库。');
  }

  const game = await readStandaloneGame(resolve(values.game));
  const sdk = resolve(values.sdk || process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || join(process.env.LOCALAPPDATA || homedir(), 'Android', 'Sdk'));
  const versions = await readdir(join(sdk, 'build-tools')).catch(() => []);
  const version = versions.filter(v => /^(35|36)\.\d+\.\d+$/.test(v)).sort((a,b) => b.localeCompare(a, 'en', { numeric: true }))[0];
  const platforms = [36, 35].map(v => join(sdk, 'platforms', 'android-' + v, 'android.jar'));
  let android;
  for (const platform of platforms) if (await exists(platform)) { android = platform; break; }
  if (!version || !android) throw Error('请在「Android SDK 位置」选择已安装 Platform 35 或 36 和 Build Tools 35 或 36 的 SDK。');
  const tools = join(sdk, 'build-tools', version);
  const jdkTool = name => process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', name + suffix) : name + suffix;
  const id = androidGameId(game.projectId, release);
  const work = await mkdtemp(join(tmpdir(), 'world-game-apk-'));
  try {
    console.log('正在编译安卓播放器…');
    const assets = join(work, 'assets'), classes = join(work, 'classes'), res = join(work, 'res');
    await mkdir(assets); await mkdir(classes); await mkdir(join(res, 'values'), { recursive: true });
    await writeFile(join(assets, 'index.html'), game.html);
    if (game.icon) {
      await mkdir(join(res, 'drawable-nodpi'));
      await writeFile(join(res, 'drawable-nodpi', 'game_icon.png'), game.icon);
    } else {
      await mkdir(join(res, 'drawable'));
      await writeFile(join(res, 'drawable/game_icon.xml'),
        '<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="48dp" android:height="48dp" android:viewportWidth="48" android:viewportHeight="48">' +
        '<path android:fillColor="#51459B" android:pathData="M0,0h48v48h-48z"/>' +
        '<path android:fillColor="#FFFFFF" android:pathData="M6,12h5l5,19l6,-15h4l6,15l5,-19h5l-7,25h-5l-6,-15l-6,15h-5z"/></vector>');
    }
    const escapedTitle = game.title.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll("'", "\\'");
    await writeFile(join(res, 'values/strings.xml'), '<resources><string name="game_title">"' + xml(escapedTitle) + '"</string></resources>');
    const manifest = join(work, 'AndroidManifest.xml');
    await writeFile(manifest, [
      '<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="' + id + '">',
      '<application android:label="@string/game_title" android:icon="@drawable/game_icon" android:theme="@android:style/Theme.Material.NoActionBar" android:allowBackup="false" android:usesCleartextTraffic="false" android:debuggable="' + !release + '">',
      '<activity android:name="games.worldstudio.player.GameActivity" android:exported="true" android:configChanges="orientation|screenLayout|screenSize|keyboardHidden|smallestScreenSize">',
      '<intent-filter><action android:name="android.intent.action.MAIN"/><category android:name="android.intent.category.LAUNCHER"/></intent-filter></activity></application></manifest>',
    ].join('\n'));
    const java = jdkTool('java');
    const bootPath = android + delimiter + join(tools, 'core-lambda-stubs.jar');
    await run(jdkTool('javac'), ['-encoding', 'UTF-8', '-source', '8', '-target', '8', '-bootclasspath', bootPath, '-d', classes, androidSource], work);
    const packageDir = join(classes, 'games/worldstudio/player');
    const bytecode = (await readdir(packageDir)).filter(name => name.endsWith('.class')).map(name => join(packageDir, name));
    await run(java, ['-cp', join(tools, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--min-api', '26', '--lib', android, '--output', work, ...bytecode], work);
    console.log('正在封装剧情、画面和声音…');
    await run(join(tools, 'aapt2' + suffix), ['compile', '--dir', res, '-o', 'resources.zip'], work);
    await run(join(tools, 'aapt2' + suffix), ['link', '-o', 'game.apk', '-I', android, '--manifest', manifest, '--min-sdk-version', '26',
      '--target-sdk-version', '35', '--version-code', String(code), '--version-name', game.version, '-A', assets, 'resources.zip'], work);
    await run(join(tools, 'aapt' + suffix), ['add', 'game.apk', 'classes.dex'], work);
    await run(join(tools, 'zipalign' + suffix), ['4', 'game.apk', 'aligned.apk'], work);
    if (!release) {
      key = await testKey(jdkTool('keytool'), work);
      alias = 'preview';
      keyEnv.WORLD_ANDROID_STORE_PASSWORD = keyEnv.WORLD_ANDROID_KEY_PASSWORD = 'android';
    }
    console.log(release ? '正在使用作者发行密钥签名…' : '正在使用本机试玩密钥签名…');
    const signer = ['-jar', join(tools, 'lib/apksigner.jar')];
    await run(java, [...signer, 'sign', '--ks', key, '--ks-key-alias', alias, '--ks-pass', 'env:WORLD_ANDROID_STORE_PASSWORD',
      '--key-pass', 'env:WORLD_ANDROID_KEY_PASSWORD', '--v4-signing-enabled', 'false', '--out', 'signed.apk', 'aligned.apk'], work, keyEnv);
    await run(java, [...signer, 'verify', 'signed.apk'], work);
    await mkdir(dirname(output), { recursive: true });
    await copyFile(join(work, 'signed.apk'), output, constants.COPYFILE_EXCL);
    console.log('已验证签名：' + id + ' · ' + (await stat(output)).size + ' B\n' + output);
  } finally { await rm(work, { recursive: true, force: true }); }
}
build().catch(error => { console.error('Error: ' + error.message); process.exitCode = 1; });
