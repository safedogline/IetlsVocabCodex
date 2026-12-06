# VocabLearn

一个自己用的雅思背单词工具。数据全在本地，不联网也能学。

做它的起因很简单：市面上的背单词 App 词库改不了、进度带不走、还得登录。干脆自己写一个——词书想换就换，数据在自己硬盘里，关掉网络照样背。

## 能干什么

- **按词书和主题背**：3674 词的雅思真经，22 个主题随便挑，也能从任意一个词开始
- **复习不靠碰运气**：按遗忘曲线排期，到期的词自动进队列
- **四种练法**：选择题、拼写、听音选义、自评（认识 / 模糊 / 不认识）
- **卡片信息足**：音标、发音、释义、例句、词组搭配、构词拆分、音节划分
- **词典随时查**：按单词、中文或例句搜索
- **自己的词库**：CSV / TSV / JSON 随便导
- **数据归你**：一键导出 JSON 备份，换电脑不丢
- **窗口大小随意**：从 1440 宽到 350 宽的窄条都能用
- **词灵图鉴**：3674 个词各是一张卡（多义词一义一卡，共 7998 张卡面），卡面主图就是该义项的象形图标（1083 个 OpenMoji 线性图标），22 个主题卡包、五档稀有度、逐张开包和图鉴收集，见 `cards/`

## 界面

### 首页

今天背了多少、还剩多少、当前这本书的进度，一眼看完。中间那栏「选择学习起点」可以指定从第几个词、哪个主题开始——不想从头背的时候很有用。

![首页](docs/screenshots/desktop-study.png)

### 学习卡片

点「开始学习」进入。卡片正面只有单词和音标，先自己想意思；想不起来按「看答案」。答完展开例句、词组搭配、构词分析和笔记。右下角的按钮跟着状态变，也可以直接用方向键：`←` 不认识、`↓` 模糊、`→` 认识 / 下一词。

词书浏览、词典、复习队列、随身听、听力这几个页面就不一一贴图了，装上自己点两下就明白。

### 窄窗口

拖到 350×450 也不会散架。侧栏自动收成一条图标带，四个选项统一高度，长释义自己换行。

![350×450 窄窗口](docs/screenshots/compact-study-350x450.png)

## 跑起来

最少只要一个静态文件服务器。

### 有 Node.js（推荐）

```bash
sudo apt update
sudo apt install -y nodejs npm     # 需要 Node 18+
```

然后：

```bash
./VocabLearn --start
```

第一次跑会由 `npx` 自动把 `http-server` 拉下来，不用手动装。想提前装好也行：

```bash
sudo npm install -g http-server
```

### 只有 Python

一行就够，啥都不用装：

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

然后打开 `http://127.0.0.1:4173`。

### 想要原生窗口（可选）

`desktop-rs/` 里是 Rust + WebView 的桌面壳，多一个本地窗口和 SQLite 存储。透明窗口的实现在这一层（见下面「透明窗口是怎么做的」）。需要先装 Rust：

```bash
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh
source "$HOME/.cargo/env"
```

Linux 还得补上窗口相关的库：

```bash
sudo apt install -y build-essential pkg-config \
  libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev
```

然后编译（Windows 还需要 WebView2 运行时，Win11 自带）：

```bash
cd desktop-rs && cargo build --release
```

产物在 `desktop-rs/target/release/`。

仓库根目录的 `IELTS词汇.exe` 是作者用同一份源码预编译的版本，方便免装 Rust 直接用；
其余二进制（`*.exe`、`*.msi`、`*.AppImage`）都在 `.gitignore` 里，不会提交。

## 桌面窗口

桌面版没有系统标题栏，所以窗口顶部有一条 30 px 高的自绘按钮条：左边是 `⠿` 拖动区和 `📌` 置顶按钮，右边是 `–` `□` `×` 三个按钮。
按钮条只在桌面壳里出现（页面检测到 `window.ipc` 才加 `body[data-native]`），浏览器打开时完全不占位；拖动区和图钉平时是淡的，鼠标移上去才显形。

`📌` 是窗口置顶：点一下固定在其他窗口之上，再点一下取消。置顶时图钉会一直亮着并轻微倾斜，因为它是唯一的解除入口，不能藏起来；
同时窗口会从任务栏和 Alt+Tab 列表里隐去并放弃抢焦点（`WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE`），置顶状态会被记住，下次打开仍然置顶。
万一页面里的按钮被别的窗口挡住，重新启动程序就会恢复置顶，也可以在「设置 → 窗口操作」里取消。
不想用鼠标时，按住 `Alt` 拖动页面任意位置也能移动窗口；在「设置 → 窗口操作」里同样能最小化、最大化和关闭。
窄窗口（≤640 px）下按钮条仍然覆盖在顶部，所以侧栏会整体下移 30 px，导航图标不会被按钮条压住。
关闭窗口时会记住大小和位置，下次打开原样恢复；如果记住的位置已经不在任何显示器上（比如拔掉外接显示器），会自动移回主屏幕并写日志。

### 透明窗口是怎么做的

四层配合，缺一不可：

