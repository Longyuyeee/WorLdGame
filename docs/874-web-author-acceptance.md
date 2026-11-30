# Web 作者交付验收｜《回港前的信号》

2026-11-30。按约定模拟一位接手样章的作者，从验收包导入原始工程，在同一个工程完成全部修改，再关闭重开、导出工程 ZIP 和独立 HTML。试做在实际 Chrome 里进行，全程静音。此记录为开发侧模拟验收。

## 交付材料

- 验收包在 `dist/web-author-acceptance/WorLd-Studio-Web-作者验收包.zip`。内含 Windows x64 本地 Web 编辑器启动器、可导入样章和任务清单。解压后双击「打开编辑器.cmd」，在 Chrome 或 Edge 使用。编辑器在 `http://127.0.0.1:4873/` 提供，重开时沿用该浏览器和地址。
- 作者按结果清单操作。观察者可用记录表登记提示、误操作和复验结果。[作者任务清单](acceptance/web-author/作者任务清单.txt) · [观察记录](acceptance/web-author/观察记录.txt)
- 样章初始版本固定。[原始工程 ZIP](../evidence/web-author-acceptance/signal-story-starter.zip)
- 模拟完成的工程和游戏保存在 `dist/web-author-acceptance/模拟验收参考结果`，可用于复核交付结果。

## 通过的任务

| 任务 | 实测结果 |
| --- | --- |
| 分支条件 | 原始未核对、零次。门槛改为累计至少两次。试玩核对一次仍锁定，两次才解锁。 |
| 跨句演出 | 「最后一封信」标记改为 2700 ms。跨句使用同一段录音，钟声随新标记触发。 |
| 自定义页面 | 确认按钮改为「核对一次并返回」。桌面宽度 48%，手机宽度 72%。按钮返回原分支并更新核对次数。 |
| 人物动作 | 小夏点头单次时长改为 1500 ms，下一句恢复持信立绘。 |
| 作者交付 | 关闭工程和浏览器标签再重开，四项修改保留。实际下载工程 ZIP 和单文件 HTML。 |
| 玩家试玩 | 从本地打开导出的 HTML。核对两次、快速保存、刷新并从标题读档，抵达「归航」。手机会话跳过核对，抵达「雾中留信」。 |

[分支编辑](../evidence/web-author-acceptance/branch.png) · [手机页面编辑](../evidence/web-author-acceptance/page.png) · [人物动作](../evidence/web-author-acceptance/actor.png) · [游戏手机页面](../evidence/web-author-acceptance/game-phone.png) · [归航](../evidence/web-author-acceptance/game-light.png) · [雾中留信](../evidence/web-author-acceptance/game-dark.png)

## 发现并修复的卡点

原先用数字输入把标记从 3100 ms 改到 2700 ms 时，标记已移动，静音试看却仍从旧播放头起播。现在选中标记后，播放头跟随有效的新时间。拖动波形或用方向键定位后可单独调整播放头，重新点标记可恢复跟随。清空或输入无效时间时保留播放头，继续输入有效值后恢复同步。[改前](../evidence/web-author-acceptance/voice-before.png) · [矮横屏设计图](design/2026-11-30-web-voice-marker-follow/short.png) · [改后实测](../evidence/web-author-acceptance/voice-short.png)

生产构建与两项定向测试通过。浏览器复验使用验收包内的生产编辑器，检查桌面、矮横屏和手机。重建验收包时先运行 `npm run build --workspace @world-studio/editor`，再运行 `node tools/build-web-author-acceptance.mjs <新 ZIP 路径>`。
