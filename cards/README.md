# 词灵图鉴 · IELTS 单词抽卡

把 VocabLearn 里那 3674 个雅思词做成抽卡图鉴：每个词是一张卡（**多义词一个义项一张**，
全库 7998 张卡面），22 个主题各有一个卡包，每张卡面的中央主图都是**这个义项**的象形图标
（1083 个 OpenMoji 线性图标内联进 `cards/icons.js`），卡框、日轮、地台、卡背、卡包封套
全部用 SVG 现画——没有一张外链图片，也不联网。

入口：`cards/index.html`。VocabLearn 侧栏「词库 → 词灵图鉴」也能进去。

## 跑起来

```bash
# 在仓库根目录
node tools/serve-cards.js
# → http://127.0.0.1:38888/
```

服务默认监听 `0.0.0.0:38888`，同一局域网的手机/平板直接访问 `http://<这台机器的内网IP>:38888/`。

## 放到公网（含安全要点）

```bash
PORT=8080 node tools/serve-cards.js
HOST=127.0.0.1 node tools/serve-cards.js
```

对外只放行游戏本体：`/`、`/cards/`、`/ielts/listening/`（发音 mp3）；
`/.git`、`/tools`、`/float-rs`、`/docs` 全部 404。

外网真的连上还要过三关：

1. **本机防火墙**：`netsh advfirewall firewall add rule name="词灵图鉴 38888" dir=in action=allow protocol=TCP localport=38888`
2. **云主机安全组 / 路由器端口映射**：把 TCP 38888 通到这台机器；
3. **确认 IP 是公网 IP**：家宽若是运营商 NAT（没有独立公网 IPv4），端口映射也救不了，需要公网服务器或内网穿透。

> 外部节点验证：`https://check-host.net/check-tcp?host=<公网IP>:38888`。

## 安全（公网部署）

- **纯静态、无后端、无账号**：没有数据库、没有登录态、没有可拖库的接口
- **CSP**（写在 `cards/index.html`）：`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
- **存档导入校验**：只认白名单字段；数字一律取整并夹取上限；未知卡牌 id / 成就 id 直接丢弃；超过 512 KB 的存档码直接拒绝；存档码本身不含凭证，导入不会执行任何代码
- 建议公网部署时再叠一层 HTTPS + `X-Content-Type-Options: nosniff`（静态托管平台一般自带）

## 存档在哪

存档只写在**用户自己的浏览器**里（`localStorage`），服务器不保存任何进度：

- `ielts-cards-v1`：抽卡进度、墨滴、图鉴；
- `ielts-cards-ui`：字号、皮肤、透明度；
- `ielts-cards-keys`：自定义快捷键。

换设备 / 换浏览器 / 清缓存都不会自动带过去，所以设置里给「存档码」：
**导出存档码 / 复制 / 下载 .json**，在另一台设备上 **导入（替换）** 或 **导入并合并**。
浏览器禁用本地存储时自动退到内存存档，并提示尽快导出存档码。

也可以直接双击 `cards/index.html`：脚本都是普通 `<script>`，不依赖 fetch / ES module，
`file://` 打开同样能玩（发音走 `../ielts/listening/179_audios/`，相对路径在本地也有效）。

## 一包怎么开

- **墨滴**：通用货币。开包、手动加星都花它。初始 300。
- **开包券**：白给的抽卡次数，初始 2 张。开包时优先问你要不要用券。
- **星光券**：每 5 级送 1 张，专门开星光包。
- **等级**：每张新卡给经验（N 12 / R 20 / SR 45 / SSR 90 / UR 200），重复卡只给 4 点。
  升级奖励墨滴 `90 + 等级×12`、开包券 +1，每 5 级再送星光券。
- **卡包**：22 个主题包（3 张，48 墨滴）、精选包（5 张，220 墨滴，全库随机）、
  星光包（10 张，600 墨滴或 1 张星光券，12 级解锁）。主题包按 `LV.1/2/3/5/6/7/8/9` 逐步解锁。
