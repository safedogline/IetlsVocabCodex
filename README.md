# 词灵图鉴 · Vocab Codex

把 **3674 个雅思词**做成 100bcards 式的抽卡图鉴：22 个主题卡包、五档稀有度、
每个义项一张卡面、纯程序化生成的「博物馆图鉴版画」插画。
既是网页版小游戏，也能装进一个透明无边框的桌面小窗。

![首页](docs/screenshots/game-home.png)

金色古典卡牌徽标，卡面里嵌一只**金色眼睛** —— 同一份 `cards/mark.svg` 栅格化成 exe 图标、窗口图标与 favicon：

![图标](docs/screenshots/logo-sheet.png)

## 怎么玩

**桌面小窗（推荐）**：双击 `词灵图鉴.exe` —— **单文件、绿色版**，卡面、图标、听力音频
全部内联在这个 exe 里，放到任何目录（桌面、U 盘）双击就能玩，不需要旁边的 `cards/` 文件夹，
也不需要装 Node.js 或 WebView2 SDK（Windows 10/11 自带的 WebView2 Runtime 即可）。
**exe 只是一个壳**：界面就是网页版本体，窗口手动拉宽拉窄，内容连续缩放适配。

窗口透明、无边框，拖顶栏移动，拖边框改大小；双击顶栏 / `F11` / `Alt+Enter` 最大化；
`Aa` 里可调字号（85–150%）、三套皮肤，以及**窗口背景不透明度 5%–100%**（只让窗口底色透出桌面，卡片、按钮、弹窗面板始终不透明）。
任务栏与窗口图标是「金色古典卡牌 + 金色眼睛」徽标（`cards/mark.svg` 与 `tools/raster-icon.ps1` 同一套坐标，后者栅格化 7 档 PNG，`tools/build-ico.js` 打成 ICO，`tools/logo-sheet.ps1` 出对比样张）。

**网页版**：需要 Node.js。透明度与自定义键位是 exe 专属能力（浏览器无边框/全局热键都做不到，也避免键位注入风险），网页版不显示这两项。

```bash
node tools/serve-cards.js        # 默认 http://127.0.0.1:38888/
```

## 抽卡

| 卡包 | 张数 | 价格 | 解锁 |
| --- | --- | --- | --- |
| 22 个主题包 | 3 | 48 墨滴（十连 420） | 按主题，LV.1–9 |
| 精选包 | 5 | 220 墨滴 | LV.1 |
| 星光包 | 10 | 600 墨滴 / 星光券 | LV.12 |

- 稀有度：**N** 常见 / **R** 稀有 / **SR** 超稀有 / **SSR** 极稀有（金色卡）/ **UR** 至臻（彩色卡）。
- **稀有度按词义的「积极向上 / 正能量」程度重排**（`tools/_positivity.js` 对 8000 条中文释义做情感加权打分）：
  越正面、越向上越高档（`triumph` `thrive` `flourish` `gratitude` 在 UR 顶，`pain` `massacre` `plague` 在 N 底）。
- 五档占比 **UR 1% / SSR 5% / SR 10% / R 30% / N 54%**（3674 张 → 37 / 184 / 367 / 1102 / 1984）；
  每个卡包按卡数等比例摊分，同尺寸的包各档张数基本一致（22 包：UR 1–4 张、SSR 3–21 张……），
  且**每个卡包至少一张 UR**，包内按分数从高到低依次落 UR→SSR→SR→R→N（`tools/_apply_rarity2.js`）。
- 卡面设计参考 100bcards：**UR = 彩色卡**（彩虹描边 + 七彩光纹 + 多色星屑，主题色相拉开），
  **SSR = 金色卡**（金纸底 + 斜向金箔菱纹 + 金色双框 + 金屑）。
- 保底：10 抽必出 SR，70 抽必出 SSR；主题包 UR 0.2%、精选包 2%、星光包 1%（无尽包 0.5%）。
  选包页有两条**保底进度条**（SR / SSR），实时显示「还差几抽」。
- 重复卡自动熔炼成墨滴，同时提升该词熟练度（最高 5 星）。
- 开包是一张一张看的：点卡片或按空格进下一张，SR 以上进场自带光晕粒子；
  一个词有多个义项时，一张卡只占一屏，滚轮 / ←→ / 滑动翻同一词的其它义项。
- **滑动是连续**的，不管这个词有几个义项：手机上一路往左滑，滑到最后一张义项还在往前滑，就直接进下一个词；
  往回滑到第一张还在往回滑，就退回上一个词（落在它的最后一个义项）。单义词左右滑直接换词，
  所以手机上可以「一直划、一直学」，不用点卡片。
