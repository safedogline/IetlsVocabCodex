# 卡面插画 / 例句 工作流（可重复执行）

一句话：**图必须等于这张卡当前义项的释义**。抽卡负责开心，图负责让人一眼记住这个词义。

## 数据流

```
ielts/ 词库 ──build-cards-data.js──▶ cards/data.js（词、主题、稀有度、音标）
             ──build-senses.js────▶ cards/senses.js（义项拆分 + 图标 hex，应用 tools/senses-override.tsv）
             ──build-icons.js─────▶ cards/icons.js（OpenMoji symbol sprite，缺失的从 unpkg 补拉）
             ──build-examples.js──▶ cards/examples.js（例句，应用 tools/examples.tsv）
```

## 每轮作图步骤

1. **出工作表**（含百科定义，方便判断该画什么）
   ```bash
   node tools/art-sheet.js 0        # 单个主题 → tools/art/sheet-00.tsv
   node tools/art-sheet.js all      # 全部 22 个主题
   ```
   每行：`cardId / 主题 / 词 / 义项号(0基) / 义项中文 / 现 hex / 现 emoji / 现图标英文注解 / 百科定义`。
   工作表生成会调 `tools/baike.js`（百度百科 abstract → wapbaike → Bing，1.3s 限速，缓存 `tools/baike-cache/`）。

2. **选图**：先看百科定义里的**具体场景**，再从 sprite 里挑 emoji。
   ```bash
   node tools/art/sprite-list.js    # → tools/art/sprite-emoji.tsv（当前可用的 1089 个符号，emoji<TAB>hex）
   ```
   规则：
   - 抽象词先落到一个**看得见的场面**（`feudalism` 画领主—封臣—采邑，不画"制度"两个字）。
   - 同一个词的不同义项**必须画不同的东西**（`claw` 5/7 抓绳子、6/7 猫抓沙发）。
   - 只挑 sprite 里已有的符号；ZWJ 组合（👨‍🏫 这类）在 OpenMoji 黑白线描里不存在，会被判为不可映射。
   - 名词优先画实物，动词优先画"手 + 对象"，形容词画对比强烈的状态。

3. **写覆盖表** `tools/senses-override.tsv`（制表符分隔，无表头亦可）
   ```
   word<TAB>senseIndex(0基)<TAB>义项中文<TAB>emoji<TAB>场景说明(可空)
   ```
   一次别写错义项号 —— `build-senses.js` 会报 `overrideDrift`（文字对不上）和 `overrideUnmappable`（emoji 不在 sprite），
   **这两个数必须是 0** 才算过关。

4. **重建 + 自检**
   ```bash
   node tools/build-senses.js        # 期望 overridesApplied=N, overrideDrift=0, overrideUnmappable=0
   node tools/build-icons.js         # 期望 unmappable emoji: 0
   node tools/art/check-icons.js     # 期望 missing sprite 0（所有义项图标都能画出来）
   ```

5. **肉眼看一眼**
   ```bash
   node tools/serve-cards.js         # http://127.0.0.1:38888/
   # 审校用整包卡面墙：http://127.0.0.1:38888/cards/_sheet.html?t=0
   ```
   `t=` 是主题号；`&flagged=1&ids=1,9,12` 可只看指定卡。

## 例句（一义一句）

`tools/examples.tsv`：`word<TAB>义项号(0基)<TAB>英文<TAB>中文`

- 句子必须真的用到这个词的**这个**意思；一个词几个义项就写几个不同场景。
- `node tools/build-examples.js` 校验：词是否真的出现、义项号是否越界、长度与中文是否为空。

## 让 AI 批量做时的提示词骨架

> 读 `tools/art/sheet-NN.tsv`，按行给出每个义项该用的 emoji：先读「百科定义」，把它压缩成一个可画的场面，
> 再从 `tools/art/sprite-emoji.tsv` 里挑最接近的符号；同词不同义项必须不同图；输出 TSV（word/义项号/义项中文/emoji/场景），
> 不要表头，不要解释。禁止用 ZWJ 组合 emoji。

拿到输出后：写入覆盖表 → `build-senses` → `build-icons` → `check-icons` → 卡面墙目检 → 提交。

## 当前进度（2026-12-08）

- 已做：义项拆分的 8000 行审计（`tools/_audit.tsv` + `tools/_aud_*.out.jsonl`，695 行判为「图不对」）；
  11 处人工修正已落地（地幔/披风/含沙的/西南方的/疏远的/潮流/浅薄的/形势/使隆起/冰雹/潮汐）。
- 未做：其余 684 行的逐条选图、以及 7998 个义项的例句。工作表 22 个主题需先生成完（约 2.4 小时）。