- **稀有度**：N / R / SR / SSR / UR 五档，主题包 `56/30/11/3%`，精选 `40/34/20/6%`，
  星光 `R45/SR39/SSR15/UR1%`。UR 只有 12 个字（词王），只在星光包出现。
- **保底**：连续 9 抽没有 SR 以上，第 10 抽必出 SR 或 SSR；70 抽没 SSR 直接给 SSR。
- **重复卡**：转成墨滴（N 8 / R 20 / SR 70 / SSR 260 / UR 800）并把熟练星 +1（最多 5 星）。
  熟练星也能用 50 墨滴手动加。
- **存档**：`localStorage['ielts-cards-v1']`。成就页底部有「清空存档」。

## 开包的节奏

开包是**一张一张看**的：撕开卡包后一次只摆一张卡，**正面直接朝上**，点卡面或「下一张」进位，
右上角 `1 / 3` 和圆点记录进度；SR 以上进场即播光晕和粒子，UR 额外弹提示。看完最后一张落进「本包收获」清单
（竖排 / 宽屏两列），点任意一行直接跳到卡片详情。

**一个词有几个义项，就摆几张卡**：同一次抽到的词如果有多义，卡是并排的（PC 从左往右一字排开）。
摆不下的时候**没有滚动条**，而是"翻卡"：PC 把鼠标放在卡面上滚轮上下 = 左右翻一张（也可以按住横拖），
手机直接在卡面上左右滑动，一屏只给一张卡。滑动不会误触「下一张」（位移超过 8px 的点击会被吞掉），
一排小圆点标出看到第几个义项。单义词就一张卡，尽量占满一屏。

卡片宽度按视口算：`min(clamp(200px, (100cqw − 间距) / 槽位, 320px), (100vh − 258px) × 0.682)`，
槽位数由 JS 算（一屏放得下几张 ≥240px 的卡就开几个槽，最多 4 个）：义项少时铺满一排，
义项多到超过槽位就变成逐张翻。卡面文字用容器查询单位（`cqw`）等比缩放，
单词最多两行、音标省略号、义项最多三行。矮窗口（横屏手机，`max-height:520px`）会自动再压一档。

开包的动作：卡包本体、卡包下面那行提示、以及整个开包区都能点（不必精确戳中卡包），
首页 hero 里那叠卡包也是入口（点了直接开精选包）。点下去按顺序挑第一个付得起的选项——
有券先用券，没券扣墨滴；**什么都付不起时会明确告诉你差多少**，不会出现"点了没反应"。
## 无尽模式

### 小窗（桌面壳）里的滚动条与固定栏

- 状态栏（顶栏）固定在最上面，不参与滚动；滚动条只出现在内容区（`main`），起点在状态栏下方。
- 「首页 / 图鉴 / 成就」底部 dock 是布局里的静态一行，不随内容滚动。
- 开包、卡片详情、设置打开时内容区被锁住（`is-locked` → `main{overflow:hidden}`），滚轮/滑动不会再带动首页。
- 实现要点：壳模式下 `body` 是 `display:flex;flex-direction:column;overflow:hidden`，只有 `main` 可滚；**不要**在 `body` 上留 `backdrop-filter` —— 它会把 `position:fixed` 的后代变成相对 body 定位，固定栏就会跟着内容滚。

首页第一格是「无尽」，`renderEndless()` 渲染一个 24 格的卡包选择面板（22 主题 + 精选 + 星光，
`PACKS.filter(kind !== 'endless')`），点哪格就走 `endlessStart(pack)`。

- `openNow(pack, n, mode, endless)`：`endless` 为真时跳过 `unlocked()` 与 `payFor()`。
- `doPull(pack, n, opts)` → `pullOne(pack, opts)`：`opts.endless` 时不 `addXp`、不返墨滴、不结算成就、不涨 `packs`。
- 无尽模式只有一串：`advanceSolo()` 到末尾时调 `endlessExtend()`（再 `doPull(src, count, {endless:true})` 并把结果 **concat** 到 `solo.out.results` 后面），所以「上一张」能一直回退；`renderSolo()` 头部只显示「无尽 · i / n」，按钮只有「上一张 / 下一张 / 结束」，不出现轮次、收获页或「再来一包」。
- 快捷键 `E`；`closeOverlay()` 里复位 `endlessMode/endlessSrc`。

