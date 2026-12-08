# cards/ — 游戏本体

`index.html` 通过 `<script>` 顺序加载下列文件，直接双击也能跑（建议用 `node tools/serve-cards.js` 起服务）。

| 文件 | 内容 |
| --- | --- |
| `index.html` | 页面骨架与 CSP |
| `styles.css` | 三套皮肤、卡面、布局 |
| `game.js` | 抽卡、图鉴、成就、挑战、设置、存档 |
| `fx.js` | 开包与出货特效 |
| `art.js` | 卡面插画（纯 SVG，按主题生成） |
| `data.js` | 3674 个词：释义、主题、稀有度、音标、听力 |
| `senses.js` | 7910 个义项：义项中文 + 图标 |
| `examples.js` | 义项例句（英 / 中） |
| `icons.js` | 图标数据（OpenMoji symbol 压缩为 path） |
| `mark.svg` | 品牌徽标 |

`data.js` / `senses.js` / `examples.js` / `icons.js` 都是生成物，不要手改，
改 `tools/` 下的源表后重新生成（见根目录 README）。