- 抽卡按钮从左到右是**上一张 · 全开 · 下一张**（无尽模式是**结束 · 上一张 · 下一张**），同一档普通按钮样式。

### 开包特效（撕包 / 出货仪式 / 音效）

参考 100bcards 的开包手感做的，全部本地生成，离线可用（`cards/fx.js`）：

- **撕包**：卡包上有锯齿封口和 9 根卡纸纤维。**按住卡包从左往右拖**，上半片向右上掀起（平移 + 倾斜 + 剪切随拖动线性增大），
  封口透出金色光，纤维拉长；拖过 55% 松手即撕开——纸屑飞散、包体下落、卡牌从卡背翻开。拖不够松手会回弹。
  不想拖也行：直接点卡包或按开包按钮，同样补播撕包动画。
- **卡背 → 翻牌**：每张卡先露卡背（深色菱纹 + 金色徽记），再 3D 翻到正面；每翻一张播一次翻牌声，稀有度越高音越亮。
- **出货仪式**：SR 以上翻面瞬间，全屏闪光 + 旋转光柱（SSR 金色、UR 七彩）+ 稀有度横幅（「SSR 珍稀」「UR 至臻」）+ 光尘；
  UR 额外撒彩纸 + 屏幕震动 + 提示。
- **音效**：全部用 WebAudio 现场合成（撕纸噪声、撕开封条的低频、翻牌、出货和弦），不打包任何音频文件。
  设置里可关（「开包音效」）。
- 尊重系统「减少动态效果」：该开时自动降级，不闪不震。

![开包](docs/screenshots/game-reveal.png)
![收获](docs/screenshots/game-summary.png)

### 无尽模式
- 无尽模式就是「一串到底」：没有轮次、没有收获页，抽完一批自动接着往下抽（左上角只显示「无尽 · 第几张 / 共几张」），按钮只有「结束 / 上一张 / 下一张」。

- 首页第一个格子（或按 `E`）进入，**24 个卡包随便挑**：22 个主题包 + 精选 + 星光，忽略等级锁。
- 不花墨滴、不花开包券，也**不计经验、不算成就、不涨开包次数**；抽到的卡照常进图鉴，
  重复卡不返墨滴，只说一句「熔炼」。
- 适合先摸清 22 个主题长什么样，再决定把墨滴花在哪。

## 挑战（证明你掌握了）

首页 `挑战` 与 首页 / 图鉴 / 成就 同级。选一个卡包激活，就把这个包里的词**从头到尾过一遍**：

- 题型：给英文单词，选它的中文义项（选项是该词全部义项 + 同主题干扰义），连对 **3 次**算掌握。
- 答错清零，继续答到连对为止；掌握过的词不再出题（剩余数 = 总数 − 已掌握）。
- 掌握一个词，图鉴里对应卡牌四周亮起**金色光晕**；顶部显示总进度与激活包进度。
- 全部掌握即通关该包，可以换包继续。
- 设计分工很明确：抽卡负责「开心 + 粗看词义与画面」，挑战负责「证明我记住了」的成就感。
- 存档里只记掌握的卡 id（`cards/game.js` 的 `chalPassed`），服务端不存任何进度。
- 挑战也统计**累计答对题数、单次最高连对、通关包数、零失误通关**，直接喂给成就系统。

## 成就与徽章墙

**46 枚成就**分四条线，每条线都有独立的小正方形徽章图（`cards/ach-art.js`，运行时拼 SVG，零位图）：

| 线 | 例子 | 徽章 |
|---|---|---|
| 开卷收藏 | 初次开卷 → 千词斩 → 整座词山（3674 张全收） | 卡牌 / 书堆 / 羽毛笔 / 王冠 |
| 稀有度 | 第一缕金 → 金线满架 → 首位词王 → 词王册（50 张 UR） | 星芒 / 宝石 / 眼 / 王冠 |
| 挑战答题 | 初次破题 → 两百题 → 千题之光 | 靶心 / 奖章 / 盾 |
| 挑战掌握 | 首个掌握 → 掌握三百；连对十/二十/三十/五十；首包 / 三包 / 五包通关；零失误；九成准头 | 嫩芽 / 火苗 / 月桂 / 罗盘 / 钻石 |

- 徽章是 64×64 的方形闪卡：暖色渐变底 + 光晕 + 高光斜纹 + 正向符号（太阳、星、王冠、奖杯、火箭、嫩芽、火苗、罗盘、月桂……）。
- 未解锁显示灰阶版本，解锁后彩色并加盖金色 ✓ 印；成就页顶部有 `已解锁 N / 46`。
- 解锁瞬间加墨滴并弹提示；全部判定都在本地（`checkAchievements()`），不联网。