1. **CSS 分层半透明**：`body[data-glass="on"]` 用 `color-mix(in srgb, var(--bg) var(--glass-alpha), transparent)` 把底色按透明度混成半透明，卡片、侧栏再各自叠一层。`--glass-alpha` 由设置里的滑块驱动。
2. **窗口不绘制任何东西**：`.with_no_redirection_bitmap(true)` 去掉窗口的重定向位图（`WS_EX_NOREDIRECTIONBITMAP`），桌面于是能直接透过来。
3. **不能用 DWM**：WebView2 会渲染进自己那个不透明的子窗口，`DwmEnableBlurBehindWindow` 之类的系统毛玻璃永远看不到网页内容——历史上的三次尝试都返回 `S_OK` 但毫无效果。
4. **DirectComposition 托管**：`desktop-rs/vendor/` 里有一份改过的 wry，用 `CreateCoreWebView2CompositionController` 把网页托管到一个 `IDCompositionVisual` 上，窗口在 Win32 消息里接收输入再转交给它。改动的核心在 `src/webview2/composition.rs`，`mod.rs` 里把它接上。

所以 `desktop-rs/vendor/wry-*` 这个目录必须留在仓库里，也不能换成 crates.io 上的 wry：上游至今没有 composition 支持。
vendor 里只保留了编译要用的东西——`Cargo.toml`、`build.rs`、`src/`、许可证和 `.cargo/config.toml`；
上游的文档、示例、CI 配置、基准测试和 CHANGELOG 都删掉了，那是原项目的东西，跟这个应用无关。要对照上游实现请去看 crates.io 上的 `wry 0.55.1`。

## 词灵图鉴 · 桌面壳

根目录的 `词灵小窗.exe` 是一个**壳**：没有自己的界面代码，它只做五件事——无边框透明窗、
拖动、置顶/最小化/关闭、8 个全局热键、窗口尺寸记忆——然后把 `cards/index.html`（网页版《词灵图鉴》）
装进去。所以你在浏览器里看到的抽卡、开包、图鉴、成就，窗口里一模一样，不会出现两套功能各自漂移。

窗口默认 420 × 720，最小 320 × 420。**拖边框就能改大小**，内容会跟着连续重排：

| 窗口宽度 | 布局 |
| --- | --- |
| ≥ 1120 px | 桌面版：卡包货架多列，图鉴 6 列，底部标签栏悬浮 |
| 900 – 1120 px | 收紧外边距，卡包货架列数减少 |
| 760 – 900 px | 单列首页，卡包货架 4–5 列 |
| < 760 px | 手机版：标签栏变整宽底栏，首页隐藏大标题插画，卡包货架 3–4 列 |
| < 430 px | 更紧凑：状态栏去掉进度条，卡片网格 3 列 |

断点之外字号也是连续的：`cards/styles.css` 用 `rem` + `--ui` 缩放因子，卡面内部用容器查询单位
（`cqw`/`cqmin`）跟着卡宽走，所以任何中间尺寸都不会出现文字重叠、挤压或截断——320 × 420 到全屏
都实测过没有横向滚动条，最小可见文字 12 px。

**字号和皮肤在页面里调**：右上角 `Aa` 打开「显示设置」。

- 字号 `85% – 150%`，每次 `5%`，只放大文字和按钮（卡面插画按卡宽等比缩放，不受影响）。
- 皮肤三套：夜馆（默认深色）、雪白、米纸。只换页面配色，卡面永远是那张纸色版画。
- 两项都记在 `localStorage['ielts-cards-ui']`，下次打开还是它。

**快捷键也能自己改**：「显示设置 → 快捷键」里每一行都能点「录制」，然后直接按你想用的键——
单个字母、数字、方向键（`←→↑↓`）或 `Ctrl` / `Alt` / `Shift` 组合都认；按 `Esc` 取消录制，
底部「恢复」回到默认。改完存 `localStorage['ielts-cards-keys']`。默认：`空格`/`→` 下一张、`←` 上一张、
`Shift+→`/`Shift+←` 切义项、`D` 抽卡、`B` 图鉴、`T` 成就、`H` 首页、`K` 皮肤、`+`/`-` 字号、`,` 设置。

开包和查看卡片都是**一个义项一张卡**：多义词进来会一张一张整张显示（不会露出下一张的半边），
用滚轮、`←`/`→` 或左右滑动切换义项，点卡片才进到下一张；卡片大小按窗口可用空间自动算，
320 × 420 到全屏都实测过不裁切、不压字。

壳提供的按钮和手势：

- 顶栏右侧：`钉` 置顶、`–` 最小化、`×` 关闭。
- 拖顶栏任意空白处移动窗口；**双击顶栏**（或 `F11` / `Alt+Enter`）最大化/还原。
- 位置和尺寸记在 `%APPDATA%\IELTS-Float\window.txt`（`x,y,w,h`），下次原样打开。

全局热键（焦点在别的软件里也管用，走 Windows `RegisterHotKey`，不是键盘钩子，不拖慢打字）：

