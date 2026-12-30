# WorLd Studio（工作名）产品与开发设计文档

**Web 自定义开发主线** · [五个里程碑、逐项验收条件与进度记录](docs/878-customization-milestones.md) · [横屏逐屏核对](evidence/web-final-check/逐屏核对.html) · [模拟验收记录](evidence/web-final-check/玩家模拟记录.md)

[末班交接](evidence/web-first-trial/末班交接.zip) · [潮汐线索](evidence/web-reading-return/潮汐线索.zip) · [海岬夜班](evidence/web-first-trial/海岬夜班.zip) · [给明天的回信](evidence/web-reading-return/给明天的回信.zip) 可在 Web 编辑器首页导入。文档中的 `dist/` 链接指向本地构建产物，可通过「发布」重新生成单文件游戏。

在「游戏外观 → 其他页面 → 布置可变列表」中设置证物册、联系人、任务、背包和货架。已设置过的工程点「编辑可变列表」。切换空列表、单条、多页、长名称查看效果，再点「使用布局 → 应用玩家外观」并保存。

[末班交接试玩](dist/variable-lists/末班交接-证物册.html) · [证物册工程](evidence/web-variable-lists/末班交接-证物册.zip) · [海岬夜班试玩](dist/variable-lists/海岬夜班-可变列表.html) · [日程与经营工程](evidence/web-variable-lists/海岬夜班-可变列表.zip)

在 Web 首页点「打开示例」，选择《末班交接》下的「试玩」即可进入游戏标题。想改这部作品，点同一张卡片的「编辑副本」。第一章以时间和地点开场，读完旁白，林夏和沈岚会同屏核对两个时间。文字还在显示时，第一次点击补全当前句，再点才换句。作者可以在写作页点一条旁白，再点「旁白画面」，为它设置背景、字幕位置和颜色。

阅读时点「菜单」打开值班手记。改菜单可到「游戏外观 → 其他页面 → 编辑系统菜单」。点预览中的入口改名、排序，也可以调整配色、列数、停靠位置和当前段落显示。新工程选「布置系统菜单」。完成后点「使用菜单 → 应用玩家外观」并保存。

[值班手记试玩](dist/system-pages/末班交接-系统菜单.html) · [三列工程](evidence/web-system-pages/末班交接-系统菜单.zip) · [潮汐手册试玩](dist/system-pages/潮汐线索-双列.html) · [双列工程](evidence/web-system-pages/潮汐线索-双列.zip)

在「游戏外观 → 阅读与选项 → 编辑阅读构图」分别拖动姓名牌、正文、立绘组、继续标记和快捷栏。新工程点「布置阅读画面」。试读后点「使用构图」，再「应用玩家外观」并保存。

[双人开场试玩](dist/reading-layout/末班交接-阅读构图.html) · [双人工程](evidence/web-reading-layout/末班交接-阅读构图.zip) · [海蓝版试玩](dist/reading-layout/潮汐线索-海蓝.html) · [海蓝工程](evidence/web-reading-layout/潮汐线索-海蓝.zip)

《末班交接》默认采用现场直点。开始新游戏后，在值班室点击左侧红皮簿上的「值班登记簿」。读到末页按「收录登记簿」，再去站台查进站记录。按 Esc 可以在收录前退出，已经收录的线索可从「调查清单」复查。第二版从「调查物件」选择同一批物件。收齐两份记录后点「问沈岚」，继续核对证词。

[直点试玩](dist/field-layout/末班交接-直点.html) · [直点工程](evidence/web-field-layout/末班交接-直点.zip) · [选物试玩](dist/field-layout/末班交接-选物.html) · [选物工程](evidence/web-field-layout/末班交接-选物.zip) · [两版对照与编辑步骤](evidence/web-field-layout/逐屏核对.html) · [原指令栏工程](evidence/web-field-ribbon/末班交接.zip)

要改入口，在「写作 → 值班室」打开分支步骤，点「调查画面 → 编辑自由布局」。可直接拖动物件和指令按钮，调整图层顺序、外观、绑定和显示条件。先点「使用此布局」，再点「应用调查画面」并保存工程。

