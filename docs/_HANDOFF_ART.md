# 插画任务收尾记录（2026-12-10 23:50）

## 结果

| 稀有度 | 完成 | 总数 | 剩余 |
| --- | --- | --- | --- |
| UR | 75 | 75 | 0 |
| SSR | 410 | 417 | 7 |
| SR | 831 | 848 | 17 |
| R | 2239 | 2307 | 68 |
| N | 1544（旧程序化版） | 4330 | 2855（按用户决定不做） |

高档（UR~R）覆盖率 **97.5%**（3555/3647）。剩余 92 张清单见 `tools/artgen/left_report.tsv`
（列：key / 稀有度 / 词 / 义项 / 最后判定 / 主题）。这 92 张已经多轮重试仍被判 loose/wrong，
多属「抽象义项画不出来」的类型（如 `plain` 明白的、`climate` 风气、`parallel` 与…相似、
`substitute` 系列的语法义），继续烧图费性价比低，保留旧画面。

## 本轮做了什么

1. 4 进程 × 14 并发跑完 1680 个 UR/SSR/SR/R 目标（约 1h50m，~1900 次出图）。
2. 三轮追补：280 个顽固项 → 30 个高档 → 162 → 120 → 87 → 92，逐轮收敛。
3. **修了一个关键 bug**：`05-regen.js` 原本 `if (best) fs.writeFileSync(out, best.buf)`，
   即判定 loose/wrong 也会把图写盘覆盖。改成 `if (best && best.verdict === 'ok')`，
   以后只有判 ok 才落盘，绝不拿次品覆盖已有画面。
4. 全量合并 → `node tools/pack-art.js`（7977 张 → 147 MB 单包）→ `cargo build --release` → `词灵图鉴.exe` 164,632,576 B。
5. 校验：
   - art.pack 与 7977 个源文件逐字节一致（`tools/_verify_pack.js`）
   - 7977 个义项无一缺图（`jobs.jsonl` 对 `cards/art` 差集为空）
   - 2747 个多义词共 7050 张，**同词不同义项的图零重复**（`tools/_check_dup_art.js`）
   - 无近白/近纯色废图（`tools/_check_blank.py`）
   - exe 内确实含最新图（`134-1.webp` 字节串能在 exe 里找到）
   - 网页与 exe 都能 200 返回 `art/134-1.webp`、渲染彩虹卡（视觉模型复核：图=彩虹、无文字重叠）
6. 推送：`bb0e135`（README 插画章节 + 05-regen 修 bug + gitignore）、`8e37bdf`（忽略中间目录）。

## 复现命令

```
cd C:\AI\100English
$env:IMG_HOST='https://media.a6api.net'; $env:DSH_IMAGE_PROXY='direct'
$env:SCENE_MODEL='deepseek-v4.1-flash-1017'; $env:JUDGE_MODEL='deepseek-v4.1-flash-1017'
node tools/artgen/05-regen.js <key清单> 14 0      # 出图到 cards/art-web3/
python tools/_art3_to_webp.py <list> cards/art-new
# 拷 art-new → cards/art 后：
node tools/pack-art.js && cd float-rs && cargo build --release --offline
```

`tools/artgen/_flush_loop.ps1` 是 png→webp→art 的自动刷盘环（单进程，30s 轮询）。