| 组合 | 作用 |
| --- | --- |
| `Ctrl+Alt+W` | 打开抽卡 |
| `Ctrl+Alt+B` | 图鉴 |
| `Ctrl+Alt+T` | 成就 |
| `Ctrl+Alt+H` | 首页 |
| `Ctrl+Alt+=` / `Ctrl+Alt+-` | 字号加/减 |
| `Ctrl+Alt+K` | 换皮肤 |
| `Ctrl+Alt+P` | 置顶开关 |

某个组合被别的软件占了，注册失败只会记进 `float.log`，其余键照常可用。

窗口内的键盘（默认值，可在设置里改）：`d` 抽卡、`b` 图鉴、`t` 成就、`h` 首页、`k` 皮肤、`+`/`-` 字号、`F11` 最大化。

跑起来：

```bash
cd float-rs && cargo build --release --offline
cp target/release/float-card.exe ../词灵小窗.exe    # 仓库根已经有一份
./词灵小窗.exe
```

透明和主窗口同一套做法（DirectComposition 托管 + `WS_EX_NOREDIRECTIONBITMAP` + WebView `with_transparent`）：
页面里 `html`/`body` 都透明，只有 `html.is-shell body` 那一块带 12 px 圆角和 1 px 描边。
它会自己在 47900–47919 里找一个空端口起只读静态服务（站点根是仓库根），不装 Node 也能跑；
页面只读 `cards/` 里的 data.js / icons.js / senses.js / art.js / game.js，不需要联网。

按钮和拖拽走 `window.ipc.postMessage` 一条字符串命令（`window:drag` / `window:close` / `window:minimize` /
`window:pin-on` / `window:pin-off` / `window:maximize-toggle`，老的短命令 `drag`/`close`/`pin:on` 也认），
Rust 侧解析后直接改窗口。调试时设环境变量 `FLOAT_DEBUG_PORT=9222` 启动，会额外给 WebView2 开远程调试端口；
不设就完全不开。

⚠ 这个壳有自己独立的 WebView2 配置目录、端口也和 `node tools/serve-cards.js` 不同，
按同源策略它跟浏览器里的网页版**各算各的存档**，不会互相覆盖。

## 日常命令

```bash
./VocabLearn --start                       # 起服务，默认 4173 端口
./VocabLearn --stop                        # 停服务
VOCABLEARN_PORT=4180 ./VocabLearn --start  # 端口被占了就换一个
```

日志在 `~/.local/state/vocablearn/server.log`。

**别直接双击 `index.html`。** 词库是按 ES 模块加载的，`file://` 协议下浏览器会拦掉，页面能开但没词。必须走 HTTP。

要是脚本报缺依赖，它会把对应的安装命令直接打出来，照着敲就行。

## 目录

```
index.html      页面骨架
app.js          学习流程、词库加载、记录、备份
styles.css      主题和响应式布局
VocabLearn      启停脚本
ielts/          词库、音标、听力、阅读、写作数据
cards/          词灵图鉴：把 3674 个词做成抽卡游戏（详见 cards/README.md）
tools/          build-cards-data.js 生成卡池、build-icons.js 打包图标、build-senses.js 生成义项图标、serve-cards.js 本地静态服务器
desktop-rs/     桌面壳（Rust），vendor/ 里是改过的 wry
float-rs/       词灵小窗的壳（Rust + wry + tiny_http），产物是根目录的 词灵小窗.exe
tests/          界面快照回归（dom-shim.mjs + regress.mjs）
docs/           截图
```

## 数据存在哪

浏览器里用 `localStorage` 存进度和设置，IndexedDB 存一份镜像备份——万一把浏览器数据清了，重开还能从 IndexedDB 找回来。桌面版还会写一份到本地 SQLite。

想换电脑或者留个底，首页「导出备份」导成 JSON。

桌面版的 SQLite 文件在 `%APPDATA%\IELTS-Vocabulary\study.sqlite`，窗口位置记在同目录的 `window.json`，运行日志是同目录的 `main.log`（超过 512 KB 自动轮转成 `main.log.1`）。

## 导入自己的词书

UTF-8 编码的 CSV、TSV、JSON 都认。最常用的几个字段：

```text
word,meaning,example,translation,phonetic,audio
```

JSON 可以是纯数组，也可以是带 `name` 和 `words` 的对象。除了上面这些，还能带上 `exampleTranslation`（例句译文）、`syllables`（音节划分）、`category`（主题分类）。

## 改代码之后

```bash
node --check app.js
node --experimental-vm-modules tests/regress.mjs check tests/snapshots/baseline
```

第二条是界面快照回归：`tests/dom-shim.mjs` 用一个零依赖的 DOM 替身把 `app.js` 跑起来（真的读 `ielts/` 里的数据），
再把 10 个视图 × 3 套主题共 51 份 HTML 快照和基线逐字节比对。改了模板又不想改坏界面时，这条能立刻告诉你哪一页变了。

`--experimental-vm-modules` 不能省：词库是动态 `import()` 进来的，缺这个开关会直接报 `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING_FLAG`。
确实要更新基线时，把 `check` 换成 `out` 重跑一次。
