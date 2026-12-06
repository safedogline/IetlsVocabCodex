# 词灵图鉴 · 插画图标映射规范（tools/icons/*.tsv）

我们的目标：**玩家看一眼卡面插画，就能猜到这个词的意思**。

卡面插画的内容 = 一枚大号象形图标（OpenMoji 黑白线性图标），画在米色纸底、拱窗、日轮的"博物馆图版"里。
所以**图标选得对不对，直接决定这个功能成不成立**。

## 输出格式

每个主题一个文件：`C:\AI\100English\tools\icons\tNN.tsv`（NN = 两位主题号，00–21）。

每行：

```
word<TAB>主图标emoji<TAB>副图标emoji(可选)
```

- 第一列：英文词，**必须与 tools/_words.tsv 里的词完全一致**（小写、空格照抄）。
- 第二列：主图标，**必须是一个 emoji 字符**（不是 emoji 名称、不是 SVG）。
- 第三列：可选副图标，用于补充语境（例如 earthquake → 主 🌍 副 💥）。不需要就留空（行尾不加 tab 也可以）。
- 用 UTF-8 编码、LF 或 CRLF 都行，不要加表头，不要写注释行，不要加引号。

## 选图标的硬规则

1. **画的是"词义"，不是"词性"**。`volcano` → 🌋，不是 🏔️。
2. **能画具体物就画具体物**：名词优先用该物体的图标（`telescope` → 🔭，`pineapple` → 🍍，`harbour` → ⚓）。
3. **动词画"动作 + 对象"**：主图标画动作（`chop` → 🔪，`dig` → ⛏️，`whisper` → 🤫）；如果动作图标本身不明确，用"被作用的对象 + 一个能表示变化的副图标"。
4. **形容词画"状态/对比/量级"**：`huge` → 🐘/🗻，`tiny` → 🐜，`rapid` → ⚡，`sturdy` → 🏛️，`fragile` → 🥚。
5. **抽象词用隐喻，但隐喻要一眼能懂**：`guarantee` → 🤝，`influence` → 🧲，`reduce` → 📉，`increase` → 📈，`control` → 🎛️，`understand` → 💡，`argue` → 🗣️，`manage` → 🗂️，`provide` → 🎁，`participate` → 🙋，`harm` → 💔，`mourn` → 🕯️，`stare` → 👀。
6. **不要用这些**（辨识度低或不可用）：
   - 纯文字/符号类：🔤 🅰️ 🆗 ℹ️ 🆔 及所有 "ABCD 方块" 类；
   - 国旗、地区旗、单人肤色变体、家庭组合等 ZWJ 长序列；
   - OpenMoji 里没有的新 emoji（会直接报错，见下方自检）；
   - 同一个图标不要在同一主题里反复用超过 3 次（除非该主题本身只有这一个物象）。
7. **一词一图要"可区分"**：同主题内语义不同的词不要挤在同一个图标上；确实同义（同义词组里的词）才共用。
8. 多词条目（`carbon dioxide`、`bush fire`、`New Zealand`…）把它当一个整体概念画。

## 自检（必须做）

```powershell
cd C:\AI\100English
node tools/build-icons.js --check
```

它会把所有 `tools/icons/*.tsv` 里出现的 emoji 拿去 OpenMoji 元数据里核对，打印：
- `mapped words: N | distinct icons: M`
- 如果有 `!! unmappable emoji:` 段，逐行给出 `文件 / 词 / 坏 emoji`，**这些必须换掉重跑**，直到 0 行。

另外自己核对覆盖率：你负责的主题里，`tools/_words.tsv` 中该主题的每一行都要在你的 TSV 里有对应行（`node tools/probe-topics.js NN` 会打印缺失词）。

## 分派边界

不要改动 `tools/emoji-map.js`、`cards/art.js`、`cards/data.js`、其他主题的 TSV。
你只写你负责的 `tools/icons/tNN.tsv`。