# 图像任务断点记录（回合 102）

## 用户最新决策（m19193，勿再改需求）
> "只做高档+R吧，说实话我的钱包有点扛不住了，你老是一下这样一下那样，不能一把做好，来来回回浪费了太多token"

范围 = **UR + SSR + SR + R**；**N 档 2855 个明确不做**。目标：一次做对、少问、别反复试错。

## 正在跑
- `powershell -File tools\artgen\_run_target.ps1`（后台 job `pwsh-4fee0d5c3d244b2f`）
  - 4 进程 × 14 并发，清单 `tools\artgen\target.txt`（1680 个），分片 `tools\artgen\shards\g0..g3.txt`
  - 排序：UR → SSR → SR → R，同级 wrong 优先、loose 次之
  - 环境：`IMG_HOST=https://media.a6api.net`、`DSH_IMAGE_PROXY=direct`、`SCENE_MODEL=JUDGE_MODEL=deepseek-v4.1-flash-1017`
  - 输出 PNG 到 `cards\art-web3\`，日志 `tools\artgen\regen.log.jsonl`，各分片日志 `tools\artgen\g-0..3.log`
  - 实测吞吐 ~22 次/分（上游图片通道上限），预计 90–110 分钟
- 持续运行的后台循环：`_convert_loop.ps1`（art-web3 png → art-new webp）、`_merge_loop.ps1`（art-new → art，游戏即时生效）

## 监控命令
```
cd C:\AI\100English
(Get-Content tools\artgen\regen.log.jsonl | Select-String '"verdict":"ok"' -SimpleMatch).Count
(Get-ChildItem cards\art\*.webp | Measure-Object).Count
Get-Content tools\artgen\g-0.log -Tail 3
```

## 收尾（跑完后必做，别忘）
1. 确认 4 个 worker 全退出（`procs: 0`），再等 merge loop 把 art-new 全部合进 `cards\art\`
2. 重建外壳资源：`node tools\embed-assets.js`（生成 `float-rs\src\assets.rs`）或 `node tools\build-art-pack.js` 生成 `float-rs\assets\art.pack`
3. `cd float-rs; cargo build --release --offline` 重打包 exe，确认体积
4. 推代码：`tools/_push.js` 走 api.github.com REST（token 从凭据管理器 `GitHub - https://api.github.com/safedogline` 读；`.gitignore` 已排除 `cards/art/`、`art.pack`、`art-web3/`）
5. 网页校对：`node tools/serve-cards.js` → http://127.0.0.1:38888/cards/index.html#card/<id>/<sense>