同一个案件另有「物件调查」版。在红皮登记簿旁选择「观察」可以读封面，选择「收录」才会拿到证物。导入这个版本的工程，可以给同一个物件重排动作、改图标和按钮文字，并让每个动作通向不同的剧情。[物件调查试玩](dist/object-investigation/末班交接.html) · [物件调查工程](evidence/web-object-investigation/末班交接.zip) · [与参考游戏的逐屏核对](docs/877-contextual-commands-and-shared-items.md#一百一十二从现场物件到证物册)

看两种作品怎样拍同一场对话，可直接选第二章「证词核对」。读完两句证词，翻到「我在末班车到站后才签了交接单」，点「追问」。标准版在林夏和沈岚之间切镜，物件调查版让两人同屏。作者可在「故事 → 写作 → 添加成段文字 → 多人对白」设置立绘、站位及景别。[两版横屏实机](evidence/web-dialogue-shots/盘问镜头对照.jpg)

要体验出示后的推理，在第二句打开「出示」。可以用左右键翻证物，按 Esc 回到原句，或点「确认出示」交给证人。沈岚会问两份记录能证明什么，玩家可以重新查阅原件，再作判断。作者可在「共享道具 → 作品默认选物窗口 → 道具呈现」切换卷宗和随身物品栏，也可以为一次道具命令单独设置。[出示与判断的逐屏核对](docs/877-contextual-commands-and-shared-items.md#一百一十四出示之后由玩家判断)

在第二句出示「值班登记簿」，标准版会先停在沈岚身上显示「异议！」，再转到林夏说出矛盾。点击画面可以跳过打断或转镜。要修改这段演出，打开「道具命令」，选标有「第二句证词」的「出示」，进入「值班登记簿的使用结果 → 设置反馈演出 → 回应镜头」。[横屏实机对照](evidence/web-reply-cut/出示与转镜.jpg)

> 当前接续（2026-10-18）：[#419 当前候选交接与跨浏览器完整游玩](docs/419-web-candidate-handoff.md)。纠正展示资料仍指向1.10.0的问题，统一1.12.0候选的工程／校订／玩家文件及旧档入口；本批不改剧情或重复导出。Chromium和Firefox各完成两格式×两路线，原生配音、离线网站重载、HTML真实离开返回及原槽位保持见 #419。当前仍为 **1.12.0候选／S0.41**，28条校订和28项发行条件未人工批准，完整旧新版本离线升级、自然听读、真机／Safari与获准HTTPS仍待验，原生产品化搁置。以下为历史。

> 当前接续（2026-10-18）：[#418 新城市房间与路线画面接续](docs/418-web-story-new-city-rooms.md)。回完整作品逐场核对，新增同布局的新城市日夜背景，纠正远行后仍显示旧家及留下后日谈未换地点的五处画面；正文、选择、原26媒体和九句配音保持。当前 **1.12.0候选／S0.41** 的[工程／游戏／校订记录](evidence/web-story-new-city-rooms)、实际编辑器制作、三引擎路线、双格式矩阵及最终审计见 #418。28条记录和28项发行条件仍待人工确认，#394源及#416原1.11.0游戏保留；新演出不批准旧档兼容。继续实际正文与演出／素材衔接，人工听读、真机及获准公网未关闭，原生产品化搁置。以下为历史。

> 当前接续（2026-10-18）：[#417 发布前复核清单与换机交接](docs/417-web-release-review-and-handoff.md)。把文字／演出问题、当前内容和结局到达记录接入发布准备清单与制作交付包；区分待复核、旧稿、未附带与不完整记录，保留直接校订／从头试玩及返回导出格式的路径。实际作者三引擎、内部／公开文件隔离和最终回归见 #417。仍为 1.11.0 候选／S0.41，#394 可编辑源／25 条未人工批准记录／26 媒体和 [#416 HTML／网站](evidence/web-reading-motion)保持，不重复发布同字节游戏。下一批按逐场清单核对正文、演出和声音；人工／真机／发行依据／获准 HTTPS 仍待验，原生产品化继续搁置。以下为历史。

> 当前接续（2026-10-18）：[#416 文字动效下的全文显示与回想接续](docs/416-web-reading-motion-continuity.md)。修复墨迹皮肤遮挡已显示全文、半显正文退出回想后从零开始，以及减动效下仍发生按钮位移；同段返回保留进度，Auto 继续等待未读内容。新 [HTML](evidence/web-reading-motion/before-rain-stops.html)／[网站 ZIP](evidence/web-reading-motion/before-rain-stops-website.zip)的实际作者／预设／三引擎／本地文件、完整双路线及最终审计见 #416。1,539 项功能和 128 项工具测试通过；仍为 1.11.0 候选／S0.41，#394 源／25 条未人工批准记录／26 媒体及 #415 原游戏保持。下一批回逐场阅读／演出节奏和发布准备；进程间动画、自然听读、真机／许可／公网继续待验。以下为历史。

> 当前接续（2026-10-18）：[#415 收藏列表辨认与原进度返回](docs/415-web-collection-reading-and-return.md)。修复配置封面后的手机列表重叠、收录音乐漏封面，并明确返回标题／结局／正文。新 [HTML](evidence/web-collection-reading/before-rain-stops.html)／[网站 ZIP](evidence/web-collection-reading/before-rain-stops-website.zip)的三引擎五视口、原档与回想／刷新续读、完整双路线及审计见 #415；1,531 项功能和 121 项工具测试通过，失败探针与端口诊断保留。仍为 1.11.0 候选／S0.41，#394 源／25 条未人工批准记录／26 媒体及 #414 原游戏保留；下一批复核可配置动效下的中断返回，再继续逐场节奏与发布准备，人工／真机／许可／公网边界不扩大。以下为历史。

> 当前接续（2026-10-18）：[#414 回想快退的画面恢复与已读正文保持](docs/414-web-replay-image-and-reveal-recovery.md)。实际复现旋转快退时旧图片尚未释放，新画面误入预算故障；展示只对退役解码做一次限时等待，真实超限仍拒绝并可明确重试。已读正文返回后不再重新渐显。新 [HTML](evidence/web-replay-recovery/before-rain-stops.html)／[网站 ZIP](evidence/web-replay-recovery/before-rain-stops-website.zip)的三引擎快退、默认显示、受控恢复、完整路线及最终审计见 #414。1.11.0 候选／S0.41、#394 源／25 条未人工批准记录／26 媒体保持，#413 原游戏保留；实际永久解码停滞、部分渐显精确时刻、真机／自然听读／许可／公网仍未验收。以下为历史。

> 当前接续（2026-10-18）：[#413 双路线存档接续与回想返回阅读](docs/413-web-route-replay-reading-return.md)。修复回想后正文回段首，以及结局键盘返回未恢复 Auto／焦点；真实分歧存档接续两路线，正常回想三引擎／本地 HTML、四视口及两格式×两路线范围见 #413。新 [HTML](evidence/web-route-replay-continuity/before-rain-stops.html)／[网站 ZIP](evidence/web-route-replay-continuity/before-rain-stops-website.zip)仍为 1.11.0 候选／S0.41，#394 源／25 条未人工批准记录／26 媒体保持，#412 原游戏保留。快速未呈现即退出的图片故障、默认渐显复核及人工／真机／许可／公网继续开放，不将正常流程通过扩大为边界验收。以下为历史。

> 当前接续（2026-10-18）：[#412 备份导入前的内容核对与旧档保留](docs/412-web-backup-inspection-and-retention.md)。换浏览器续读前显示完整校验后的正文摘要、可选截图及目标旧档摘要，覆盖前可直接选中并备份旧槽位，之后仍需明确覆盖和读取；不改存档／备份协议。新 [HTML](evidence/web-backup-inspection/before-rain-stops.html)／[网站 ZIP](evidence/web-backup-inspection/before-rain-stops-website.zip)的作者、三引擎／本地文件、四格路线及最终审计见 #412。仍为 1.11.0 候选／S0.41，#394 源／25 条未人工批准记录／26 媒体保持，#411 原游戏保留；整机迁移、自然听读、真机／许可／公网等范围不扩大。以下为历史。

> 当前接续（2026-10-18）：[#411 历史回看的键盘操作和剧情保护](docs/411-web-history-input-boundary.md)。修复历史打开时 Tab 移到背景后退按钮、未经明确选择便改变正文的问题；保留查找、重听、明确行回退和关闭返回，未改剧情或音频框架。新 [HTML](evidence/web-history-input-boundary/before-rain-stops.html)／[网站 ZIP](evidence/web-history-input-boundary/before-rain-stops-website.zip)的作者、三引擎键盘／重听、四格完整路线与最终回归见 #411。仍为 1.11.0 候选／S0.41，#394 源／25 条未人工批准记录／26 媒体保持，#410 原游戏保留；自然听读、真机／Safari、许可及获准 HTTPS 等门槛不变。以下为历史。

> 当前接续（2026-10-18）：[#410 中断与回看后的声音故障恢复](docs/410-web-audio-failure-continuity.md)。修复正文声音失败后，历史重听／宿主暂停／快进覆盖错误状态、丢失重试入口的问题；同 ID 明确换地址也更新原生所有者，不阻断新来源。新 [HTML](evidence/web-audio-failure-continuity/before-rain-stops.html)／[网站 ZIP](evidence/web-audio-failure-continuity/before-rain-stops-website.zip)的作者、完整路线、三引擎故障／健康／等待回归与审计见 #410，初稿与失败探针保留。仍为 1.11.0 候选／S0.41，#394 源／25 条未人工批准记录／26 媒体保持；冻结探针未通过，不计真机后台，人工／许可／公网等边界不变，#409 原游戏保留。以下为历史。

> 当前接续（2026-10-18）：[#409 历史重听的声音等待与恢复](docs/409-web-history-voice-readiness.md)。修复原生 play 先于数据时的“假播放”和无进展后无法重试，保持正文、原槽位和个人设置；新 [HTML](evidence/web-history-voice-readiness/before-rain-stops.html)／[网站 ZIP](evidence/web-history-voice-readiness/before-rain-stops-website.zip)及测试审计见 #409。实际三引擎等待与健康重听分别核对，播放中断流目前仅受控覆盖，失败探针保留。仍为 1.11.0 候选／S0.41，#394 源、25 条未人工批准记录与 26 媒体保持；人工／真机／许可／公网等门槛不变，#408 原游戏保留。以下为历史。

> 当前接续（2026-10-18）：[#408 长篇备份的后台处理与安全接续](docs/408-web-backup-envelope-and-continuation.md)。备份解析、摘要与打包进入可取消后台，保留原格式、完整校验和原子导入；真实旧文件、四份浏览器流程及最后一轮 1,448 项功能／80 项工具测试通过，早期超时报告保留。新 [HTML](evidence/web-backup-envelope/before-rain-stops.html)／[网站 ZIP](evidence/web-backup-envelope/before-rain-stops-website.zip)的实际制作、路线及成本边界见 #408。仍为 1.11.0 候选／S0.41，#394 源、25 条未人工批准记录和 26 媒体保持；真机／自然听读／许可／公网、剩余长篇成本及既有超时调查开放，#407 原游戏保留。以下为历史。

> 当前接续（2026-10-18）：[#407 跨窗口已读合并与段内续读](docs/407-web-reading-meta-continuity.md)。精确解释 #406 的特定状态摘要变化来自正常已读 Meta 合并；修复恢复提示消失和旧存档来源的位置落后，保留段首重读、最新行恢复及只显示不改档的边界。新 [HTML](evidence/web-reading-meta-continuity/before-rain-stops.html)／[网站 ZIP](evidence/web-reading-meta-continuity/before-rain-stops-website.zip)的作者、两完整路线、三引擎真实跨窗口事件及最终回归见 #407。1.11.0 候选／S0.41、#394 源／25 条未人工批准记录及 26 媒体保持，#406 原游戏保留；真机／自然听读／许可／公网及长篇成本等继续开放。以下为历史。

> 当前接续（2026-10-18）：[#406 多窗口手动保存与进度保护](docs/406-web-manual-save-safety.md)。手动保存接入既有原子比较能力，拒绝旧确认和空槽竞争覆盖，冲突后明确核对、另存或重新确认；区分未提交与写入结果不确定，保留隔离外观预览试存档。新 [HTML](evidence/web-manual-save-safety/before-rain-stops.html)／[网站 ZIP](evidence/web-manual-save-safety/before-rain-stops-website.zip)的实际作者、路线、三引擎双窗口竞争及最终回归范围见 #406。1.11.0 候选／S0.41、#394 源／25 条未人工批准记录及 26 媒体保持，#405 旧游戏保留；人工／真机／许可／公网、底层等待和长篇成本继续开放。以下为历史。

> 当前接续（2026-10-18）：[#405 存档列表读取恢复与已写入结果核对](docs/405-web-save-list-recovery-and-verified-slots.md)。未读取／失败的列表不再显示成空槽，支持明确重试与旧结果隔离；保存／导入已写入但列表未刷新分别提示，短横屏保留重要结果，重试成功更新对应旧提示。新 [HTML](evidence/web-save-list-recovery/before-rain-stops.html)／[网站 ZIP](evidence/web-save-list-recovery/before-rain-stops-website.zip)的实际作者、路线、三引擎及最终测试范围见 #405。1.11.0 候选／S0.41、#394 源／25 条未人工批准记录和 26 媒体保持，#404 旧游戏保留；人工／真机／许可／公网及长篇成本等门槛不关闭。以下为历史。

> 当前接续（2026-10-18）：[#404 换设备备份准备与取消接续](docs/404-web-backup-preparation-and-continuation.md)。导出准备／导入前检查可取消、重试并隔离迟到结果，完整检查复用正式 Worker；实际导入写入仍受保护，明确区分未知结果和已写入未刷新。新 [HTML](evidence/web-backup-continuation/before-rain-stops.html)／[网站 ZIP](evidence/web-backup-continuation/before-rain-stops-website.zip)的作者流程、两完整路线、三引擎实际文件接续与测试范围见 #404。1.11.0 候选／S0.41、#394 源／25 条未人工批准记录与 26 媒体保持，#403 旧游戏保留；长篇同步计算、底层写入等待、人工／真机／声音／许可／公网等门槛不关闭。以下为历史。

> 当前接续（2026-10-18）：[#403 声音长时间未就绪时的阅读接续](docs/403-web-audio-readiness-and-continuation.md)。真实配音请求挂起时提供不遮正文的等待反馈，配音等待停止 Auto；支持局部重试、迟到恢复与明确无声继续，健康 BGM、存档与个人音量保持。新 [HTML](evidence/web-audio-readiness/before-rain-stops.html)／[网站 ZIP](evidence/web-audio-readiness/before-rain-stops-website.zip)的制作、路线和原生网络／历史复验范围见 #403。1.11.0 候选／S0.41、#394 源／25 条未人工批准记录与 26 媒体不变；没有关闭 WebKit 内嵌声音、人工／真机／许可／公网等门槛。以下为历史。

> 当前接续（2026-10-18）：[#402 历史语音重听与当前阅读接续](docs/402-web-history-voice-audition.md)。补齐原始要求中的已读主线语音重听，不必回退故事；独立暂停／继续／重试、当前声音归属、静音和关闭接续保持。新 [HTML](evidence/web-history-voice/before-rain-stops.html)／[网站 ZIP](evidence/web-history-voice/before-rain-stops-website.zip)的实际制作、两路线和三引擎四份专项范围见 #402。1.11.0 候选／S0.41、#394 源／25 条人工记录和 26 媒体不变；前方／归档重听、人工／真机／内嵌 WebKit 声音／许可／公网等不宣称完成。以下为历史。

> 当前接续（2026-10-18）：[#401 完整路线矩阵与真实导航续读](docs/401-web-work-continuity-matrix.md)。补齐 Chromium 的 HTML／离线网站 × 两条完整路线，三桌面引擎 × 两格式真实离开／后退后的明确恢复与阅读位置检查；68 项功能复验、64 项工具测试通过。该批是验证工具与证据补齐，未改剧情或播放器、未重导出游戏；1.11.0 候选／S0.41、#394 源及 #400 双游戏保持。未观察到 BFCache 原页保留，人工／真机／声音／许可／公网等剩余范围见 #401。以下为历史。

> 当前接续（2026-10-18）：[#400 保存异常后的连续阅读与进度保护](docs/400-web-progress-recovery.md)。恢复／自动保存／检查点问题不再以浮层拦截阅读，详情沿现有菜单，支持明确手动保存、保留旧恢复点、迟到结果提醒和最新段落重试／刷新恢复；媒体问题合并入口但不互相清除。当前 [HTML](evidence/web-progress-recovery/before-rain-stops.html)／[网站 ZIP](evidence/web-progress-recovery/before-rain-stops-website.zip)，真实计时与 IndexedDB 故障任务、三引擎十五份定向报告和完整作者／路线范围见 #400。1.11.0／S0.41、#394 源／25 条人工记录与 26 媒体保持，#399 原包保留。底层存储／受控时钟等待、WebKit 音频及人工／真机／许可／公网、长期／长篇成本仍开放，原生搁置。以下为历史。

> 当前接续（2026-10-18）：[#399 媒体失败时保持阅读与明确恢复](docs/399-web-reading-media-recovery.md)。普通正文的声音／Canvas 画面失败不再自动浮层遮字，详情收进阅读菜单，明确重试／无声后保留原段落与本段位置；窄屏故障＋无声＋Auto 的操作可达。当前 [HTML](evidence/web-reading-media-recovery/before-rain-stops.html)／[网站 ZIP](evidence/web-reading-media-recovery/before-rain-stops-website.zip)的作者保存重开、完整路线、三引擎与回归范围见 #399。1.11.0／S0.41、#394 源／25 条人工记录及 26 媒体保持，#398 原游戏保留；WebKit 播放、Firefox 受控时钟下的恢复保存超时、人工／真机／许可／公网与长期／长篇成本仍开放，原生搁置。以下为历史。

> 当前接续（2026-10-18）：[#398 分支选择的键盘操作与可读性](docs/398-web-choice-keyboard-and-readability.md)。修复 Enter／空格连读误选路线、焦点选项的方向键／数字键失效和输入来源，补纸色提问对比及不遮挡选项的错误恢复。新 [HTML](evidence/web-choice-keyboard/before-rain-stops.html)／[网站 ZIP](evidence/web-choice-keyboard/before-rain-stops-website.zip)通过实际制作、两条完整路线、同内容旧备份和三引擎定向复验；1,270 项回归范围见 #398。1.11.0／S0.41、#394 源／25 条人工记录和全部 26 媒体保持，#395 旧游戏保留。人工／真机／许可／公网、WebKit 解码和长期／长篇成本仍待验，原生搁置。以下为历史。

> 当前接续（2026-10-18）：[#397 素材试听的等待、停止与重试](docs/397-web-audio-preview-recovery.md)。来源核对／素材库支持显式开始与停止、准备取消与限时、无进展恢复及迟到请求隔离，草稿与发行规则保持。1,249 项回归、45 项 Node 及实际浏览器／保存交付范围见 #397；Chromium／Firefox 有播放时间推进，WebKit Blob 试听仍未过。1.11.0／S0.41、#394 源／25 条人工记录、#395 双游戏和全部 26 媒体保持，不重发无变化的游戏。下一批回完整阅读／演出和真实素材依据；人工／真机／许可／公网、长期与长篇成本待验，原生搁置。以下为历史。

> 当前接续（2026-10-18）：[#396 素材来源核对中的预览与正文上下文](docs/396-web-source-preview-and-context.md)。来源窗口支持按需完整看图、原生试听及已提交演出／相邻原文对照，切换与收起释放预览、失败可重试，保留填写和确认边界。26 项文件／九句配音关联已核对，全部发行条件仍 pending；真实三引擎作者流程和两种制作包恢复范围见 #396，WebKit Blob 试听未通过。1.11.0／S0.41、#394 源／25 条人工记录与 #395 双游戏保持，不重发无变化的剧情；人工／真机／发行／公网、长期与长篇成本仍待验，原生搁置。以下为历史。

> 当前接续（2026-10-18）：[#395 连续阅读的点按归属与误跳保护](docs/395-web-reading-press-ownership.md)。实际复现并修复 Auto 换段期间松手跳过新段，保护菜单／后台返回和拖动取消，正常点按／键盘保持。新的 [HTML](evidence/web-reading-press/before-rain-stops.html)／[网站 ZIP](evidence/web-reading-press/before-rain-stops-website.zip)经实际编辑器保存重开、完整两路线、同内容原备份和三引擎点按复验；1,058 项相关回归通过。源工程及 25 条待人工记录沿 #394，1.11.0／S0.41、26 媒体不变，旧产物保留。人工／真机／发行／公网、WebKit 内嵌音频和长期／长篇成本仍待验，原生搁置。以下为历史。

> 当前接续（2026-10-18）：[#394 远行见面计划与送别雨声](docs/394-web-story-plans-and-farewell.md)。从完整路线纠正远行备用计划借用另一分支、送别后雨声未减弱，实际编辑器制作 1.11.0 内容候选。当前[工程](evidence/web-story-plans-and-farewell/before-rain-stops-project.zip)、[HTML](evidence/web-story-plans-and-farewell/before-rain-stops.html)、[网站 ZIP](evidence/web-story-plans-and-farewell/before-rain-stops-website.zip)和[25 条待人工记录](evidence/web-story-plans-and-farewell/before-rain-stops.worldreview)集中在 web-story-plans-and-farewell；旧 1.10.0 保留，不登记旧档兼容。9,772 字符／87 演出／26 媒体，技术 S0.41；测试与实际范围见 #394。冷开设置有限复核未复现，不登记修复；人工／真机／许可／公网、内嵌音频、长期与长篇成本仍开放，原生搁置。以下为历史。

> 当前接续（2026-10-18）：[#393 完整作品的连续阅读运行候选](docs/393-web-reading-delivery-candidate.md)。#391 的读档取消／重试、#392 的只读历史与人物／选择上下文已进入新的 [HTML 游戏](evidence/web-reading-delivery/before-rain-stops.html)和[网站 ZIP](evidence/web-reading-delivery/before-rain-stops-website.zip)。实际完整两路线、原 1.10.0 备份、三引擎历史／取消读取／段内续读及限定载体的原生语音复验范围见 #393；旧候选保留。1.10.0／S0.41、#384 源／23 条待人工记录和 26 媒体不变。下一批回完整剧情与演出具体问题，人工／真机／许可／公网、WebKit 内嵌音频及长篇成本仍待验，原生搁置。以下为历史。

> 当前接续（2026-10-18）：[#392 完整作品的历史回看与分支上下文](docs/392-web-history-reading-context.md)。实际复现历史正文点击误回退、对白缺人物及已选答案查找缺失，改为只读正文与独立“回到这一句”，补人物／已选项上下文、当前／未来／归档隔离和短横屏可读性；纸色及高对比卡片保持。1,045 项相关回归及实际作品／浏览器范围见 #392。1.10.0／S0.41、#384 源、23 条待人工记录和 26 媒体不变，可下载运行候选仍是 #390，本批临时双导出验证后清理。下一批先统一当前运行候选，纳入 #391–#392 后再更新下载入口；人工／真机／许可／公网、长篇计算与原生搁置保持。以下为历史。

> 当前接续（2026-10-18）：[#391 长篇读档等待、取消与重试](docs/391-web-load-wait-and-cancellation.md)。槽位、最近存档和独立恢复区分本机读取与完整校验，等待可取消、失败可重试；后台／换工程／换存储／卸载及迟到结果不替换当前阅读，取消不影响先行保存。长篇总等待、Worker 完整校验与接收端重建分开实测，不宣布整体提速。实际回归与浏览器范围见 #391；1.10.0／S0.41、#384 源／23 条待人工记录、26 媒体不变，可下载运行候选仍沿 #390，本批临时双导出核对后清理。下一批回完整作品上下文与连读复核；完整校验成本、人工／真机／许可／公网与原生搁置保持。以下为历史。

> 当前接续（2026-10-18）：[#390 语音中断恢复与连续阅读](docs/390-web-voice-reading-continuity.md)。同句读档重新播放当前语音，暂停／返回保留原位置，迟到播放受 Host 保护；菜单支持重听及主动无声阅读，窄屏恢复提示避开正文和面板。本批重新导出当前 HTML／网站，1.10.0 内容、S0.41、#384 源／23 条人工记录及全部 26 媒体保持。精确载体／测试与 Windows WebKit 内嵌音频未通过项见 #390；下一批分开核对长篇读档／重建成本，人工／真机／许可／公网及原生搁置保持。以下为历史。

> 当前接续（2026-10-18）：[#389 完整作品的段内续读与中断恢复](docs/389-web-reading-resume.md)。实际作品刷新／明确读档后可接到本机保留的原文字，旋转、已读知识合并及段首重读保持；辅助缓存损坏不影响正式进度，横屏提示避开正文。范围与证据见 #389。1.10.0／S0.41、源与 23 条人工记录沿 #384、可下载双游戏沿 #386 不变；下一批继续语音与多次中断连读，长篇成本、人工／真机／许可／公网及原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#388 长篇自动阅读与快进的可取消调度](docs/388-web-long-playback-advance.md)。按 #387 补 Auto／Skip 的完整后台计算、调度器连续性、主动停止与迟到结果保护，统一计算提示和旧存读档通知优先级；实际测试、比较及未关闭项见 #388，不宣称全部等待提速。完整作品仍 1.10.0／技术 S0.41，源／23 条待人工记录沿 #384、可下载双游戏沿 #386。下一批回完整作品连续阅读与中断续读，继续跟踪长篇剩余成本；人工／真机／许可／公网与原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#387 长篇推进与恢复的完整输入传输](docs/387-web-session-input-transport.md)。按 #386／#373 接续长历史复制成本，普通异步推进、保存和后台恢复携带独立完整编码包，接收后仍逐次完整校验；不截短历史、不扩大 Auto／Skip 推进范围。实际比较、回归和用户流程范围见 #387。完整作品源／23 条待人工记录仍沿 #384，当前 HTML／网站仍沿 #386，本批临时双导出核对后清理，不重发相同 1.10.0。下一批核对剩余计算与 Auto／Skip 调度边界，S0.41、人工／真机／发行／公网及原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#386 长段落自动阅读与手机存档反馈](docs/386-web-auto-reading-pages.md)。本段翻屏保留 Auto，实际手动推进仍可接管；修复保存提示遮挡和 320px 工具栏换行，补截图存储不兼容时的完整进度保护。测试、实际浏览器证据和边界见 #386。当前 HTML／网站在 evidence/web-auto-reading-pages，1.10.0 源、23 条待人工记录及 26 媒体仍沿 #384 不变。下一批按 #353／#373 核对长篇其他推进路径与成本，不扩装饰或原生；S0.41、人工／真机／发行／公网条件保持。以下为历史。

> 当前接续（2026-10-17）：[#385 自动阅读与语音恢复接续](docs/385-web-auto-voice-continuity.md)。修复 play 请求直接拒绝时 Auto 卡住、重试／恢复声音后沿旧时钟提前翻句；当前音轨失败通知、旧结果清理及新语音等待接通，不改 Core／存档协议。179 项相关回归、18 项工具测试、类型／双构建／架构及七组 Chromium 实际任务通过，范围见 #385。当前 HTML／网站在 evidence/web-auto-voice-continuity，1.10.0 源与 23 条人工记录沿 #384，剧情和全部 26 媒体保持；原 1.10.0 备份已实际恢复。下一批继续长段落／旋转和跨浏览器连读，不扩装饰；S0.41、人工／真机／发行／公网及原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#384 人物出场、昼夜与分支表达校订](docs/384-web-story-arrival-and-night.md)。回到完整作品实际内容，修正人物提前出现、夜间背景、修复作业照片含义和选项表达；真实编辑器制作 1.10.0，全部 26 媒体、原 ID／分支／九句配音保持。81 项相关回归、25 项工具测试及作者两路线／独立双格式／旧版保留实际任务通过，范围见 #384。当前工程、双游戏与 23 条待人工复核记录集中在 evidence/web-story-arrival-and-night；不兼容 1.9.0 或更早剧情存档，原版保留。技术 S0.41、人工／真机／发行／公网及原生搁置保持；下一批按真实连读、Auto／历史／中断续读复核，不扩版本管理。以下为历史。

> 当前接续（2026-10-17）：[#383 缓存空间与选择清理](docs/383-web-cache-space-and-selected-cleanup.md)。可查看本游戏各构建的缓存内容大小，只清理已备份且不在使用的版本；保护当前／默认／其他窗口和更新中的游戏，确认时重核，存档不删除。103 项相关回归、18 项工具测试及三版本真实清理／两条完整路线范围见 #383。源工程、26 媒体和 19 条记录沿 #380，HTML 沿 #382，当前网站在 evidence/web-cache-management；作品 1.9.0／技术 S0.41 不变。下一批回完整作品内容、演出与实际交付，人工／真机／发行／公网与原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#382 内容更新前备份与旧版接续](docs/382-web-content-update-and-old-version-continuity.md)。备份入口、本版浏览器内链接、新版等待／明确启用与另开窗口接通；旧缓存缺失拒绝混用，修复双窗口版本识别与迟到状态。91 项相关回归、18 项工具测试及实际更新／两条完整路线范围见 #382。当前 HTML／网站在 evidence/web-version-retention，1.9.0 源工程、26 媒体与 19 条记录沿 #380，技术 S0.41 不变。缓存非永久备份，新旧共用槽位需先导出进度；下一批补空间与清理，再回完整作品交付。人工／真机／发行／公网及原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#381 离线下载进度、取消与恢复](docs/381-web-offline-download-and-recovery.md)。同版网站支持文件进度、取消、具体失败文件和正确重试，修复取消／错误回包时序，原缓存与存档保持。71 项相关回归、18 项工具测试及真实导出／缓存／完整两路线任务通过，范围见 #381。作品仍 1.9.0，源工程、HTML、19 条记录沿 #380，当前网站 ZIP 在 evidence/web-offline-download；剧情、26 媒体和技术基线 S0.41 不变。下一批处理内容变化更新前的备份／保留原版入口引导，人工／真机／发行／公网及原生搁置范围保持。以下为历史。

> 当前接续（2026-10-17）：[#380 分支记忆与离店送别演出](docs/380-web-story-branch-context.md)。完整作品更新为 1.9.0 内容候选，修正远行路线串用另一分支经历，补夜雨公交站和进出候车室雨声。9,751 字符／85 演出／26 媒体，原 ID、分支、九句配音和旧 25 媒体保持；当前工程、双游戏和 19 条待人工复核记录集中在 evidence/web-story-branch-context。85 项相关回归、25 项工具测试、双构建及实际作者／独立玩家任务通过；旧剧情不兼容，1.8.0 原入口保留。技术基线 S0.41、人工／真机／发行／公网及原生搁置范围保持。以下为历史。

> 当前接续（2026-10-17）：[#379 阅读重排定位与连续阅读](docs/379-web-reading-position.md)。旋转、字号、菜单和主动全屏后保护当前阅读位置，段首／段尾及 Auto 未读等待保持。源工程仍为 #377 的 1.8.0，当前游戏在 evidence/web-reading-position；102 项相关回归、18 项工具测试、三桌面引擎定向任务及 140% 字号独立两路线通过。沿用 #378 信息收纳，不改剧情和媒体；人工、真机、发行与公网条件保持，原生搁置。以下为历史。

> 当前接续（2026-10-17）：[#377 剧情道具与地点演出校订](docs/377-web-story-continuity-candidate.md)。原完整作品推进为独立 1.8.0 候选，五段旁白、七步演出修正照片／信件去向与午后地点／雨声，25 原素材和所有原 ID 保持。105 项相关回归、25 项工具测试及 Chromium 九组实际任务通过，编辑器与独立游戏均合计两结局；旧剧情不兼容，1.7.14 原入口保留。产品技术基线仍 S0.41，16 条人工复核、真机／许可／公网与原生搁置范围保持。以下为历史。

> 当前接续（2026-10-17）：[#376 工程恢复与换机接续](docs/376-web-project-recovery-and-handoff.md)。选错游戏／存档／记录或不完整包时说明用途、恢复位置并允许重选，不改已有工程；有效包继续原完整校验。136 项相关回归、18 项工具测试与三引擎实际恢复／编辑／保存重开通过，原 1.7.14 和 25 素材保持。下一批回原作品具体校订与同版交付，人工／真机／许可／公网及原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#375 网站上传包与同版交付](docs/375-web-website-upload-export.md)。可直接导出仅含公开文件的网站 ZIP，无需先安装 Node.js；用途记忆、定位返回、取消和同版制作包说明已接通。实际导出、断网和完整作品范围见 #375；不把生成文件当作上线，人工／真机／许可／公网与原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#374 发布前素材问题处理与连续核对](docs/374-web-source-review-workflow.md)。回到完整作品交付主线：发布问题分类直达、跨素材错误定位、应用后连续核对、手机详情切换及保存重开／内部资料隔离。测试与实际作品范围见 #374；长篇剩余成本、人工／真机／许可／公网及原生搁置保持。以下为历史。

> 当前接续（2026-10-17）：[#373 长历史结果的无损回传与读取](docs/373-web-history-result-transport.md)。推进／读档结果无损传输重复进度列表，同包共享完整检查点与中途候选，接收端重建全部历史；不使用旧主线程前缀或校验缓存，输入和存档格式不变。迟到回调直接丢弃，实测、回归和完整作品核对见 #373；仍按 Web 完整作品交付，人工／真机／许可／公网及原生搁置边界保持。以下为历史。

> 当前接续（2026-10-17）：[#372 长历史普通推进与可取消计算](docs/372-web-foreground-story-advance.md)。长历史手动推进复用前台 Worker，等待期间保留当前句，可取消、重试或明确选择兼容模式；菜单、保存、读档和暂停使迟到结果失效。原 Core 完整校验、完整历史和存档格式保持；收益定位为主线程响应，不宣称总等待提速。继续 Web 完整作品交付，人工／真机／许可／公网与原生搁置边界保持。以下为历史。

> 当前接续（2026-10-17）：[#371 连续阅读的正文显示与后台恢复复制](docs/371-web-reading-paint-and-recovery.md)。按上次真实发送成本避让正文渲染，短会话保留快速路径；原 Runtime、存档格式、严格校验和完整历史保持。实测、相关回归、完整作品／旧备份与双格式核验范围见 #371，长任务尚未全部消除。继续普通推进与完整作品交付，不扩装饰或原生；人工、真机、许可与公网仍开放。以下为历史。

> 当前接续（2026-10-17）：[#369 作者预览的舞台与正文阅读](docs/369-web-preview-reading-and-focus.md)。完整作品的舞台与校订正文分离，专注预览保持画幅、状态、音轨与阅读位置，修复手机控件覆盖、演出布局冲突及隐藏写作快捷键。167 项相关回归、六组真实静音流程、类型／双构建／架构通过；编辑器入口两结局 2/2，65 工程条目／25 素材保持，十一条记录仍待人工复核。实际 HTML 与 #368 相同、目录运行内容一致，独立 Player 路线本批未重跑。下一批转 #353 长篇校验／序列化／传输成本，Web 完整作品与发行边界保持。以下为历史。

> 当前接续（2026-10-17）：[#368 完整作品的上下文复测与校订接续](docs/368-web-contextual-playtest-review.md)。回到《雨停之前》1.7.14，补问题位置／场景／故事开头三种复测、真实目标到达保护和前后内容对照，修复手机横屏触控尺寸。88 项相关回归、类型／双构建／架构及六组实际静音流程通过；工程 65 条目和 25 素材保持，编辑器完整入口 2/2，独立双格式各一路合计 2/2，十一条记录仍待人工复核。下一批处理完整作品的可视复核体验和 #353 长篇痛点，发行条件保持。以下为历史。

> 当前接续（2026-10-17）：[#367 附加内容分组布局与试听退出](docs/367-web-additional-content-layout.md)。收藏总览、画廊、音乐、回想和结局收集可独立制作桌面／手机布局，贯通保存复用和双格式；修复试听窄列、退出后继续播放，保留大图关闭与原回想权威。250 项相关回归、五组静音浏览器流程、类型／双构建／架构通过，0.9.0 保持原剧情／角色／七素材，独立两路线合计 2/2。第四项主要页面首批闭环已覆盖，下一批回到完整作品校订、长篇使用痛点和发布交付；完整作品与发行待验范围保持。以下为历史。

> 当前接续（2026-10-17）：[#366 设置名单与结局的布局编辑](docs/366-web-preferences-credits-ending-layout.md)。第四项扩展到玩家设置、制作名单和结局，贯通真实画布、手机、保存重开、带素材复用及双格式游戏；修复布局错位和结局遮住收藏返回。235 项相关回归、五组实际静音流程、类型／双构建／架构通过，0.8.0 保持原剧情、角色与七素材，独立两路线合计 2/2。下一批附加内容分组与子页，Web 完整作品及发行待验范围保持。以下为历史。

> 当前接续（2026-10-17）：[#365 菜单存读档与历史的布局编辑](docs/365-web-menu-save-history-layout.md)。三页内容／返回区可在真实 Player 上编辑，支持手机独立布局、额外组件和原关闭入口保护；覆盖／读取确认、备份和历史查找在缩放后保持，保存复用及双格式游戏贯通。204 项相关回归、五组实际静音流程、根类型／双构建／架构通过，0.7.0 保留原剧情、角色与七素材，独立两路线合计 2/2。下一批扩设置、名单与结局，再接附加内容；Web 完整作品与正式发行待验范围不变。以下为历史。

> 当前接续（2026-10-17）：[#364 真实预览布局编辑与设备可见性](docs/364-web-preview-layout-canvas.md)。标题／阅读可在真实 Player 上选中、拖动、调整尺寸和键盘微调，支持一次撤销、冲突定位／修正及手机隐藏；贯通保存重开、带素材复用和双格式游戏。184 项相关回归、六组实际静音流程、根类型／双构建／架构通过；0.6.0 保留原剧情与七素材，独立 Player 两路线合计 2/2。下一批扩展菜单、存读档和历史的作者布局体验；Web 主线与正式作品／发行待验范围不变。以下为历史。

> 当前接续（2026-10-17）：[#363 标题阅读组件与响应式布局](docs/363-web-title-reading-responsive-layout.md)。标题信息／操作、对白／常用操作可分别定位，每页可添加文字、图片与现有功能按钮；手机独立锚点、冲突保护、撤销、保存重开、带素材复用和双格式导出贯通。171 项相关回归、类型／双构建／118 文件架构和五组实际静音流程通过；主样章 0.5.0 保持原剧情／素材，独立 Player 两路线合计 2/2。第四项仅完成首批闭环，下一批做可视化选择／拖动、冲突定位与手机可见性，再扩其他页；完整作品与发行验收仍保留。以下为历史范围。

> 最新接续（2026-10-17）：[#362 真实存档画面与写作撤销范围](docs/362-web-save-preview-and-undo-boundaries.md)。Web 存档在触发时固定实际画面和正文摘录，排队不混入下一句；失败仍可存读档与备份恢复。明确跨结构撤销边界，修复半批历史残留。186 项相关回归、最终捕获专项、类型／双构建／架构及六组真实静音流程通过；下一批按 #357 第四项推进标题和阅读的自由组件与响应式布局。完整作品、真机与发行验收仍保留。

> 最新接续（2026-10-17）：[#361 九宫格与姓名头像模板](docs/361-web-nine-slice-and-dialogue-identity.md)。按钮、对白窗体、姓名框九宫格与逐角色头像贯通制作、明确角色对应、缺图修复、保存重开和双格式游戏。129 项相关回归、类型/双构建/架构和六组实际静音任务通过；新功能工程 19 项素材，正常双格式各 1/1，原 0.4.0 不重发。#357 第二项首批模板范围完成，下一批按第三项做真实存档缩略图与跨结构撤销；完整作品、真机与发行边界保持。以下为历史。

> 最新接续（2026-10-17）：[#360 页面背景与按钮状态素材](docs/360-web-page-backgrounds-and-button-states.md)。九页背景、四种按钮底图与文字颜色已贯通正式预览、15 项素材跨工程复用、保存重开和双格式游戏；修复触屏按下反馈与对白误套按钮底图。121 项相关回归、类型/双构建/架构及四组真实静音任务通过；新功能小工程各格式单结局 1/1，原 0.4.0 不重发。下一批先补九宫格和姓名框/头像模板，再转缩略图与连续制作。Web 主线不变，以下为历史范围。

> 最新接续（2026-10-17）：[#359 带素材皮肤复用与导入修复](docs/359-web-skin-bundles-and-repair.md)。皮肤可携带所用图片/字体，在另一工程对应、补齐、静音预览、整批导入并保存重开；保留原剧情和作品信息。87 项相关测试、类型/双构建/架构审计与五组实际任务通过，新验证小工程单结局在双格式各 1/1。主样章《给明天的回信》0.4.0 原样保留；下一批先补页面背景、按钮状态等模板素材能力，再做真实缩略图与自由布局。以下为各批历史范围。

> 开发进度与后续方向（2026-10-17）：[#358 剧情动效预设与作者复用](docs/358-web-story-motion-presets.md)。人物/文字动效已接通静音试看、应用、保存重开、跨场景预设和配置往返；样章 0.4.0 保持原正文、路线、外观和七份素材。下一批按 #357 顺序推进带素材皮肤包，再做存档缩略图/创作连续性和自由布局。

> 完整作品接续：《雨停之前》1.10.0 的可编辑工程与 23 条校订记录在 [web-story-arrival-and-night](evidence/web-story-arrival-and-night)，当前 HTML／网站上传包在 [web-auto-reading-pages](evidence/web-auto-reading-pages)，范围见 [#386](docs/386-web-auto-reading-pages.md)。不兼容 1.9.0 或更早剧情存档；原 1.9.0 源工程／记录在 [web-story-branch-context](evidence/web-story-branch-context)、HTML 在 [web-version-retention](evidence/web-version-retention)、网站在 [web-cache-management](evidence/web-cache-management)，全部保留。长篇剩余成本见 [#373](docs/373-web-history-result-transport.md)，外观样章 0.9.0 与历史产物不改写。

> #358 历史判断：基础创作、主要页面模板和首批剧情动效作者流程可用。199 项相关测试、根类型、双构建、便携架构审计及六组实际静音任务通过；当时 HTML file:// 桌面一路和目录 HTTP 手机一路合计独立 Player 两结局，编辑器整部仍 0/2。未计全格式×路线组合、真机/Safari、人工/许可/公网或长篇性能收尾，范围见 #358；不替代顶部当前验证结果。

> 状态：S0.41 保留为 Web 技术证据原型；2026-08-13 起执行产品落地主线，D1、S0、M1 均未通过
> 文档基线：2026-10-17
> 当前交付目标：[Web 完整 Gal 作品 #304](docs/304-web-complete-gal-delivery.md)。先完成 Web 编辑器与玩家的完整制作、导出和部署上线流程，Windows／Android 原生版本先搁置；当前验收以一部完整作品的实际创作和上线为主线。
> 当前进展：1.11.0 内容候选为 9 场景/两结局、9,772 字符/87 演出/26 项素材与来源台账；未批准 1.10.0 或更早剧情存档兼容，原版入口及工程保留。编辑器技术版本与作品版本分别记录，不宣布 Stable。
> 最新开发记录：[当前状态 #99](docs/99-current-development-status-audit.md)与 [#396 素材来源核对中的预览与正文上下文](docs/396-web-source-preview-and-context.md)。作者核对流程与 26 项素材事实范围在 [web-source-preview](evidence/web-source-preview)；当前双游戏仍在 [web-reading-press](evidence/web-reading-press)，1.11.0 工程／25 条待人工记录沿 [#394](evidence/web-story-plans-and-farewell)，旧产物保留。发行条件未批准，长篇剩余成本保持，不把旧阶段的下一步当作当前接续。
> 当前开发入口：[用户任务优先路线 #289](docs/289-user-centered-delivery-route.md)。N62-E1–E5 已实现，当前优先贯通正式 Web 游戏导出，玩家路线图后置；下方旧阶段记录保留为历史背景。以真实创作和交付任务推进，只做必要验证，真人测试等功能与整体 UI 就绪。
> 当前重心：《雨停之前》1.11.0 的完整内容／演出复核与 Web 交付，25 条记录待人工复核；《给明天的回信》0.9.0 保留为外观功能样章。自然阅读／听感、真机／Safari、26 项素材发行条件与实际公网仍待验，不反复扩展无关装饰或导出选项。
> 当前交付边界：优先交付 Web 完整作品能力。原三端 M1 保留为后续整体范围，Windows／Android 未完成项不阻断本轮 Web 交付；M2 以后保留为愿景池。
> M1 发布定位：首个可正式公开发布的 Stable 版本，不是功能演示或技术预览。
> 交付链纠偏：N00–N41 已建立直接面向 `main` 的 [集中整合权威基线](docs/182-n41-consolidated-integration-baseline-audit.md)，Draft PR #61 的 Candidate Windows CI 已绿色；仍未合入 `main`，N41-E2 只能从该 Authority 继续。
> 产品节奏纠偏：2026-09-01 [产品目标对齐审计](docs/262-product-goal-alignment-and-delivery-correction.md)确认功能语义仍对齐最初 PRD，但开发过程已过度偏向工程证明；从 E5c 起以真实用户任务、预期/实际差异和纵向可操作闭环作为主要完成判据。
> 当前开发原则：功能和用户任务优先；测试、审计与安全工作只保留能防止真实回归或满足交付所必需的最小范围，不以增加证明材料代替产品推进。功能设计必须先明确谁在什么场景下使用、用户操作路径、可见反馈与失败恢复，再决定实现结构。

WorLd Studio 的目标不是再做一个只能完成短篇 Demo 的 Galgame 制作器，而是建立一套兼顾新手、职业编剧、美术、程序、翻译和 QA 的跨平台视觉小说生产系统。

一句话定位：

**在 Windows 与 Android 上完整创作，以可视化、时间线或文本脚本编辑同一个项目，并在 M1 发布到 Web、Windows 和 Android；iOS 与云能力以后再决定。**

## 当前结论

我们不会机械拼接竞品功能。产品差异化聚焦八点：

1. **同一内容，多种视图**：场景流程图、演出时间线、文本脚本、舞台预览共享同一个语义模型，不产生两份互相漂移的数据。
2. **真正的移动端创作**：手机不是只读预览器，而是为单手操作重新设计的完整编辑端。
3. **大型项目不会被节点淹没**：全局使用“章节/场景路线图”，场景内部使用“顺序时间线/脚本”，避免把数万句对白摊成一张巨型节点图。
4. **生产级叙事 QA**：内建不可达剧情、死路、变量状态、循环、缺失资源、本地化溢出、存档兼容和路线覆盖检查。
5. **本地优先且不锁定**：工程可离线、可导出、可版本控制；脚本和清单为可读格式，核心运行时与编辑器解耦。
6. **无账户本地生产**：M1 不建设账户、云同步或云构建；Windows 本地构建 Web、Windows 和 Android，工程始终可导出、可离线恢复。
7. **多彩强动效与商业级成品并重**：编辑器采用现代图形化导演台体验，同时以专业脚本、批量生产、演出时间线和质量门禁保证作品达到商业发行标准。
8. **预算驱动的自动优化**：M1 即包含自动识别相似 CG/立绘、无损 Dicing/Delta、逐像素验证和无收益回退，并同时优化下载/安装容量、内存、加载、帧时间和长期稳定性；自动策略可解释、可验证、可回退且不覆盖源素材。

## 文档导航

| 文档 | 内容 |
|---|---|
| [调研范围与方法](docs/00-research-method.md) | 竞品范围、评价维度、证据等级与限制 |
| [竞品分析](docs/01-competitive-analysis.md) | 核心竞品、扩展竞品、用户痛点、机会地图 |
| [产品战略](docs/02-product-strategy.md) | 用户、定位、产品原则、差异化、非目标 |
| [产品需求文档](docs/03-prd.md) | 模块、优先级、用户故事和验收标准 |
| [信息架构与交互设计](docs/04-ux-architecture.md) | 桌面/平板/手机工作区及关键流程 |
| [技术架构](docs/05-technical-architecture.md) | 编辑器、IR、运行时、平台壳、同步和云构建 |
| [工程格式与脚本设计](docs/06-project-format-and-script.md) | 目录结构、稳定 ID、脚本/图形双向编辑和兼容策略 |
| [质量与发布体系](docs/07-quality-and-release.md) | 测试、性能、可访问性、安全和发布门禁 |
| [路线图与评审门](docs/08-roadmap.md) | 阶段、里程碑、退出条件与指标 |
| [当前开发状态审计](docs/99-current-development-status-audit.md) | 当前真实代码、能力、阻断项与下一步 |
| [Web 阅读与手机体验](docs/309-web-reading-mobile-experience.md) | 1.4.0、成品画幅对照纠偏、手机菜单/长文/Auto、最终验证与接续 |
| [玩家个人设置与全屏](docs/310-player-personal-settings-and-fullscreen.md) | 1.5.0、字号/文字/音量/偏好、全屏/失败回退、跨引擎与真实边界 |
| [产品目标对齐与交付节奏纠偏审计](docs/262-product-goal-alignment-and-delivery-correction.md) | 最初需求复核、验证/治理偏移证据、E5 后续纵向交付规则 |
| [N52-E5d Player History Shell 与 production 用户路径审计](docs/264-n52-e5d-player-history-shell-production-audit.md) | History 页面、活动/旧分支、选行回退、Barrier/Forward 反馈、保存刷新读取及桌面/390×844 真实差异闭环 |
| [N52-E5e History Engineering 总出口复审](docs/265-n52-e5e-history-engineering-exit-reaudit.md) | 原始需求逐项复核、N52 Engineering 关闭、产品验收/N60 边界与集成接续点 |
| [N52 main-target 集成候选与真人门就绪审计](docs/266-n52-main-target-integration-candidate-audit.md) | main/N41 Authority 祖先审计、E5e 基线 463 提交的聚合审阅策略、N21/N23 真实 pending 状态与接续顺序 |
| [N60-E1 正式调试会话审计](docs/267-n60-e1-debugger-session-audit.md) | 正式 Runtime 调试入口、断点/单步/观察器、desktop/mobile 差异修正与 N60-E2 接续点 |
| [N60-E2 断点集合与运行边界审计](docs/268-n60-e2-breakpoint-boundary-audit.md) | 多断点启停/移除、五类正式停止原因、源码返回、真实差异与 N60-E3 接续点 |
| [N60-E3 Watch 与变量来源/变化审计](docs/270-n60-e3-debugger-watch-audit.md) | 正式 parser/evaluator/History/Source Map Watch、真实差异、双视口证据与 P0 Story QA 接续点 |
| [N60-E4 P0 Story QA 产品闭环审计](docs/271-n60-e4-p0-story-qa-product-closure-audit.md) | 五类 Compiler 诊断产品投影、真实故障/正常 Golden、分类筛选、stable 回源与 N60 总出口接续点 |
| [N60-E5 当前场景调试启动审计](docs/272-n60-e5-scene-debugger-start-audit.md) | Scene Fresh Run 产品缺口、真实预期/实际差异、最小修正与总出口接续点 |
| [N60-E6 诊断抑制与总出口审计](docs/273-n60-e6-diagnostic-suppression-and-engineering-exit-audit.md) | 必填理由、Canonical 持久化、恢复路径、production 差异与 N60 Engineering 关闭 |
| [N61-E1 本地化生产入口与状态闭环审计](docs/274-n61-e1-localization-production-audit.md) | Production 源/目标语言、稳定文本键、五种状态、保存重开、过期检测与 N61-E2 接续点 |
| [N61-E2 CSV/XLSX 翻译交换审计](docs/275-n61-e2-localization-csv-xlsx-exchange-audit.md) | 真实双格式往返、差异预览、错误整批阻断、Canonical 重开与 N61-E3 接续点 |
| [N61-E3 Runtime 语言切换与回退审计](docs/276-n61-e3-runtime-localization-switch-audit.md) | Compiler catalog 到正式 Player 的即时切换、缺失/过期回退、确定性与重开偏好 |
| [N61-E4 CJK/Ruby/字体回退审计](docs/277-n61-e4-cjk-ruby-font-fallback-audit.md) | 语义 Ruby、严格 CJK 排版、项目字体失败恢复及真实桌面差异 |
| [N61-E5 语言媒体与 Voice Asset 映射审计](docs/278-n61-e5-localized-media-voice-mapping-audit.md) | 语言视觉变体、stable-text-ID Voice、播放中即时切换与缺失资源可见回退 |
| [N61-E6 Production 语言媒体与配音生产审计](docs/279-n61-e6-localized-media-production-audit.md) | 真实资源导入、稳定文本/基础媒体绑定、状态、缺失恢复、保存重开与移动卡片 |
| [N61-E7 本地化与配音 Engineering 出口审计](docs/280-n61-e7-localization-engineering-exit-audit.md) | 同一 Canonical/Blob 跨 Editor、Compiler、Player 交付，390×844 CJK 证据与 N61 出口结论 |
| [N61→N62 跨电脑开发交接](docs/281-n61-to-n62-cross-device-handoff.md) | 远端恢复点、真实代码能力、N62-E1 用户路径、测试合同、授权边界与换机命令 |
| [N62-E1 自动附加内容入口实现审计](docs/282-n62-e1-additional-content-entry-audit.md) | 正式 Player 四类自动摘要、Effect 时点纠偏、返回身份与双视口真实证据 |
| [N62-E1 Production Browser 闭合与 E2 接续](docs/284-n62-e1-production-browser-closure-and-e2-handoff.md) | 双视口真实浏览器、模态焦点与玩家文案纠偏、E2 唯一接续合同 |
| [N62-E2 Gallery / Ending 内容体验审计](docs/285-n62-e2-gallery-ending-content-audit.md) | Catalog/Meta 同源列表、防剧透、资源缺失恢复、全屏预览、分层焦点与 E3 接续合同 |
| [N62-E3 Music Meta 与音乐室审计](docs/286-n62-e3-music-meta-player-audit.md) | audio play 单调收录、兼容 v1 Meta、锁定防剧透、试听/缺失恢复、双视口证据与 E4 接续合同 |
| [项目归档索引](archive/README.md) | 已被后续权威取代的历史文档、归档标准与测试文件盘点 |
| [N43-E5 Production 资源生产审计](docs/208-n43-e5-production-workspace-audit.md) | 同一 Asset Index 的生产流水线、批量状态表、手机状态卡、真实资源与保存重开证据 |
| [N43-E6 Debug & QA 审计](docs/209-n43-e6-debug-qa-workspace-audit.md) | 正式 Compiler/Runtime/Source Map 检查、错误草稿阻断、源码定位、真实浏览器与差异修正 |
| [N43-E7 Mobile Focus 与 Engineering 出口审计](docs/210-n43-e7-mobile-focus-and-engineering-exit-audit.md) | Canonical 手机专注写作、IME/触控替代、真实窄屏差异修正、七模式 7/7 与出口边界 |
| [N43→N50 治理检查点](docs/211-n43-n50-governance-checkpoint.md) | RA-N21-009 有界准入、正式 Player Core 同源约束、N51 越界反例与 N50-E1 冻结起点 |
| [N50-E1 正式 Player Core 审计](docs/212-n50-e1-formal-player-core-audit.md) | Canonical→Compiler→Runtime/Host→Player snapshot、最小共享 Shell、production browser 与差异修正 |
| [N50-E2 Player Stage/Media 审计](docs/214-n50-e2-player-stage-media-presentation-audit.md) | 正式 Effect snapshot、真实 PNG/WAV adapter、awaited/cancel 生命周期与 production-browser 物理证据 |
| [N50-E3 Media Parity/Recovery 审计](docs/215-n50-e3-player-media-parity-recovery-audit.md) | Editor↔Player 同源结构差分、多角色/多音轨 channel、缺失媒体恢复与真实移动触控纠偏 |
| [N50-E4 Player 输入与生命周期审计](docs/216-n50-e4-player-input-lifecycle-audit.md) | 统一 Core intent、键盘/指针/基础手柄协议、Choice 焦点、Ending restart 与工程身份替换 |
| [N50-E5 Player Web 宿主生命周期审计](docs/217-n50-e5-player-host-lifecycle-audit.md) | 可见性暂停/恢复、媒体冻结、卸载释放、重挂 fresh Core 与真实浏览器证据 |
| [N50-E6 Player 宿主嵌入 API 审计](docs/218-n50-e6-player-embed-api-audit.md) | 版本化 mount/update/suspend/unmount、独立 embed 页与开发/冷生产浏览器纠偏 |
| [N50 Player Engineering 出口复审](docs/219-n50-engineering-exit-reaudit.md) | E1–E6 完成度、N50/N52 范围冲突、三宿主与产品门 fail-closed 判定 |
| [N50–N52 范围消歧审计](docs/220-n50-n52-scope-reconciliation.md) | Player Shell、Settings、Save/History/Auto/Skip/Back 的唯一节点归属与 N50 出口重判 |
| [N50→N51 治理检查点](docs/221-n50-n51-governance-checkpoint.md) | RA-N21-010 有界准入、N52 越界反例和 N51-E1 typed settings 冻结起点 |
| [N51-E1 Typed Gal Settings Core 审计](docs/222-n51-e1-typed-gal-settings-core-audit.md) | 23 个首批字段、三层继承/来源、当前层重置、严格解析与确定性序列化 |
| [N51-E2 Settings Catalog 与 Editing Service 审计](docs/223-n51-e2-settings-catalog-editor-audit.md) | Basic/Advanced、双语元数据、确定性搜索、原子分层编辑与来源差分 |
| [N51-E2 暂停与后续步骤检查点](docs/224-n51-e2-pause-and-next-step-checkpoint.md) | 当前完成度、可迁移证据、未完成边界、E3–E6 顺序与换电脑恢复步骤 |
| [N51-E3 Canonical Project Settings 与撤销事务审计](docs/225-n51-e3-project-settings-transaction-audit.md) | typed settings 正式文件、旧占位安全升级、ChangeSet/Undo/Redo、Node/IndexedDB 保存重开与冲突拒绝 |
| [N51-E4 现代 Settings UI 与保存重开审计](docs/226-n51-e4-modern-settings-ui-audit.md) | Basic/Advanced、搜索/分区、平台继承来源、原子事务、Canonical 保存重开与桌面/390×844 production-browser 纠偏 |
| [N51-E5 Preview / Player Settings 热应用审计](docs/227-n51-e5-settings-runtime-application-audit.md) | 同一 application v1、settings-only Core 保持、显示/文本/音频/输入实际应用与 production-browser 证据 |
| [N51-E6 P0 Gap Matrix 与入口审计](docs/229-n51-e6-p0-gap-matrix-and-entry-audit.md) | 2.1–2.9 逐项真实缺口、N51/N52/N61/N62/N80+ 唯一归属、Schema v2 风险与 E6a 冻结验收合同 |
| [N51-E6a Settings Schema v2 迁移安全审计](docs/230-n51-e6a-settings-schema-v2-migration-audit.md) | v1/v2 严格读取、统一 v2 写回、Node/IndexedDB 真实重开、Player Core 身份保持与首次差异 |
| [N51-E6b Text / Accessibility 应用审计](docs/231-n51-e6b-text-accessibility-entry-contract.md) | schema v3、29/20 字段、文本排版/即时显示、高对比/减动效/降闪烁与双 production-browser 证据 |
| [N51-E6f Engineering 出口复审](docs/235-n51-e6f-engineering-exit-reaudit.md) | N51 机器出口合同、真实 production/CI、后续所有权与 Product Acceptance 边界 |
| [N51→N52 治理检查点](docs/236-n51-n52-governance-checkpoint.md) | RA-N21-011 有界准入、N60 越界反例、真实 Runtime/Player 缺口和 N52-E1 冻结起点 |
| [N52-E1 History-backed Player Core 审计](docs/238-n52-e1-history-backed-player-core-audit.md) | 正式 History Session、Back/Forward、Host reconciliation、分支截断、移动端纠偏与 production-browser 证据 |
| [N32-E7 共享 Runtime Host 审计](docs/150-n32-e7-shared-runtime-host-audit.md) | 共享 Host、跨宿主 Golden、验收工程纠偏与实测证据 |
| [N32 Engineering 出口复审](docs/151-n32-engineering-exit-reaudit.md) | N32 六项实现与 Acceptance 的最新 fail-closed 判定 |
| [N40-E1 Canonical Route Graph 审计](docs/153-n40-e1-route-graph-core-audit.md) | Compiler 图事实、Project Service 改名、跨视图同步、production browser 与剩余 N40 阻断 |
| [N40-E2 10k Branching Route 审计](docs/154-n40-e2-10k-route-window-audit.md) | 真实 10k 分支 Golden、性能预算、64 节点有界窗口、UI 分页与诚实按需边界 |
| [N40-E3 Canonical Layout Sidecar 审计](docs/155-n40-e3-route-layout-sidecar-audit.md) | Canonical 坐标、Project Service 写回、自动重建、剧情隔离与真实工程重开 |
| [N40-E4 Route Workspace 交互审计](docs/156-n40-e4-route-layout-interaction-audit.md) | 分组/折叠、视口、拖拽与键盘/触控移动、持久化复核及剩余 N40 边界 |
| [N40-E5 P0 Route 过滤审计](docs/157-n40-e5-route-filtering-audit.md) | 章节/节点类型/视觉分组组合过滤、64 节点有界窗口、P0/P1 纠偏与待复验状态 |
| [N40-E6a 宿主选择性读取审计](docs/158-n40-e6a-selective-project-read-audit.md) | Web/Node 按路径读取、安全边界、真实磁盘/句柄证据，以及尚未接入 Route 的诚实边界 |
| [N40-E6b 工程源文件 Inventory 审计](docs/159-n40-e6b-project-file-inventory-audit.md) | 无正文 path/size/modified 清单、真实磁盘与链接安全、缓存失效提示及 E6c/E6d 纠偏顺序 |
| [N40-E6c 可校验 Compiler 缓存审计](docs/160-n40-e6c-verified-compiler-cache-audit.md) | 派生目录隔离、版本/源 Hash/完整性校验、增量命中、篡改全量回退与尚未接入产品的边界 |
| [N40-E6d Launcher / Route 缓存接入审计](docs/161-n40-e6d-launcher-route-cache-integration-audit.md) | 工程打开/保存缓存生命周期、Route 正式结果复用、状态可观察、内存降级与 browser 待复验边界 |
| [N40-E6e–E8k 最新 Route 工程审计](docs/174-n40-e8k-trusted-route-topology-page-audit.md) | 局部编辑、Runtime 路线高亮、Route-first 内容编辑、全局索引、narration 闭环与 topology 分页的最新证据 |
| [N40 功能优先开发复审](docs/175-n40-function-first-development-reaudit.md) | 当前真实能力、剩余 Route P0 功能、方向纠偏和 E8l–E8n 用户闭环计划 |
| [N40-E8l 指定结局路线审阅](docs/176-n40-e8l-ending-route-review-audit.md) | 确定性候选路线、循环/悬空/不可达边界、跨 64 节点定位、10k 与 desktop/mobile production 实测 |
| [N40-E8m 诊断定位与直接导航](docs/177-n40-e8m-diagnostic-navigation-audit.md) | Compiler 诊断跨窗定位、精确 statement 聚焦、节点双击、Choice/label 目标导航及 10k/production 实测 |
| [N40-E8n Route 驱动创作修复闭环](docs/178-n40-e8n-route-repair-loop-audit.md) | Choice stable-ID 目标事务、真实保存复读、Compiler/Route 重建、Formal Runtime 结局和 desktop/mobile production 实测 |
| [N40 Engineering 出口复审](docs/179-n40-engineering-exit-reaudit.md) | Goal/Implementation/Tests/Acceptance 逐项矩阵、当前真实 10k/production 复验、术语纠偏与 N41 阻断边界 |
| [N40→N41 治理检查点](docs/180-n40-n41-governance-checkpoint.md) | RA-N21-006 有界授权、N41 正例/N42 越界反例、真人门与 N41-E1 冻结起点 |
| [N41-E1 正式 Sequence 模式审计](docs/181-n41-e1-formal-sequence-mode-audit.md) | Writer→Sequence 正式边界、标签 stable-ID/Script/Compiler/Route/IndexedDB 重开及 production browser 实测 |
| [N41 集中整合基线审计](docs/182-n41-consolidated-integration-baseline-audit.md) | N00–N41 真实祖先链、main-target Candidate、治理正反例与交付链纠偏 |
| [N41-E2 Sequence/Script 规模门审计](docs/183-n41-e2-sequence-script-scale-audit.md) | 1,000 次全 P0 交替互改、choice child、stable ID、语义 Hash 与失败关闭 |
| [N41-E3 Route-first lazy 对白结构审计](docs/184-n41-e3-lazy-dialogue-structure-audit.md) | 角色引用、对白插入/移动/删除、原子保存、完整重建与可移植 ID 纠偏 |
| [N41 Sequence Engineering 出口复审](docs/185-n41-engineering-exit-reaudit.md) | statement 级 Runtime 高亮、N41 退出矩阵、生产实测、完整门与 N42 阻断边界 |
| [N41→N42 治理检查点](docs/186-n41-n42-governance-checkpoint.md) | RA-N21-007 有界授权、N42 正例/N43 越界反例、真人门与 N42-E1 冻结起点 |
| [N42-E1 Stage Director 语义定位审计](docs/187-n42-e1-stage-director-placement-audit.md) | 16:9 画布定位、stable-ID patch、保存重开、Runtime Host 数值化及未关闭媒体/VM 子门 |
| [N42-E9 三次贝塞尔角色运动路径审计](docs/199-n42-e9-bezier-character-path-audit.md) | 图形控制点、单一 Canonical Move、Compiler/Runtime Host、Canvas/DOM、保存重开和真实差异测试 |
| [待确认决策](docs/09-open-decisions.md) | 开发前必须由产品负责人确认的问题 |
| [视觉体验与商业制作基准](docs/10-visual-and-production-bar.md) | 现代多彩界面、强动效、七种编辑模式与商业成品门槛 |
| [Gal 基础系统与自动化生产规格](docs/11-gal-foundation-and-automation.md) | 全套基础配置、差分切图压缩、快进/前后退、自动路线图与画廊 |
| [容量、性能与运行稳定性优化规格](docs/12-size-performance-stability.md) | 自动优化中心、资源管线、加载/内存、弱网恢复与性能门禁 |
| [程序工程详细设计](docs/13-program-engineering-blueprint.md) | 模块/进程边界、数据契约、状态机、插件沙箱、构建链与兼容演进 |
| [工程审计与质量保证体系](docs/14-engineering-audit-and-assurance.md) | 风险分级、证据链、安全/供应链审计、测试矩阵与发布准入 |
| [D1 发现与原型计划](docs/15-d1-discovery-and-prototype-plan.md) | Figma 发现、差距分析、首批屏幕范围和阶段门 |
| [D1 视觉系统规格](docs/16-d1-visual-system.md) | 色彩、排版、密度、组件、动效和无障碍原型基线 |
| [校园 Benchmark Episode 设计](docs/17-benchmark-episode.md) | 原创校园短篇、路线、素材、Dicing 样本与商业评分表 |
| [D1 用户验证协议](docs/18-d1-validation-protocol.md) | 招募、任务、竞品对照、指标、证据和退出判定 |
| [D1 Token 冻结清单](docs/19-d1-token-manifest.md) | 92 项 Variable 的值、别名、Scope、Web/Android 语法与审计规则 |
| [S0.1 代码原型与审计记录](docs/20-s0-code-prototype.md) | 取消 Figma 后的代码原型决策、首个共享语义切片、验收证据与下一步 |
| [S0.2 脚本往返与审计记录](docs/21-s0-script-roundtrip.md) | `.world` 容错 CST、未知命令保留、稳定 ID、诊断与属性测试 |
| [S0.3 脚本事务与审计记录](docs/22-s0-script-source-transaction.md) | 草稿/已提交 CST 隔离、幂等命令、ChangeSet 与 Undo/Redo 边界 |
| [S0.4 稳定 ID 与投影审计](docs/23-s0-stable-id-projection.md) | 对白双 ID、演出语句 ID 与 CST → StoryScene 拒绝式投影 |
| [S0.5 稳定 ID 局部 Patch 审计](docs/24-s0-stable-id-local-patch.md) | Writer 对白命令局部修改权威 CST、字节保留与冲突保护 |
| [S0.6 结构 Patch 与 UI 准入审计](docs/25-s0-structural-patch-and-ui-gate.md) | 对白 Insert/Delete/Move、Tombstone、注释保护及 S0.7 UI 测试门 |
| [S0.7 Script UI 原型与审计](docs/26-s0-script-ui-prototype.md) | 权威脚本事务、Writer/Preview 投影、错误草稿隔离、桌面与手机浏览器证据 |
| [S0.8 输入批次、IME 与性能审计](docs/27-s0-input-ime-performance.md) | 事务批次边界、组合输入安全、键盘工作流、10k 句大文本性能门 |
| [S0.9 本地保存、WAL 与恢复审计](docs/28-s0-local-save-wal.md) | 项目快照、SHA-256、两阶段 WAL、崩溃故障矩阵与 IndexedDB 刷新恢复 |
| [S0.10 平台存储契约审计](docs/29-s0-platform-storage-contract.md) | 适配器能力/错误语义、Windows 文件系统参考实现与 Android 私有工作区边界 |
| [S0.11 Web 单写者租约审计](docs/30-s0-single-writer-lease.md) | IndexedDB 原子租约、fencing token、双窗口冲突闸门与平台边界 |
| [S0.12 安全自动保存与备份审计](docs/31-s0-safe-autosave-backup.md) | 串行自动保存、固定槽备份、配额降级和可逆恢复 UX |
| [S0.13 项目格式迁移与未来版本只读审计](docs/32-s0-schema-migration-readonly.md) | schema 0→1 原始归档、故障安全迁移、未知字段保留、旧备份兼容与只读闸门 |
| [S0.14 预览画布尺寸 Profile 审计](docs/33-s0-preview-viewport-profiles.md) | 默认 16:9、五种生产预设、自定义宽高、真实比例与桌面/手机几何验证 |
| [S0.15 Preview 运输状态机审计](docs/34-s0-preview-transport.md) | 逐步前后退、五档测试倍率、可取消定时器、选择/错误/结局停止点与手机控制条 |
| [S0.16 内容寻址资源与 Blob 安全契约审计](docs/35-s0-content-addressed-assets.md) | SHA-256 不可变 Blob、稳定资源索引、精确去重、损坏/缺失/孤儿审计与 Node 参考适配器 |
| [S0.17 Web 资源原子导入审计](docs/36-s0-atomic-web-asset-import.md) | IndexedDB schema 2、Blob+Index fenced 原子事务、真实 File 进度/取消、刷新恢复与手机资源面板 |
| [S0.18 不可信媒体 Inspection Gate 审计](docs/37-s0-untrusted-media-inspection.md) | 魔数/MIME/Kind 一致性、像素/时长预算、SVG 隔离、字体边界、Worker 检查与写前拒绝 |
| [S0.19 资源血缘、保留与两阶段回收审计](docs/38-s0-asset-lineage-lifecycle.md) | Source/Derivative DAG、保护根、隔离、可恢复 Trash、备份失效安全锁定与性能门 |
| [S0.20 备份资源根与确定性派生任务审计](docs/39-s0-backup-roots-derivative-jobs.md) | checksummed Asset Index 快照、崩溃一致对账、精确 GC 准入与幂等 Sidecar 派生任务 |
| [S0.21 备份一致恢复与隔离缩略图审计](docs/40-s0-restore-intent-thumbnail-worker.md) | 持久恢复意图、启动续作、旧备份降级语义、无主线程回退的缩略图 Worker 与原子血缘发布 |
| [S0.22 无损 Dicing 候选分析审计](docs/41-s0-lossless-dicing-analysis.md) | 隔离 RGBA 解码、跨图精确块去重、逐字节重建、可解释成本模型与无收益回退 |
| [S0.23 自动 Dicing 分组与去重成本审计](docs/42-s0-dicing-group-discovery.md) | 非零块相似度、严格全成员聚类、反传递误合并、源去重感知收益与分组级报告 |
| [S0.24 Atlas 与安全回退契约审计](docs/43-s0-dicing-atlas-contract.md) | 确定性多页排布、Padding/Extrusion、严格 Manifest/Page 校验、逐字节重建与 Original 回退 |
| [S0.25 Atlas 原子发布与血缘审计](docs/44-s0-atomic-dicing-atlas-publication.md) | Worker 产物复验、Plan 摘要绑定、fenced 多 Blob 事务、Page/Manifest 血缘与幂等 Build Root |
| [S0.26 Atlas 无损 PNG 与编码后复决策审计](docs/45-s0-encoded-dicing-atlas-decision.md) | Worker PNG 往返验证、唯一源 Blob 成本、实际发布字节复算、无收益不发布与 PNG 血缘 |
| [S0.27 Atlas Runtime Loader 与安全回退审计](docs/46-s0-dicing-runtime-loader.md) | Build Root 解析、受控 PNG 解码、当前源身份绑定、逐字节重建、预算回退与 Original 兜底 |
| [S0.28 Runtime 资源调度与内存纪律审计](docs/47-s0-runtime-resource-scheduling.md) | 优先级队列、解码并发上限、请求合并、引用保护、LRU、低内存清理与取消语义 |
| [S0.29 Story Graph 资源预测与切场景生命周期审计](docs/48-s0-story-resource-prediction.md) | 显式场景资源清单、分支公共预取、epoch 取消、两阶段切换、回滚/画廊引用与压力降级 |
| [S0.30 类型化演出资源清单编译审计](docs/49-s0-typed-resource-manifest-compiler.md) | asset/transitionAsset、背景/立绘/语音/BGM、语句窗口、Asset Index 校验、语义漂移与禁止猜测 |
| [S0.31 图形化演出 Inspector 与 Directive Patch 审计](docs/50-s0-graphical-direction-inspector.md) | 类型匹配资源选择、过渡/表情/位置/音轨参数、旧描述显式迁移、稳定 ID 局部事务与 Undo/Redo |
| [S0.32 实时舞台媒体执行与生命周期审计](docs/51-s0-live-stage-media-runtime.md) | 累积背景/角色/音频状态、已验证 Blob、可取消加载、Object URL/音频释放、回退重建与安全占位 |
| [S0.33 可逆舞台状态控制与多层演出审计](docs/52-s0-stage-state-controls.md) | 多角色 slot/z-order、背景 clear、音频 play/stop/pause/resume、累计资源窗口、Inspector 与无重载恢复 |
| [S0.34 图形化演出轨道与安全指令插入审计](docs/53-s0-graphical-stage-track.md) | BG/CHAR/AUDIO/STORY 四轨、类型化插入面板、choice/end 锚点、快捷键、稳定 ID、Undo/Redo 与触控滚动 |
| [S0.35 演出 Cue 安全删除与重排审计](docs/54-s0-stage-cue-editing.md) | Directive 删除/移动、拖放/键盘/触控等价操作、可恢复 tombstone、choice/end 边界与 schema v2 归档迁移 |
| [S0.36 演出 Cue 无损复制、多选与原子批量编辑审计](docs/55-s0-stage-cue-batch.md) | 原始 Directive 行无损复制、桌面/手机显式多选、同命令参数 all-or-nothing 批次、256 条上限与单步 Undo |
| [S0.37 批量预检与选择反馈审计](docs/56-s0-batch-preflight-selection-feedback.md) | 权威只读预检、场景步骤范围、选择同类/清空、修改/一致/冲突摘要、空 revision 防护与移动端反馈 |
| [S0.38 范围选择、整轨筛选与大场景性能审计](docs/57-s0-range-lane-selection.md) | Shift+Space/点击范围、触屏首尾填充、BG/CHAR/AUDIO 整轨选择、快捷键锁定、256 上限与 10k Cue 性能门 |
| [S0.39 演出轨道 64 步渲染窗口审计](docs/58-s0-stage-render-window.md) | 轨道/剧情卡片共享窗口、稳定分页、当前步骤定位、窗口外选择保留、拖放边界与 10k 场景性能门 |
| [S0.40 场景搜索与窗口感知跳转审计](docs/59-s0-stage-search-jump.md) | 步骤号/稳定 ID/文本搜索、确定性排序、草稿隔离、结果上限、焦点迁移与 10k 场景性能门 |
| [S0.41 全工程搜索与跨场景跳转审计](docs/60-s0-project-search.md) | 场景/稳定 ID/内容全局搜索、分组结果、Canonical 草稿隔离、原子跨场景定位与 100k 步性能门 |
| [S0 收口与方向纠偏审计](docs/61-s0-closure-course-correction.md) | 冻结 S0.41、偏移复盘、剩余风险登记、五波收口路线与强制阶段门 |
| [CL-01 目标设备矩阵与预算冻结](docs/62-cl01-target-device-budget.md) | Windows/Android/Web 支持档位、帧时间、内存、容量预算与实体设备取证门 |
| [S0 Claim / Evidence 登记表](docs/63-s0-claim-evidence-register.md) | CL-01–CL-12 的状态、Owner、阈值、证据、依赖与更新纪律 |
| [CL-02 Android 编辑壳可靠性证据契约](docs/67-cl02-android-editor-shell-evidence-contract.md) | Capacitor/最小 WebView 对照、私有工作区、SAF、IME、进程死亡、安全、真机预算与停止条件 |
| [CL-03 Windows 编辑器壳选型证据契约](docs/65-cl03-windows-shell-evidence-contract.md) | Electron/Tauri 同切片、安全边界、WebView2 分发、WAL/更新故障、WIN-L 预算与 ADR 停止条件 |
| [CL-04 Narrative VM 确定性证据契约](docs/64-cl04-narrative-vm-evidence-contract.md) | Runtime State、Step/Effect/Save、回滚前进、快进、Barrier、State Hash 与三宿主通过门 |
| [当前开发状态快照](docs/66-current-development-status.md) | 已完成设计与 Web 原型、尚未证明的 M1 能力、CL 阶段门、工程规模与修正后开发顺序 |
| [产品落地能力审计](docs/88-product-delivery-audit.md) | 特色功能、P0 模块、27 条 M1 验收与当前代码的逐项差距 |
| [游戏引擎产品落地开发计划](docs/89-engine-product-delivery-plan.md) | 从通用工程、创作闭环、Compiler/Runtime 到三端构建、验收作品和 Stable 发布的节点计划 |
| [M1 需求与验收追踪矩阵](docs/90-m1-requirement-traceability.md) | USP、P0、AC-01–AC-27 的节点、状态、阻塞项和完成证据权威表 |
| [N00 产品主线与仓库基线审计](docs/91-n00-product-baseline-audit.md) | Workspace 分类、owner/依赖白名单、计划产品边界、干净环境 CI 与完整检查证据 |
| [N01 需求追踪与 Golden 基线审计](docs/92-n01-requirement-golden-baseline.md) | 50 项 M1 owner/节点/证据机器门、七类 Golden Seed、PR 追踪纪律与每周空目录演示 |
| [N10 Canonical Project Schema 审计](docs/93-n10-canonical-project-schema.md) | 正式 project-domain、`.world` v1 多文件格式、稳定 ID、未知字段保留、S0/Golden 迁移和双工程 round-trip |
| [N11 Project Service 与事务命令审计](docs/94-n11-project-service.md) | 全实体事务命令、Revision/ChangeSet、批处理、Undo/Redo、引用冲突、提交保存门和 SourceSession 适配 |
| [N12 项目首页与文件生命周期审计](docs/95-n12-project-lifecycle.md) | 真实项目入口、Web/Windows 目录、最近引用、确定性 ZIP、外部变更与冲突边界 |
| [N13 章节、场景、角色和变量管理审计](docs/96-n13-entity-management.md) | 故事骨架管理、类型化实体、引用分析/迁移、非拖拽排序、真实保存重开 |
| [N20 Story Language P0 审计](docs/97-n20-story-language-p0.md) | 完整 P0 CST/AST、安全表达式、语言服务、通用稳定 ID Patch 与 100k 增量门 |
| [N21 最小 Writer/Sequence 编辑审计](docs/98-n21-writer-sequence.md) | 全部 P0 卡片、类型化 Inspector、原子批量事务、键盘/触屏等价与用户任务门 |
| [当前开发情况审计（N22 工程门后）](docs/99-current-development-status-audit.md) | 当前真实能力、P0 缺口、`0/27` 验收、Draft PR 集成风险与 N23 严格门禁 |
| [N21 真人验收临时风险接受](docs/100-n21-human-validation-risk-acceptance.md) | 真人暂不可用时的单节点例外、补偿控制、自动到期与 N23/M1 发布阻断 |
| [M1 N21 指定集成基线](docs/101-m1-n21-integration-baseline.md) | N00–N21 冻结祖先链、指定权威分支、整合 PR 和 N22 分支准入 |
| [N22 Stage 几何与安全区审计](docs/102-n22-stage-geometry-safe-area.md) | 角色 X/Y、缩放、旋转、锚点、层级、安全区与 N22 剩余阻断 |
| [N22 Stage DPR 与触摸选择审计](docs/103-n22-stage-dpr-touch-selection.md) | 设计像素/DPR 安全映射、触摸命中、键盘等价选择、跨视图同步与剩余 Golden 阻断 |
| [N22 Preview 媒体宿主安全审计](docs/104-n22-preview-media-host-safety.md) | 快速切场景 generation 隔离、解码失败分层回退、Object URL 释放矩阵与剩余宿主/Golden 阻断 |
| [N22 Render Host 边界审计](docs/105-n22-render-host-boundary.md) | Render Frame v1、视觉层与 DOM Overlay 分离、背景/角色平面、负 z 修复及 Canvas/Pixi 后端边界 |
| [N22 Media Golden Runtime 审计](docs/106-n22-media-golden-runtime.md) | 真实 PNG/WAV 物化、检查、导入、保存重开、预览加载与 URL 释放 |
| [N22 浏览器 Media 与视觉 Golden 审计](docs/107-n22-browser-media-visual-golden.md) | 浏览器真实导入、保存重开、16:9/9:16 媒体与视觉证据 |
| [N22 Canvas 2D 渲染后端审计](docs/108-n22-canvas-render-backend.md) | Canvas 主后端、DOM Overlay/命中代理分离与安全回退 |
| [N22 Stage Move 基础过渡审计](docs/109-n22-stage-move-transition.md) | Move 槽位继承、插值、沉降、回退与浏览器证据 |
| [N22 Stage Hide 基础退出过渡审计](docs/110-n22-stage-hide-transition.md) | Hide/Fade 退出、无障碍失活、回退与视觉证据 |
| [N22 Stage Show 单语句生命周期审计](docs/111-n22-stage-show-transition-lifecycle.md) | 角色层 Show 入场、下一语句沉降、回退与浏览器证据 |
| [N22 最小 Stage 与媒体预览退出条件审计](docs/113-n22-exit-condition-audit.md) | 逐项需求对齐、真实 WAV 播放补证、工程门结论与 N23 阻断 |
| [N21 真人产品验收执行包](docs/114-n21-human-validation-execution-kit.md) | 冻结任务、参与者/主持人边界、任务结果与实际摩擦证据、通过失败与风险关闭规则（不以耗时判定） |
| [可运行流程审计与验收顺序纠正](docs/115-playable-flow-order-correction.md) | 真实代码断点、最小可运行流程、N21/N23 重排、逐节点完成定义与剩余缺口 |
| [N23-E2 空工程可运行闭环审计](docs/116-n23-e2-blank-project-flow-audit.md) | 空工程创作、Canonical 保存桥、资源演出、关闭重开、双路线 Golden 与下一阻断 |
| [N23-E3 自包含资源工程 ZIP 审计](docs/117-n23-e3-portable-resource-bundle-audit.md) | Canonical 文档、Asset Index 与源 Blob 同包迁移、原子恢复、新工作区运行重开与诚实边界 |
| [N21 真人验收就绪预演审计](docs/118-n21-human-readiness-rehearsal-audit.md) | 空工程 T02 非法引用阻断、角色/变量/资源前置门、协议重对齐与 pending 真人边界 |
| [N23-E4 独立单文件试玩 Web 审计](docs/119-n23-e4-independent-playable-web-audit.md) | 当前工程到自包含离线 HTML、确定性产物、双路线可执行证据与正式 Build 边界 |
| [N23-E5 五分钟内容审计](docs/120-n23-e5-five-minute-content-audit.md) | 五分钟内容量模型、两条 300 秒以上路线、无 Wait 灌水与产品入口 |
| [N23 双参与者产品验收执行包](docs/121-n23-product-acceptance-execution-kit.md) | 两名非实现者、编辑器/独立 HTML 双路线、Severity 与哈希证据门 |
| [N23-E7 一键验收启动器审计](docs/122-n23-e7-acceptance-launcher-audit.md) | Windows 双击启动、锁定依赖、生产构建、固定本地 origin 与真实 HTTP 烟测 |
| [N30-E1 Project Compiler 最小内核审计](docs/123-n30-e1-project-compiler-audit.md) | 正式 portable Compiler、Runtime IR v1、Source Map/Catalog、结构诊断、确定性 Golden Hash 与 N31 阻断 |
| [N30-E2 Project Compiler 工程退出审计](docs/124-n30-e2-compiler-completion-audit.md) | 语句级 CFG/SCC、场景增量缓存、完整 Catalog、Debug/Release、发布输入和 N30 工程退出边界 |
| [N30 退出与真人门交接审计](docs/125-n30-exit-human-gate-handoff-audit.md) | N30 远端退出证据、N21/N23 验收就绪复验、N31 阻断与解锁顺序 |
| [N31-E1 正式 Runtime 最小内核审计](docs/126-n31-e1-runtime-kernel-audit.md) | Compiler IR 消费、版本化 State、确定控制流、停点事件、受限例外与后续缺口 |
| [N31-E2 Runtime 确定状态基础审计](docs/127-n31-e2-runtime-deterministic-state-audit.md) | canonical State Hash、确定 PRNG、Scene/Audio/Meta State、Node/真实 Web Worker 固定向量 |
| [N31-E3 Runtime Effect/Barrier 审计](docs/128-n31-e3-runtime-effect-barrier-audit.md) | Effect Intent、awaited/detached、completion/cancel receipt、Barrier 批准、Node/真实 Web Worker 向量 |
| [N31-E4 Runtime Save/Load 审计](docs/129-n31-e4-runtime-save-load-audit.md) | canonical Save、版本/Build/State Hash 拒绝、pending Effect 无副作用恢复、Node/真实 Web Worker 向量 |
| [N31-E5 Runtime History 审计](docs/130-n31-e5-runtime-history-audit.md) | canonical checkpoint/entry、Back/Forward、原子分支截断、tombstone、Barrier 阻断与诚实持久化边界 |
| [N31-E6 Runtime Scheduler 审计](docs/131-n31-e6-runtime-scheduler-audit.md) | Normal/Auto/Skip Read/Skip All/Instant、预算让步、停止边界与跨 Worker Golden |
| [N31-E7 正式 Runtime Generated Corpus 审计](docs/132-n31-e7-runtime-generated-corpus-audit.md) | 10,000 seeds、20,000 次重放、七类场景、0 failures 与 Node/真实 Worker 同摘要 |
| [N31-E8 Runtime Source Map 诊断审计](docs/133-n31-e8-runtime-source-map-diagnostics-audit.md) | fail-closed Source Map、Diagnostic → Statement ID/Index 与跨 Worker 固定向量 |
| [N31-E9 Runtime Engineering 出口审计](docs/134-n31-e9-runtime-engineering-exit-audit.md) | VM-01–VM-15 逐项矩阵、出口未通过判定，以及 E10–E14 修复顺序 |
| [N31-E10 正式 VM Parity 审计](docs/135-n31-e10-formal-vm-parity-audit.md) | VM-02/03/07/08/12/15 正式向量、Story Outcome Hash、History reconciliation 与真实 Worker Golden |
| [当前开发情况综合审计（2026-08-16）](docs/136-current-development-audit-2026-08-16.md) | 当前真实代码、可运行闭环、需求门、正式引擎缺口、GitHub 集成风险与 E11–E14 严格顺序 |
| [CL-04 Narrative VM 语义核 Spike 01 审计](docs/68-cl04-vm-kernel-spike-01.md) | 六个纯 Opcode、精确 IR/State、canonical SHA-256、VM-01 Golden、证据包与诚实缺口 |
| [CL-04 Narrative VM 调用、随机与逻辑等待 Spike 02 审计](docs/69-cl04-vm-kernel-spike-02.md) | call/return、64 层调用栈、xorshift32、逻辑 tick、VM-02/03 Golden 与恢复边界 |
| [CL-04 Narrative VM Choice 与外部输入 Spike 03 审计](docs/70-cl04-vm-choice-input-spike-03.md) | 显式 execution、确定请求 token、严格输入匹配、幂等 receipt、恢复校验与 Save/History 顺序 |
| [CL-04 Narrative VM History、Back/Forward 与 Fork Spike 04 审计](docs/71-cl04-vm-history-spike-04.md) | 独立 Runtime Session、完整边界 checkpoint、VM-04/05、原子分叉、输入 tombstone 与诚实限制 |
| [CL-04 Narrative VM Effect、取消与 Barrier Spike 05 审计](docs/72-cl04-vm-effect-barrier-spike-05.md) | 确定 Effect token/hash、严格完成与 scope 取消、pure/reversible ledger、Barrier 许可和 Back 阻断 |
| [CL-04 Narrative VM Runtime Save Spike 06 审计](docs/73-cl04-vm-runtime-save-spike-06.md) | canonical Save envelope、VM-11/12、完整性、版本/Build/Opcode 拒绝、pending Effect rehydrate 与诚实限制 |
| [CL-04 Narrative VM Skip / Auto Spike 07 审计](docs/74-cl04-vm-skip-auto-spike-07.md) | Normal/Auto、5–40/Instant、Skip Read/All、Hold/Toggle、停止边界、VM-09/10 固定 Hash 与诚实限制 |
| [CL-04 Narrative VM Meta Progress Spike 08 审计](docs/75-cl04-vm-meta-progress-spike-08.md) | 已读/CG/结局只增集合、独立 Hash、内容寻址 Save 引用、Back/Load 不回退与 VM-13 |
| [CL-04 Narrative VM 生成属性语料 Spike 09 审计](docs/76-cl04-vm-generated-properties-spike-09.md) | VM-14/15、10k 固定生成序列、批处理上限、剧情结果 Hash 与诚实性能边界 |
| [CL-04 Narrative VM Web Worker 一致性 Spike 10 审计](docs/77-cl04-vm-web-worker-conformance-spike-10.md) | 可移植 Corpus/Trace、Node Golden、真实模块 Worker、12 条逐记录 Hash 零差异与诚实宿主边界 |
| [CL-04 Narrative VM History / Scheduler / Save 一致性 Spike 11 审计](docs/78-cl04-vm-history-save-conformance-spike-11.md) | 16 条跨宿主工作流记录、损坏 Save 拒绝、Load 后 Back/Forward 与调度模式最终一致 |
| [调研来源](docs/sources.md) | 官方文档、源码仓库、演示与社区反馈 |

## 开发启动门槛

S0 的可抛弃代码原型已获批准，用于完成下列证据；以下条件全部满足后，才允许把候选方案冻结为 M1 正式工程：

当前执行顺序以[《游戏引擎产品落地开发计划》](docs/89-engine-product-delivery-plan.md)为准，功能状态以[《M1 需求与验收追踪矩阵》](docs/90-m1-requirement-traceability.md)为准。《S0 收口与方向纠偏审计》和 CL-01–CL-12 继续保留为技术证据，但不再要求先关闭全部平台风险才开始产品纵向开发。

- 产品定位和首要用户已确认；
- P0 范围已冻结；
- 工程格式与脚本语义完成评审；
- 程序模块边界、核心契约、失败语义与工程不变量完成评审；
- 工程审计制度、风险分级、证据归档和发布职责完成评审；
- Windows、Android、Web 的最小技术验证方案已批准；
- 原型完成至少 5 名目标用户的任务测试；
- 里程碑 M1 的验收标准、排除项和时间预算已确认；
- 用户明确发出“开始开发”的指令。
## 文档约定

- “编辑器”指创作者使用的应用。
- “运行时”指最终游戏中解释剧情、保存状态和渲染演出的组件。
- “工程”指可继续编辑的源项目。
- “发布包”指面向玩家的目标平台产物；M1 仅指 Web/Windows/Android，iOS 属于未排期愿景。
- 功能优先级采用 P0（M1 正式首发必需）、P1（首发后的规模化生产增强）、P2（生态扩展）。