## 挑战模式：把「抽到过」变成「真的会」

底部 dock 的「挑战」和首页、图鉴、成就同级。点进去是 22 个卡包，每个显示「已掌握 / 总数 · 掌握率」。

- 选一个包，按卡牌顺序从头到尾出题；一题一个英文单词 + 四个中文释义（正确项是**当前义项**，干扰项取同组词或同主题词）
- 连续答对 **3 次**，这个单词记为该玩家**已掌握**（答错清零重来，连对进度会在卡上标 1/3、2/3）
- 已掌握的词不再出题，所以每个包越打越短；页头是「总进度 n / 3674 · x%」
- 图鉴里已掌握的卡，四周有一圈缓慢呼吸的金色光晕（`.thumb.trial`），对应 `state.chal.pass`

存档字段：`state.chal = { active: 主题下标|null, pass: { 卡牌 id: 时间戳 } }`。

## 一义一卡

一个英文词往往有好几个中文意思，一张图是画不完的（`mantle` = 地幔 / 斗篷 / 披风 / 覆盖，
`current` = 水流 / 潮流 / 电流 / 气流）。所以卡的身份是 **(词, 义项)**：

- `cards/senses.js`（生成物）= `window.CARD_SENSES = { "mantle": [["地幔","1F9E5"], ["斗篷","1F9D9"], …] }`，
  一共 **7998 个义项 / 2761 个多义词 / 最多 7 个义项**。
- 卡面上：图 = 这个义项的图标；图下 **`.rcard-sense`** 只写**这一张卡的义项**（多义时带 `2/5` 序号）。
  整条多义释义不再上卡面——它由旁边那几张卡各自展示，卡面也放不下那么多字；完整释义留在卡片详情里。
- 卡片详情左侧的大图下面同样标当前义项，右侧多一块「这个词有 N 个义项 · 一义一图」，
  每个义项一颗带小图标的按钮，点一下就换图换字。
- 图鉴里一个词一格，用第一义项的图，右上角标「N 义」。
- 稀有度、抽卡经济、存档仍以**词**为单位：抽到一个词，它的所有义项卡一起进图鉴，不会因为多义而多抽几次。

义项图标在 `tools/senses.tsv`（`义项<TAB>emoji`，3859 行），义项切分规则在 `tools/build-senses.js`
（先保护括号里的内容，再按 `；/，、` 切，去重，超长片段丢弃）。同一个词内的义项不会共用同一张图
（全库只剩 7 个例外，都是"预期/预料"这类真正的同义词）。

## 卡面自适应

`fitCardText(cardEl)`（`cards/game.js`）按这个顺序退让，保证字先完整：

1. 压插画：`.rcard-art` 的 `max-height` 从 100% 逐档压到 55%，`svg` 用 `height:100%` 等比缩
2. 缩字号：写 `.rcard-text` 的 `--fit`，卡面字号是 `calc(clamp(...) * var(--fit,1))`，从 1 按 0.05 步进到 0.5
3. 藏音标：`.is-tight` 加在 `.rcard-front` 上，`.rcard-ipa` 让位
4. 最后才截断：`.is-clip` 让义项三行 + 省略号

判定用 `.probe-natural` 临时解除 `-webkit-line-clamp` 后量自然高度（clamp 会连 `scrollHeight` 一起裁，量不出溢出）。

## 卡面画法：一张图就是一个义项

卡面中央的主图**不是装饰**，是这个单词当前义项的象形解释——一眼看图就该猜到意思：

- 每个义项配一个 **OpenMoji 黑白线性图标**，用 `<symbol>` 内联进
  `cards/icons.js`（1083 个图标，1.6 MB，零外链、零网络请求）。
