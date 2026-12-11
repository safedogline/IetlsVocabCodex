# 词灵图鉴 · Vocab Codex

把 3674 个雅思核心词、8000 条中文义项，做成一本能抽、能翻、能转着看的**卡牌图鉴**。
网页版即开即玩；桌面版是一个单文件的透明无边框小窗。

![首页](docs/screenshots/game-home.png)

---

## 一、它是什么

- **3674 个词 → 8000 张卡**：一个中文义项一张卡面，多义词就是多张卡（`core` 有「中心/核心/地核」，就有 3 张）。
- **22 个主题卡包**（自然地理 / 植物研究 / 动物保护 / … / 时间日期），另有精选包、星光包与无尽模式。
- **五档稀有度**：UR / SSR / SR / R / N。UR 是彩色图案卡，SSR 是金色图案卡。
- **每张卡都有独立插画**：与卡面义项一一对应，喜羊羊式的「抽到图就懂这个意思」。
- **8000 条例句全部中英双语**，每条句子都对应当前义项。

## 二、截图

| 首页 / 卡包 | 开包撕封 | 翻牌 |
| --- | --- | --- |
| ![](docs/screenshots/game-home.png) | ![](docs/screenshots/game-peel.png) | ![](docs/screenshots/game-reveal.png) |

| 图鉴 | 义项切换 | 挑战模式 |
| --- | --- | --- |
| ![](docs/screenshots/game-binder.png) | ![](docs/screenshots/game-senses.png) | ![](docs/screenshots/game-challenge.png) |

| 汇总（十连） | 成就 | 桌面小窗 |
| --- | --- | --- |
| ![](docs/screenshots/game-summary.png) | ![](docs/screenshots/game-trophy.png) | ![](docs/screenshots/shell-home.png) |

## 三、玩法

### 卡包

| 卡包 | 张数 | 价格 | 解锁 |
| --- | --- | --- | --- |
| 22 个主题包 | 3 | 48 墨滴（十连 420） | 按主题逐个解锁 |
| 精选包 | 5 | 220 墨滴 | LV.1 |
| 星光包 | 10 | 600 墨滴 / 星光券 | LV.12 |
| 无尽模式 | 5 | 免费 | LV.1 |

- 重复卡自动熔炼成墨滴，同时提升该词熟练度（最高 5 级）。
- **越抽越少重复**：某张卡每被重复抽到一次，它下次出现的权重 ×0.75，最低归零；换卡包重置。
- 保底：10 抽必出 SR，50 抽必出 SSR；选包页有保底进度条。

### 稀有度

| 档 | 占比 | 视觉 |
| --- | --- | --- |
| UR | 1% | 黑底铂金切角 + 彩色浮雕边 + 彩光 |
| SSR | 5% | 香槟金浮雕框 + 金色纹章 |
| SR | 10% | 玫瑰金细框 |
| R | 30% | 钴蓝框 |
| N | 54% | 暖灰框 |

- 各卡包按卡数等比例摊分（3500 张 → 35 张 UR，10 个包则每包约 3 张），**每包至少 1 张 UR**。
- 稀有度按词义的**积极程度**排布：越正向越靠上（`triumph` `gratitude` 在 UR，`pain` `plague` 在 N）。

### 卡面

- 生产稿 1000×1520（扑克牌 57×87mm 同比例），窗口怎么拉都不会变形。
- 结构：角标 → 品牌 → 稀有度纹章 → 插画（600×600）→ 音标 → 词 → 分隔线 → 义项 → 例句 → 底栏。
- 例句字号按生产稿的 60% 设置，长句自动截断而不压到义项。
- 设置里可开/关卡面例句、调卡牌大小（70%–160%）。

### 3D 检视

- 抽到的卡可以拖拽旋转：卡背、卡面、卡片厚度（10 层切片）都在，松手回弹。
- 卡背是统一模板：深色细纹底 + 主题图案 + 金色圆环 + 词灵徽标。

### 挑战 / 无尽 / 成就

- **挑战**：选一个卡包从头连答，英译中（全部义项 + 3 个干扰项），连对 3 次记「已掌握」，图鉴里该卡四周亮金边。
- **无尽**：不开销、不计成就，一包接一包只为看图。
- **46 个成就**：收集、连抽、十连、满级、UR 收集、挑战连胜等。

## 四、下载与运行

### 桌面版（推荐，单文件）