## 一义一卡

3674 个词按中文释义拆成 **7998 个义项**（最多 7 个），每个义项单独配图标：

- 卡面只写这一张卡的义项，图就是它的象形解释（`guarantee` 🤝、`deteriorate` 📉、`mitigate` 🧊）
- 卡面文字会自己让位：卡小或字号调大时，插画先压到 55%，还不够就按 5% 步进缩字号（最低 50%），
  再藏起音标，最后才三行截断加省略号 —— 优先把字显示完整
- 中文释义居中；可在设置里打开**卡面例句**（小一号字，跟着当前义项换）
- 详情弹窗里可以左右切换义项，图、释义、例句一起换
- 图鉴里一个词一格，用首个义项的图，角上标「N 义」

![义项切换](docs/screenshots/game-senses.png)

## 卡面怎么画

零位图、零外链：所有卡面是运行时拼出来的 SVG。

- 纸底 → 拱形窗 → 深色渐变天 → 暖色日轮 + 半调网点 → 奶油地台 →
  纸色光晕 + 主图标 → 暗角 → 画框双线 + 稀有度圆章/角标
- 22 套主题四色（`topics[i].pal`），插画随机数由词的哈希决定，同一个词永远同一张画
- 图标是 **1083 个 OpenMoji 黑白线描 symbol**，内联进 `cards/icons.js`（1.6 MB），
  用 `currentColor` 上色，任何主题下都能直接复用

![图鉴](docs/screenshots/game-binder.png)
![成就](docs/screenshots/game-trophy.png)

### 插画重绘工作流（图必须等于义项）

几千张卡面靠机器批量、靠人把关。工具链：

```bash
node tools/art-sheet.js 0        # 生成一个主题的待画清单 tools/art/sheet-00.tsv
node tools/art-sheet.js all      # 22 个主题全出（每行：卡 id / 主题 / 词 / 义项号 / 义项中文 / 现图标 / 英文注解 / 百科定义）
node tools/baike.js 封建主义     # 查百科（百度百科 abstract → wapbaike → Bing），带缓存与限速
```

- 填好的行写进 `tools/senses-override.tsv`（`word ⇥ 义项号 ⇥ 义项中文 ⇥ emoji ⇥ 场景叙事`），
  由 `tools/build-senses.js` 应用（会报漂移/无法映射），再 `tools/build-icons.js` 把新 emoji 补进 sprite。
- 抽象词先查百科拿定义，再决定画什么：`feudalism` → 封建主义（领主—封臣—采邑）与封建制度（层层分封）各画一张，而不是同一张图糊两遍。
- `tools/audit/` 是审校留档：每 1000 行一份 BAD 清单（词 + 释义 + 现图标 → 建议图标 + 理由）。

### 例句：一义一句（全库已覆盖）

`tools/examples.tsv`（`word ⇥ 义项号 ⇥ 英文 ⇥ 中文`）由 `tools/build-examples.js` 校验后生成
`cards/examples.js`：句子必须真的用到这个词（含 -s/-es/-ies/-ed/-ing/-ly/-er/-est 变形）、
义项号不越界、长度与中文都要合规。

一个词有几个意思就写几个不同场景的句子，不做一词一句套所有义项。例如：

- `perennial` 1/3 多年生植物 · 2/3 长期的（a perennial problem）· 3/3 持久的（perennial appeal）
- `blade` 1/3 刀刃（skin the deer）· 2/3 刀锋（割纸）· 3/3 螺旋桨叶片（着陆时弯曲）
- `career` 1/3 职业 · 2/3 事业 · 3/3 职业生涯

批量生产流水线（本次把 8000 个义项全部补齐）：

1. `node tools/_exgen/make-chunks.js` —— 把「还没有自己例句的义项」按 55 行一片切成
   `tools/_exgen/chunks/part-NNN.tsv`（列＝词 / 义项号 / 义项 / 同词全部义项 / 主题），共 132 片。
2. 每个分片交给一个写作代理，产出 `tools/_exgen/out/part-NNN.tsv`（4 列，顺序一致）。
3. `node tools/_exgen/merge.js` 先干跑校验（行数、字段、原词出现、重复句），通过后加 `--write` 合并进 `tools/examples.tsv`。
4. `node tools/build-examples.js` 重建 `cards/examples.js`，再 `node tools/embed-assets.js` + `cargo build` 打进 exe。

当前覆盖：8000 / 8000 个义项各有自己的句子（同一词内 0 条重复句），合并校验 7125 条一次通过，
剩余 11 处因同形词（见下）由人工补齐。

