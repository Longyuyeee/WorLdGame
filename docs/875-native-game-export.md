# 将同一部作品导出为 Windows 游戏和 Android 游戏

## 作者操作

1. 在 Web 编辑器打开作品，进入「发布游戏 → 导出方式 → 制作应用包」。选择「使用单文件 HTML」，生成并下载游戏。
2. 在 Windows x64 电脑上解压 WorLd 游戏打包器，双击 `build-native-game.cmd`，选择刚下载的 HTML 和保存位置。
3. 选择 **Windows** 生成便携文件夹。将整个文件夹压缩给玩家，玩家解压后双击 `WorLdPlayer.exe`。此版本使用随包的 Electron 运行时，提供未签名的便携 EXE。
4. 选择 **Android** 生成 APK。打包电脑需要 JDK 17+、Android SDK Platform 35 或 36 和 Build Tools 35 或 36。工具会读取 `JAVA_HOME` 和 `ANDROID_HOME`，也可直接在窗口中选择 SDK。玩家使用 Android 系统 WebView 运行随包的游戏，可离线阅读。

安卓试玩可以直接使用本机试玩签名。正式分发时选择「作者发行签名」，填写自己的密钥库和别名。两个版本的应用标识分开，可同时安装。更新发行版时使用原工程标识和原密钥，提高安卓版本序号；玩家看到的版本名来自作品的发布信息。单机存档按游戏和安装身份隔离。

## 在源码中构建

从项目根目录运行以下命令。分发给作者的工具包含 Windows 播放器运行时；Android SDK、JDK 和发行密钥由打包者提供。

```powershell
npm ci
npm run install:electron-runtime --workspace @world-studio/windows-shell-conformance
npm run build:native-packager
npm run build --workspace @world-studio/editor
```

生成的作者工具在 `apps/editor/public/downloads/world-game-packager-win-x64.zip`，构建 Web 版时会复制进 `dist/downloads`。部署完整的编辑器构建可在「制作应用包」中下载工具。已有工具或源码的作者可直接打开本地打包器。

命令行也可从同一 HTML 生成玩家成品。

```powershell
node tools/build-windows-player.mjs "dist/我的游戏-Windows" "--game=D:/作品/我的游戏.html"
node tools/build-android-player.mjs "dist/我的游戏.apk" "--game=D:/作品/我的游戏.html" --version-code=1
```

命令行发行签名增加 `--release`。通过进程环境提供 `WORLD_ANDROID_KEYSTORE`、`WORLD_ANDROID_KEY_ALIAS`、`WORLD_ANDROID_STORE_PASSWORD` 和可选的 `WORLD_ANDROID_KEY_PASSWORD`。工具在签名验证通过后写出 APK，已有同名输出时会提示换名。Windows 打包器也保留了读取以前导出的完整网页目录的入口。

## 本次验证

样章为《回港前的信号》。在 Windows x64 实际运行了便携包，在 Android 15 模拟器上安装了试玩 APK。两个平台均从标题进入剧情，看到了背景与角色，完成快速保存和重新加载后读档。安卓用同一签名覆盖安装新版后，又读回了此前的快速存档。全程静音。

在 1440 × 900 的浏览器中检查了编辑器内的打包器下载入口。从解压出的作者工具使用临时测试密钥生成发行配置的 APK，核对了签名、版本序号 7、发行包名和关闭调试的配置。安卓真机和商店提审尚待验证。当前安卓交付格式为 APK。