到 [Releases](https://github.com/safedogline/IetlsVocabCodex/releases/tag/v1.0.0) 下载：

- [VocabCodex-v1.0.0.exe](https://github.com/safedogline/IetlsVocabCodex/releases/download/v1.0.0/VocabCodex-v1.0.0.exe)（159 MB）：插画、图标、音频全部内嵌，双击即玩，不需要 Node.js，不需要 `cards/` 目录。下载后可自行改名。
- [cards-art.zip](https://github.com/safedogline/IetlsVocabCodex/releases/download/v1.0.0/cards-art.zip)（150 MB）：8003 张卡面插画与卡包封面（webp）。网页版想本地跑满图时解压到 `cards/art/`。

> 为什么 exe 和整包插画不在仓库里：GitHub 单文件上限 100 MB，exe 有 159 MB、插画 150 MB，只能放 Releases；
> 仓库里保留了全部源码、卡面渲染、工具链、25 张卡包封面与 README 截图。

窗口特性：透明、无边框、可拖拽移动/缩放、置顶、记忆位置尺寸、8 个可自定义全局热键、窗口背景不透明度 5%–100%。

### 网页版

```bash
node tools/serve-cards.js                  # 本机 http://127.0.0.1:38888/
HOST=0.0.0.0 node tools/serve-cards.js     # 局域网可访问（Windows: $env:HOST='0.0.0.0'）
```

- 只绑 `127.0.0.1` 时别的设备打不开；让手机/另一台电脑访问要 `HOST=0.0.0.0` 并放行 38888 防火墙。
- 文本资源已开 gzip：首屏从约 4.4 MB 降到约 1.4 MB。
- 公网暴露请加 `ALLOWED_HOSTS=你的域名` 防 DNS rebinding；默认限速 10 秒 400 次/IP。

## 五、目录

```
cards/            网页本体（index.html / game.js / art.js / data.js / senses.js / examples.js / cardface.*）
cards/art/        8000 张卡面插画（webp，320×320，不进 git，见 Release）
float-rs/         桌面壳（Rust + wry/WebView2），assets/art.pack 为插画二进制包
tools/            数据构建、插画管线、打包、发布脚本
docs/screenshots/ README 截图
```

## 六、构建

```bash
# 1) 数据
node tools/build-cards-data.js      # data.js（3674 词，22 主题）
node tools/build-senses.js          # senses.js（8000 义项）
node tools/build-examples.js --write # examples.js（8000 条中英例句）

# 2) 插画包 + 资源内联
node tools/pack-art.js              # cards/art/*.webp → float-rs/assets/art.pack
node tools/embed-assets.js          # cards/*.js|css|html → float-rs/src/assets.rs

# 3) exe
cd float-rs && cargo build --release --offline
```

## 七、插画与例句管线

- **插画**：`tools/artgen/01-jobs.js`（拆任务）→ `02-scenes.js`（按义项写场景）→ `03-gen.js`（gpt-image-2 出图）→ `06-audit.js`（看图判定是否吻合义项）→ `05-regen.js`（不吻合则带理由重画）→ `tools/_art3_to_webp.py`（320px webp）→ `cards/art/`。
- **严格场景**：写场景与判图分两个模型，判 `ok/loose/wrong`；wrong 必重画，loose 视预算重画。
- **例句**：`tools/examples.tsv` → `tools/build-examples.js` 校验（词形必须出现、句长 10–22 词、义项必须对应）→ `cards/examples.js`。
- **卡包封面**：`tools/_packart2.js`（吉卜力式阳光手绘风，560×480 webp）。

## 八、存档

- 网页版与 exe 都存本地：`localStorage` 键 `ielts-cards-v1`，UI 偏好 `ielts-cards-ui`。
- 换设备用「设置 → 存档码」导出/导入（base64 + UTF-8，上限 512 KB，导入时白名单校验）。

## 九、安全与部署

- 静态服务 `tools/serve-cards.js`：路径穿越防护（解析后必须仍在允许目录）、扩展名白名单、仅 GET/HEAD、安全响应头（nosniff / SAMEORIGIN / no-referrer / CORP）、HTML 加 CSP。
- 网页 CSP 禁止内联脚本与外链资源。
- exe 内置 HTTP 服务只监听 `127.0.0.1` 随机端口，屏蔽内部工程页。

## 十、说明

- 词表与中文释义为学习用途整理；插画由生成式模型产出，仅用于本项目。
- 例句为项目内撰写的中英对照，供学习参考。