已知限制：`data.js` 里有 43 个**大小写不同但小写相同**的同形词（`core` 中心 vs 果核、`pole` 极点 vs 杆、
`spring` 春天 vs 弹簧…）。`window.CARD_SENSES` / `window.CARD_EXAMPLES` 目前按小写词建键，
所以这类词的多张卡会共用同一份义项表。要彻底修需要把这两个表改成按卡片 id（`c.i`）建键，
并同步改 `cards/game.js`、`cards/_sheet.js`、`tools/art-sheet.js`、`tools/build-examples.js`。

![例句](docs/screenshots/game-example.png)

## 放到公网 / 存档 / 安全

- `node tools/serve-cards.js` 默认监听 `0.0.0.0:38888`，局域网可直接访问；公网需放行防火墙 + 安全组/端口映射，详见 `cards/README.md`。
- 存档只在用户浏览器 `localStorage`，服务器不存进度；跨设备用设置里的「存档码」导入导出。
- 公网硬化已做：CSP（`default-src 'self'`，禁 object/base/form-action，`img/media` 只放 self/data/blob）、
  `referrer no-referrer`、存档解码上限 512 KB、存档字段白名单（成就 id 按 `ACH` 表校验、未知卡 id 丢弃）、
  存档码走 `decodeURIComponent + atob + UTF-8` 且异常全部吞掉 —— 坏存档不炸页面，也不写脏数据。
- 2026-12 渗透测试整改（报告见 [`docs/security-hardening.md`](docs/security-hardening.md)）：
  符号链接逃逸（`realpath` 二次校验）、慢速攻击（`headersTimeout`/`requestTimeout`/`connectionsCheckingInterval`）、
  按 IP 限速（`RATE_MAX`/`RATE_WINDOW_MS`，超限 429）、请求路径不再回显、`url.parse` 换手工解析、
  可选 `ALLOWED_HOSTS` 防 DNS rebinding、exe 内置端口只放行 `cards/` 与静态类型白名单 + 本机 Host 校验。
  复测脚本：`node tools/_pentest.js`（27 个用例：遍历/回溯/ADS/NUL/写方法/XSS/编码畸变）。

## 桌面壳

`float-rs/` 是一个 Rust + wry（WebView2）小窗，只负责壳，界面就是网页版：

- 义项字数不定：卡面先按比例给字号，塞不下时逐级缩字（最多缩到 60%），缩到下限仍放不下才退回 3 行截断并带省略号 —— 不会出现半截字。
- 顶栏放不下时自动让位：先收起「词灵图鉴」四个字只留金色徽标，再窄就收起墨滴与开包券，最窄时连 LV 标识一起收起 —— 任何宽度都不会出现文字被裁掉一半的穿模
- 透明 / 无边框 / 白板阴影关掉，靠 DirectComposition 合成
- 顶栏拖拽、`– □ ×` 三键、置顶、窗口位置尺寸记忆；开包 / 卡片详情 / 设置这些全屏层打开时，
  弹层顶部有一条抓手，照样能拖；也可以按住 `Alt` 用左键在任意位置拖（不打断卡片点击与横滑）
- 8 个全局热键（窗口失焦也生效）：`Ctrl+Alt+W` 抽卡、`B` 图鉴、`T` 成就、
  `H` 首页、`=` / `-` 字号、`K` 换肤、`P` 置顶
- 滚动条跟着皮肤走：细、无轨道底、圆角滑块，夜馆金 / 雪白钢蓝 / 米纸赭石，hover 变亮。
- 页面内 `Aa` 设置：字号 85%–150%、三套皮肤；**键位自定义**（点一下按钮再按键，支持方向键与组合键；网页版不显示）
- 窗口背景透明度：5%–100%（默认 86%），滑杆实时生效并记住；只有窗口底色透明，卡片纸面、按钮、弹窗面板保持不透明；
  顶栏、开包遮罩、弹窗遮罩也跟随同一滑杆。越透明会带一点点**霜面提亮**（`--frost`），深色桌面上才看得出玻璃感。网页版里这一项不生效。
- 墨滴数量可在设置里直接改（0–99999），旁边有 `+100` / `+1000` / `归零`；改完立刻写进存档，只改货币、不会替你解锁没抽到的卡。

```bash
cd float-rs
cargo build --release --offline      # 产物 target/release/float-card.exe（已含图标资源）

node ../tools/embed-assets.js         # 刷新内联资源清单 src/assets.rs（cards + 音频）
node ../tools/build-ico.js            # 由 cards/icons/mark-*.png 重打 ICO
```