- 具体名词画实物（camel 🐫、telescope 🔭、garlic 🧄）；动词画动作 + 对象；
  形容词画状态或量级；抽象词用一眼能懂的隐喻——`guarantee` 🤝、`influence` 🧲、
  `reduce` ➖、`control` 🎛️、`understand` 💡、`mitigate` 🧊、`traitor` 🎭、`deteriorate` 📉。
- 图标 1083 个（词级 965 + 义项专用 118；同一图标最多复用 16 次且分散在不同主题，
  `node tools/collide.js` 可查撞车分布，`node tools/collide-topic.js 5` 看单主题内撞车）；
  义项级图标取自 `tools/senses.tsv` 的 4175 条"义项 → 图标"记录（981 个不同 emoji）；
  同一个词内除非确实是同义词（海洋/洋、磁铁/吸铁石），否则不重复。
- 部分卡还有**副图标**（右下角小圆托里），补一层语境，例如 `volcano` 主图 🌋 + 副图 💨。

## 图标与释义的对等怎么保证

一张卡的主图配错，比没有图更糟，所以图标是被逐条审过的：

- 全库 **6705 条不同的中文义项**，每一轮的审计输入都由 `node tools/mkaudit.js` 生成
  （`tools/audit/in-NN.txt`：义项 / 所属英文词 / 当前 emoji 与 hexcode / 该图标的英文 annotation /
  中文名），按 250 条一片分给 27 个审核代理，每个代理只判"看到这张图能不能猜到这条释义"，
  只把**有把握配错**的行写回 `out-NN.tsv`。
- 第一轮全网扫出 **300 条**错配，第二轮（用修好后的图标再扫一遍）又扫出 **210 条**，
  加上人工复核的个别修正，一共改了 **五百多条**义项图标；期间还把 `build-icons.js`
  缺失的 136 个义项专用 symbol 补进 sprite（之前有 225 张卡面主图是空的）。
- 词内重复单独一轮：同词不同义项共用了同一张图的 174 组，逐个判"是真同义还是画错"，
  确认需要拆的 16 条改掉，其余（海洋/洋、爆发/喷发、颤抖/哆嗦）保留共用。
- 音标残留清理：`ˈdez.ət`、`UK`、`US` 这类不是释义的片段不再被当成一个义项
  （`splitSenses()` 里 `isIpa()` 与语言标签过滤）。
- 复扫的残余率：随机抽 400 条从未被改过的义项再判一次，17 条被判"不满"，其中多数是
  "隐喻是否足够直白"的主观分歧（`铅` 用铅笔、`记者` 用麦克风），真正的错配是零星的；
  再跑一把就是这套流程：改 `tools/senses.tsv` → `node tools/build-senses.js` →
  `node tools/build-icons.js`。

构图仍是同一家"版画作坊"，每张卡是同一套规则的取值：

```
纸底 → 拱形窗（clipPath）→ 深色渐变天 → 暖色日轮 + 半调网点
     → 奶油色地台 → 纸色光晕 + 主图标（深墨线描）+ 副图标 → 暗角 → 纸纹（详情页才有）
     → 画框双线 + 拱形描边 + 稀有度圆章 + 角标
```

- 主题决定四色：`topics[i].pal = [deep, mid, accent, paper]`（22 套）。
- 图标用 `currentColor` 上色，所以同一份 symbol 能在任何主题的墨色下复用。
- 稀有度装饰：SR 以上加金色外框和四角标，SSR 加全息渐变和星点，UR 加 24 条放射线和大星印。
- **全量图标审计（2026-12-04）**：8000 个义项逐行核对"图 ↔ 英文+中文义"，人工判 695 处错配（8.7%），
  词级 318、义项级 377，已按建议全部重配并回验（689 处与建议一致，6 处为人工裁决）；建议的 emoji 全部存在于图标库，
  0 处缺 symbol。审计底表与逐行结论留在 `tools/_audit.tsv`、`tools/_aud_*.out.jsonl`，
  `node tools/verify-audit.js` 可复验，`tools/apply-audit.js` 是本次批量写入器（可重跑）。
  残留同词内同图 362 处，绝大多数是"矿/矿石、洪流/激流、山洞/洞穴"这类近义义项，属有意同图。
