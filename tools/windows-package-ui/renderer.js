const field = id => document.getElementById(id);
const fields = field('fields'), status = field('status'), open = field('open'), play = field('play'), playStatus = field('play-status');
const target = () => document.querySelector('input[name=platform]:checked').value;
let suggestedName = '我的游戏-Windows';
function refreshName() {
  const title = field('source').value.split(/[\\/]/).pop()?.replace(/\.html?$/i, '') || '我的游戏';
  const next = title + (target() === 'android' ? '-Android' : '-Windows');
  if (!field('name').value || field('name').value === suggestedName) field('name').value = next;
  suggestedName = next;
}
function refreshPlatform() {
  const android = target() === 'android';
  const release = android && field('signing').value === 'release';
  field('android-options').hidden = field('version-field').hidden = !android;
  field('code').disabled = !android;
  field('code').required = android;
  field('pick-folder').hidden = android;
  field('release').hidden = !release;
  for (const id of ['keystore', 'alias', 'storepass', 'keypass']) {
    field(id).disabled = !release;
    field(id).required = release && id !== 'keypass';
  }
  field('name-label').textContent = android ? 'APK 文件名' : '便携包文件夹名';
  field('tip').textContent = android ? (release ? '更新同一作品时请使用原发行密钥，并提高版本序号。' : '试玩版可与发行版同时安装。发送 APK 后，玩家可在安卓设备上安装。') : '将整个便携文件夹压缩后发给玩家，完整解压即可运行。';
  open.hidden = play.hidden = true; playStatus.textContent = '';
  status.textContent = '选择游戏文件和保存位置后即可制作。'; status.dataset.error = 'false';
  refreshName();
}
for (const radio of document.querySelectorAll('input[name=platform]')) radio.onchange = refreshPlatform;
field('signing').onchange = refreshPlatform;
field('source').onchange = refreshName;
field('pick-html').onclick = async () => {
  const file = await window.packager.chooseFile('html');
  if (file) { field('source').value = file; refreshName(); }
};
field('pick-key').onclick = async () => {
  const file = await window.packager.chooseFile('keystore'); if (file) field('keystore').value = file;
};
for (const button of document.querySelectorAll('[data-pick]')) button.onclick = async () => {
  const path = await window.packager.chooseDirectory();
  if (path) { field(button.dataset.pick).value = path; if (button.dataset.pick === 'source') refreshName(); }
};
window.packager.onPreviewEnded(() => { play.disabled = false; playStatus.textContent = '游戏已退出，可以再次试玩。'; });
play.onclick = async () => {
  play.disabled = true;
  try {
    const error = await window.packager.playOutput();
    playStatus.textContent = error || '游戏已启动，请切换到游戏窗口。';
    if (error) play.disabled = false;
  } catch { play.disabled = false; playStatus.textContent = '启动连接中断，请重新打开工具。'; }
};
window.packager.onProgress(message => { status.textContent = message; });
field('form').onsubmit = async event => {
  event.preventDefault();
  fields.disabled = true; open.hidden = play.hidden = true; playStatus.textContent = '';
  status.dataset.error = 'false'; status.textContent = '正在检查游戏文件…';
  try {
    const options = { platform: target() };
    for (const id of ['source', 'parent', 'name', 'code', 'sdk', 'signing', 'keystore', 'alias']) options[id] = field(id).value.trim();
    if (options.platform === 'android' && options.signing === 'release') {
      options.storepass = field('storepass').value; options.keypass = field('keypass').value;
    }
    const result = await window.packager.build(options);
    status.dataset.error = String(!!result.error);
    status.textContent = result.error ? '未完成：' + result.error : '游戏包已完成：' + result.output + (result.android ? '\n可将此 APK 发送到安卓设备安装。' : '\n可立即试玩，分发时请提供整个文件夹。');
    open.hidden = !result.output; play.hidden = !result.output || result.android;
    if (result.output) field('storepass').value = field('keypass').value = '';
  } catch { status.dataset.error = 'true'; status.textContent = '打包连接中断，请重新打开工具后重试。'; }
  finally { fields.disabled = false; }
};
open.onclick = async () => { const error = await window.packager.openOutput(); if (error) status.textContent = '无法打开输出目录：' + error; };