![小窗](docs/screenshots/shell-home.png)
![设置](docs/screenshots/shell-settings.png)

![最大化](docs/screenshots/shell-maximized.png)

![验证](docs/screenshots/shell-reveal.png)

### 单文件运行验证

从空目录（旁边没有 `cards/`）双击 `词灵图鉴.exe`，页面、图标、音频全部从 exe 内部读：

![独立运行](docs/screenshots/shell-standalone.png)

## 目录

```
cards/        游戏本体（index.html / game.js / fx.js 开包特效与音效 / art.js / data.js / senses.js / examples.js / icons.js / mark.svg）
float-rs/     透明桌面壳（Rust + wry + DirectComposition；src/assets.rs 是内联资源清单）
tools/        数据管线：词库→卡片、义项拆分、图标映射与审计、例句、百科查询、插画工作表、内联打包、图标栅格化、静态服务器
ielts/        词库与听力音频（数据源；运行时不需要，已内联进 exe）
docs/         截图
词灵图鉴.exe  预编译的游戏壳 —— 单文件，双击即玩
```

> `cards/` 与 `ielts/` 只有在用网页版或重新构建 exe 时才需要；
> 单独把 `词灵图鉴.exe` 拷到别的电脑也能完整运行（3674 张卡 + 1083 个图标 + 179 段听力音频都在里面）。

## 重新生成数据

```bash
node tools/build-cards-data.js   # 词库 → cards/data.js（稀有度、主题、例句、音标）
node tools/build-senses.js       # 拆分义项 → cards/senses.js（应用 senses-override.tsv）
node tools/build-examples.js     # 例句表 → cards/examples.js
node tools/build-icons.js        # 图标词表 → cards/icons.js（从 unpkg 拉 OpenMoji SVG）
node tools/art-sheet.js all      # 出插画工作表 tools/art/sheet-*.tsv
```

图标词表在 `tools/icons/*.tsv`（逐词）与 `tools/senses.tsv`（逐义项），
`node tools/collide.js` 查同一图标被多少词复用，`node tools/probe-topics.js` 查某主题漏配。

## 说明

- 图标来自 [OpenMoji](https://openmoji.org/)（CC BY-SA 4.0），黑白线描版。
- 词库、例句、听力音频仅用于个人学习，请勿再分发。
- 桌面壳和网页版各存各的进度（不同 origin 的 localStorage 不共享）；exe 额外有一条「浏览器存档同源」说明，见设置页。

## 分发：用户下载后怎么不被 SmartScreen 拦

打包好的压缩包在 `release/wordcodex-<版本>-win64.zip`（内含 exe、`使用说明.txt`、`SHA256.txt`），重新打包：

```powershell
powershell -NoProfile -File tools/make-release.ps1 -Version 2026.12.08
```

**根因**：exe 没有代码签名证书，从网上下载后会带上「来自 Internet」标记（MOTW），Windows Defender SmartScreen 就弹「Windows 已保护你的电脑」。这不是误报病毒，是「未知发布者」策略。

**给用户的解法（不用证书）**：右键 zip → 属性 → 勾选「解除锁定」→ 再解压运行；已经解压的话单独对 exe 右键属性解除锁定，或

```powershell
Unblock-File '.\词灵图鉴.exe'
```

解出来的文件不带 MOTW，就不会再弹提示。

**彻底解法（需要证书）**：

| 方案 | 费用 | 效果 |
| --- | --- | --- |
| OV 代码签名证书 | 约 200–400 美元/年 | 签名后仍可能提示，下载量攒够信誉才逐渐消失 |
| EV 代码签名证书 | 约 300–600 美元/年（硬件令牌 / 云 HSM） | 签名即被信任，提示立即消失 |
| Azure Trusted Signing | 约 10 美元/月（需 3 年企业历史） | EV 级，云签名 |
| SignPath.io 开源计划 | 免费（开源项目） | 真实证书签名，信誉逐步积累 |

拿到证书后：

```powershell
# pfx 文件
powershell -NoProfile -File tools/sign-exe.ps1 -Pfx C:\path\codesign.pfx -Password 你的密码
# 或证书已装进证书存储（EV 令牌常见）
powershell -NoProfile -File tools/sign-exe.ps1 -Subject "CN=你的公司名"
```

签名脚本用 SHA256 + RFC3161 时间戳，签完自动校验 `Get-AuthenticodeSignature` 必须为 `Valid`。

另外：如果 Defender 是把它当病毒误杀（不是 SmartScreen 提示框），可以去 <https://www.microsoft.com/en-us/wdsi/filesubmission> 提交误报，通常 1–3 天解除。