- 卡背 / 卡包封面仍用 `art.js` 里 `MOTIF` 的 33 个主题几何符号（山、水、叶、兽、星、书、机、碑、
  字母、音符、船、衣、食、机翼、币、法、剑、人、舞、心、钟、云、火、图、厂、田、旗、脑、舵、车、球、楼、药）。

### 换一个词的图标

词表在 `tools/icons/`，一行一个 `word<TAB>emoji[<TAB>副emoji]`，按主题分文件
（`t00.tsv` 自然地理 … `t21.tsv` 时间日期，`zz-patch*.tsv` 是后续覆盖补丁，文件名靠后即优先）。

```bash
node tools/find-icon.js wolf          # 按英文名搜 OpenMoji
node tools/find-icon.js --zh 剪刀      # 按中文名搜
node tools/sample-map.js rand 40      # 随机抽 40 个词看现在配了什么
node tools/build-icons.js             # 重新下载/打包 → cards/icons.js
```

`build-icons.js` 会把 OpenMoji 的 SVG 归一化成 `<symbol id="oi-HEX">`、去掉描边色改成
`currentColor`、缓存到 `tools/cache/openmoji/`，没网时也能重建。

图标来自 [OpenMoji](https://openmoji.org/)（CC BY-SA 4.0），黑白版按线描风格二次着色。

## 插画重绘工作流（百科 → 义项图）

一张卡一张图，图必须能**直读该义项**。几千个义项靠人肉画不现实，所以做成了脚本流水线：

1. **取定义**：`node tools/baike.js 封建主义 封建制度`
   走百度百科 `BaikeLemmaCardApi` 的 `.abstract`（被反爬时自动退 `wapbaike` 的 meta description，再退 Bing 摘要），结果缓存到 `tools/baike-cache/`，同一词只抓一次。
2. **生成工作表**：`node tools/art-sheet.js 0`（单个主题）或 `node tools/art-sheet.js all`
   产出 `tools/art/sheet-NN.tsv`：`cardId / 主题 / 单词 / 义项序号 / 义项中文 / 现图标 hex / 现图标 / 现图标英文注解 / 百科定义`，一屏就能判断「这图配不配这个义」。
3. **填表**：写 `tools/senses-override.tsv`，一行一个义项：
   `单词 ⇥ 义项序号 ⇥ 义项原文 ⇥ emoji ⇥ 一句话场景说明`
   义项原文是防漂移的锚点，对不上会被跳过并报 `overrideDrift`。
4. **生效**：`node tools/build-senses.js && node tools/build-icons.js`
   前者把覆盖写进 `cards/senses.js`，后者把新 emoji 的 OpenMoji 线条图标抓下来内联进 `cards/icons.js`。
5. **校验**：`node tools/build-icons.js --check` 应报 `unmappable emoji: 0`；再在浏览器里按主题抽检。

画法约定：动词画「人 + 动作 + 对象」，名词画实物或典型场景，形容词画状态或前后对比，抽象词用约定俗成的隐喻（保证→握手/盖章，影响→多米诺/涟漪，缓解→松开的拳头）。
百科也讲不出具体物象的，标 `needs_review` 保留旧图，**宁可留旧图也不瞎配**。

## 例句：一义一句

一个词三个意思，就该有三句不同场景的句子——同一句英文糊在三个义项上是没有意义的。

- 源文件：`tools/examples.tsv` → `单词 ⇥ 义项序号 ⇥ 英文 ⇥ 中文`
- 生成：`node tools/build-examples.js` → `cards/examples.js`（`window.CARD_EXAMPLES`）
- 卡面：设置里勾选「卡牌显示例句」后，图下显示**当前义项**的例句（小一号、居中）；详情页显示英文 + 中文
- 校验：`build-examples.js` 会拒绝「句子里没有该词」「义项序号越界」「长度异常」的行，并报错清单

## 数据从哪来

`tools/build-cards-data.js` 读仓库里的原始数据，生成 `cards/data.js`（≈0.9 MB，单文件，挂在 `window.CARDS` 上）：

| 来源 | 用途 |
| --- | --- |
| `ielts/src/pages/vocabulary/vocabulary.js` | 22 主题 × 3674 词的词、词性、释义、例句、同义词组 |
| `ielts/phonetics.json` | UK / US 音标 |
| `ielts/syllables.json` | 音节划分（覆盖 2567 词，其余用简易切分兜底） |
| `ielts/listening/listening179.json` | 高频标记 + `179_audios/*.mp3` 音频文件名 |
| `ielts/reading/reading538words.js` | 阅读同义替换 |

重新生成：

```bash
node tools/build-cards-data.js
```

稀有度不是随机标的，而是按难度分（词长、音节数、后缀、多词、高频减分）在每个主题内取分位：
SSR 前 5%、SR 16%、R 30%、其余 N，最后把 12 个"词王"固定成 UR。

卡片字段（短键为了省体积）：`i` id、`w` 词、`a` 变体、`p` 词性、`m` 释义、`ex` 例句、`x` 例句译文、
`t` 主题、`g` 同义词组、`gu` 同组其他词、`uk/us` 音标、`sy` 音节、`r` 稀有度、`d` 难度分、
`c` 高频级别、`rd` 阅读同义、`au` 音频文件、`mo` 指定符号。

## 文件

```
cards/index.html     骨架：首页 / 图鉴 / 成就 + 开包浮层 + 卡片详情弹窗
cards/styles.css     夜间博物馆 / 雪白 / 米纸 三套配色、卡包架、逐张展示、rem + --ui 缩放、响应式（断点 1120 / 900 / 760 / 430）
  · 滚动条：全站统一「细、无轨道底、圆角滑块」，滑块颜色随皮肤走（夜馆金 / 雪白钢蓝 / 米纸赭石），hover 变亮；图鉴主题条更薄（6px）

cards/data.js        词库（生成物，别手改）
cards/icons.js       1083 个 OpenMoji 图标 symbol（生成物，别手改）
cards/senses.js      7998 个义项 → 图标（生成物，别手改）
cards/art.js         程序化插画：card() / back() / pack()
cards/game.js        抽卡、稀有度、保底、等级、成就、图鉴、详情、发音，以及显示设置（字号/皮肤）与桌面壳接线
tools/build-cards-data.js  从 ielts/ 生成 data.js
tools/build-icons.js       从 tools/icons/*.tsv 生成 icons.js
tools/build-senses.js      从 tools/senses.tsv 生成 senses.js
tools/senses.tsv           义项 → emoji 词表（3859 行）
tools/probe-topics.js      检查每个主题的词是否都配到图标
tools/collide.js           统计图标复用（全局）
tools/collide-topic.js     统计图标复用（单主题）
tools/sample-map.js        抽查 word → 图标 的映射质量
tools/find-icon.js         搜 OpenMoji 图标
tools/dump-words.js        导出 3674 个词到 tools/_words.tsv
tools/ICON-SPEC.md         图标选型规范（写给要批量补词表的人）
tools/serve-cards.js       零依赖静态服务器（根目录 = 仓库根）
cards/preview/*.png        截图
cards/preview/sheet.html     卡面样张（UR/SSR/SR 大卡 + 图标抽样）
cards/preview/cardface.html  排版压力测试（最长单词/最长释义/多义词在 168/230/300px 三种卡宽下）
```


- 设置里的「窗口背景」滑杆（5%–100%，默认 86%）改 `html.is-shell body` 的 `background:rgba(var(--shell-rgb),var(--glass-alpha))`、一层 `linear-gradient(rgba(255,255,255,var(--frost)))` 霜面与 `backdrop-filter:blur(18px)`；卡片、按钮、弹窗面板用 `--panel-bg` 保持不透明。`--frost = (1 − glass) × 0.16`，越透明越亮，深色桌面上才看得出玻璃感；滑杆 `--fill` 按 `(alpha − min) / (max − min)` 映射，金色进度条与拇指对齐。
- 设置里的「墨滴数量」：数字输入框 + `+100` / `+1000` / `归零`，改完 `save()` 并 `refreshHud()`，只动 `state.ink`。
## 全屏层里也能拖窗

`#packOverlay`（抽卡 / 开包）、`#cardModal`（卡片详情）、`#settingsModal` 打开时原本会盖住顶栏。
`initShell()` 用 `syncBarH()` 把 `.topbar` 的实际高度写进 `--bar-h`（`resize` 与 `fonts.ready` 时重算），
CSS 里 `html.is-shell .overlay,html.is-shell .modal{top:var(--bar-h)}`，于是弹层从状态栏下沿开始，
状态栏那一截始终留在外面 —— 可以继续拖窗、点齿轮或 `– □ ×`。
另外仍在 document 捕获阶段监听 `Alt + 左键`，按住即可从任意位置拖窗。

## 桌面壳：词灵图鉴.exe 装的也是这个页面

- 顶栏自适应：宽度不够时依次收起标题文字、墨滴/开券、LV 标识（三个 class 由 fitBrand() 按子元素实际需要宽度判定），保证不裁字。
- 义项自适应：itCardText() 按 .rcard-text 的自然高度逐级缩字号（--fit，下限 60%），仍塞不下才加 .is-clip 退回 3 行截断；字号缩到 78% 以下会隐藏音标让位（.is-tight）。

根目录的 `词灵图鉴.exe` 没有自己的界面：它只提供无边框透明窗、拖动、置顶/最小化/关闭、
8 个全局热键、窗口尺寸记忆，然后把**这个网页**（`cards/index.html`）装进去。
所以抽卡、开包、图鉴、成就、设置全都在同一份代码里，不会出现"小窗一个版本、浏览器另一个版本"。

它就是**单文件绿色版**：`float-rs/src/assets.rs` 由 `tools/embed-assets.js` 生成，
把 `cards/*.{html,css,js,svg}`、`cards/icons/*` 和 `ielts/listening/179_audios/*.mp3`
（195 个文件、约 6.87 MB）用 `include_bytes!` 编进 exe；Rust 的静态服务**先查磁盘、再查内联**，
所以旁边有 `cards/` 时用磁盘（改页面不用重编译），没有时用内联（拷到任何电脑双击就能玩）。
图标资源由 `tools/build-ico.js` 打出的 7 档 ICO 经 `build.rs` + `app.rc` 链进 exe。

- 默认 420 × 720，最小 320 × 420，**拖边框改大小**。断点 1120 / 900 / 760 / 430：
  760 以下切手机版（底部整宽标签栏、首页收起大标题插画、卡包货架 3 列），430 以下更紧凑。
- 字号是连续的：`html{font-size:calc(16px * var(--ui))}`，其余尺寸用 `rem`；卡面内部用容器查询单位
  跟着卡宽缩放。`Aa` 打开「显示设置」可调字号 85%–150%（每次 5%）、皮肤（夜馆 / 雪白 / 米纸）
  与「卡面显示例句」（默认关，勾选后卡面释义下方多一句例句，字比释义小一档）。
  都存在 `localStorage['ielts-cards-ui']`。
- 壳模式（`window.ipc` 存在）才显示顶栏右侧的 `钉` / `–` / `×`，并把顶栏变成拖拽区；
  双击顶栏、`F11`、`Alt+Enter` 走 `window:maximize-toggle`。浏览器里打开时不显示这些按钮。
- 窗口内按键可在「显示设置 → 快捷键」逐项**录制**（单个字母/数字/方向键/组合键都认，Esc 取消，底部「恢复」回默认），
  存 `localStorage['ielts-cards-keys']`。默认：`空格`/`→` 下一张、`←` 上一张、`Shift+→`/`Shift+←` 切义项、
  `D` 抽卡、`B` 图鉴、`T` 成就、`H` 首页、`K` 皮肤、`+`/`-` 字号、`,` 设置；输入框内只响应 Esc 失焦。
  **「窗口背景透明度」与「快捷键」两行只在桌面壳里出现**：浏览器做不到窗口透明，键位录制也有注入面，网页版直接不给这两项。
- 开包与看卡都是**一个义项一张卡**：每个义项包一层 `.slide` 占满一屏（`.solo-rail.paged{gap:0}`），
  不会露出下一张的半边；滚轮 / `←`/`→` / 左右滑动切义项，点卡片才进入下一张。
  卡片尺寸由 `sizeSoloCards()` 定：以「窗口可用高 − 卡面之外的一切」为预算，再用 7 轮二分搜「能塞进
  overlay-body 的最大卡宽」（卡宽只受高度约束，不去猜再缩），最后把 `--cardw` 显式落盘；
  320×420 到 1920×1000 实测均 `scrollH==clientH`、无横向滚动。
- **全局热键**（`float-rs` 的 Rust 侧 `RegisterHotKey` + 独立线程收 `WM_HOTKEY`，再 `EventLoopProxy` 投回主线程，
  最后 `webview.evaluate_script("window.__hot('…')")`）：`Ctrl+Alt+W` 抽卡、`B` 图鉴、`T` 成就、`H` 首页、
  `=`/`-` 字号、`K` 皮肤、`P` 置顶。带修饰键的按键在页面 `keydown` 里直接 return，避免聚焦时执行两次。
- 页面通过 `window.ipc.postMessage` 发 `window:drag` / `window:close` / `window:minimize` /
  `window:pin-on` / `window:pin-off` / `window:maximize-toggle`，Rust 侧也认老的短命令（`drag`/`close`/`pin:on`）。
  浏览器里 `window.ipc` 不存在，这些按钮不显示，卡片、抽卡、图鉴照样能玩（存档写浏览器自己的 localStorage）。
- 小窗有独立的 WebView2 配置目录（`词灵图鉴.exe.WebView2`）、端口 47900+，跟 `127.0.0.1:38888` 不同源，
  所以它和浏览器里的进度**各算各的**，互不覆盖。
- 调试：`FLOAT_DEBUG_PORT=9222` 启动，Rust 会给 WebView2 追加 `--remote-debugging-port`，
  然后用 CDP 查这个窗口的 DOM / 截图；不设就不开。

## 已知限制

- 一个卡包最多 10 张，逐张看；想快速过完用「全开」直接跳收获清单。
- 卡面文字用 `cqw` 跟着卡宽缩放：430×740 的窗口里词 30px、义项 20.7px；320×420 时词 14.9px、
  义项 11px；例句比释义再小一档（勾选后 320 宽下约 9.8px）。卡面塞不下时 `fitCardText` 先压插画、再缩字号，
  最小到 `--fit 0.5`，仍放不下才截断。
- 卡面上只有当前义项那一行字，整词的多条释义只在卡片详情里出现。
- 全站没有小于 10px 的文字（含卡包 SVG 里的 PACK 编号、图鉴角标、收获清单标签），以保证小屏也清晰。
- 卡片详情在手机上要内部滚动（展开的信息比一屏多），这是有意的。
- 图鉴一次渲染 60 张，滚动到底点「再看 60 张」；3674 张不适合一次性进 DOM。
- 发音优先用听力 179 的真人音频（覆盖 87 个词），其余走浏览器 TTS。
- 图标是线描象形图，不是写实插画：好处是 7998 个义项全部风格统一、体积可控（icons.js 1.6 MB）、
  离线可用；代价是"abstract → 隐喻符号"这一步有主观性，个别义项只能画个近义符号
  （例如 `speculate` 用 🔮、`welfare` 用 🎗️）。要改某个词，直接改 `tools/icons/*.tsv` 重跑
  `build-icons.js`；要改某个义项，改 `tools/senses.tsv` 重跑 `build-senses.js`，不用动代码。