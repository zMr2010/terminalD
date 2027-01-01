# Terminal Detective

简体中文 / English · 0.2.0 · 本机试玩版

你是白榆总站的侦探。先让助手按你的流程搜证，再找出一件能推翻自己猜想的东西。第一个问题很简单。车站写了两次 2.40 公斤，究竟有没有称过这只皮箱？

[打开游戏](http://127.0.0.1:5177/) · [English](http://127.0.0.1:5177/?lang=en) · [双助手重查，87 秒](docs/demo/voices.mp4) · [失银案整局，含剧透](docs/demo/silver-case.mp4) · [按图走一局](docs/PLAYTHROUGH.md) · [玩法规格](docs/SPEC.md)

![白榆总站候车大厅内的实际调查画面](docs/demo/field.png)

## 本机启动

在本目录运行。需要 Node.js 22.13 及以上的 22 系列或 Node.js 24 及以上版本。本机使用 Node.js 26.9.0。初次安装依赖用 npm ci，后续只需 npm run dev。

```sh
npm ci
npm run dev
```

在同一台电脑打开[本机地址](http://127.0.0.1:5177/)。开发服务器和预览服务器都挂载了同源的游戏服务。若要测试构建，依次执行 `npm run build` 和 `npm run preview`，打开[预览](http://127.0.0.1:4177/)。需要 Node 服务提供账户与案卷接口，单独双击 dist/index.html 无法存档。

- 注册本地账号或试玩。玩家本人不用建角。初始补贴够招一名助手，选「均衡」就能立即编辑工作流。预览无消耗，确认才扣款。试玩中的进度可绑定到本机账号。
- 进站可点「带我查第一步」。每次入场消耗 30 体力，走动、取证、谈话和开线索板免费。短暂停留可以直接从板上返回现场。离场后重新进站会重新扣费，事务所可免费休整。
- 右键按住观察，或点眼睛。用 WASD、方向键或直接点物件移动，按 E 检查。助手每个节点耗 1 点，最多 6 步，可以暂停、单步查看记录。助手力竭后仍能谈案，玩家可以亲手补证。图形性能不足可切换插画勘查。
- 点一下选卡，拖动整理，双击或放大镜看来源。选一件可以提问，多选后可以留空听小组讨论。「问证人」和「问助手」各有入口。推论自动上板。点「用这条推论」，再选一件新证物。没思路时可以直接问「我该怎么做？」。
- 讨论、提问、假设和交卷都由玩家决定何时发送。结案自己写，系统显示理解到的结论，再由你核对引用并确认。教程可重查多个结局，只有首次有酬金。第二案按证据推进，后面的委托基础酬金 80 银珠，每条彩蛋加 20。
- 主菜单或线索板的「调查手册」和首案事务所可看实录。录屏有剧透，英文界面会开启英文字幕。

## Quick start in English

[Watch two assistants disagree](docs/demo/voices.mp4) in 87 seconds. The clip uses the on-device model, includes optional [English subtitles](docs/demo/voices.en.vtt) and stops before the hidden ending.

Open [the English game](http://127.0.0.1:5177/?lang=en) after starting the server. Try a guest file, hire a Balanced assistant and preview their workflow. Choose **Guide me** at the office. Ask the duty clerk if the scale worked. Pin the answer and compare it with the waybill. Ask **“Both entries say 2.40 kg. Was the case empty?”** Select **Use deduction** and add the packer’s sketch. A theory can be challenged, and citing the same original twice still counts once. Type **“What should I do next?”** for help. The playthrough under the investigation guide has English subtitles and spoilers.

## 模型、听写和本地数据

规则模式可以独立完成所有案件。本机可选 Qwen3-4B 判断工作流条件、理解问题、选择证据与角度。证人按职责和已查资料回答。数字、可执行动作、取证和报酬由引擎核对。开放表达可能需要换种说法。语音使用 Whisper small，转写预览可编辑或取消。

- 详情见[助手行为与提示词协议](docs/agent-protocol.md)、[安装本机模型](docs/local-model.md)和[语音输入](docs/speech.md)。安装脚本需要下载权重，已有可用缓存时不必重装。
- 可用 `MIST_AI=off MIST_SPEECH=off npm run dev` 关闭两者。默认使用本地 SQLite，文件在 `.local/desk.sqlite`。账户、模型、权重与构建缓存都在忽略范围内。不同设备之间不会自动同步。
- 开发和预览默认使用同一数据库。要另开一个独立测试档，可用 `MIST_DB=:memory: npm run preview`，退出后该档案消失。试玩仅绑定本机回环地址，未按公网部署设计。
- 沿用旧游戏的 React 18、Three.js 0.168、React Three Fiber 8 和 Vite，增加 i18next。[旧库](old/Terminal-Detective)以 Git 子模块保留。正常试玩无需下载旧库，查阅时在根目录运行 `git submodule update --init -- old/Terminal-Detective`。原云端账号不自动导入。当前 Demo 会兼容读取早期本地档。

## 验证和维护

先运行 `npm run check`。这会进行 ESLint、Node 测试和构建。浏览器验证使用独立存档及已安装的 Chrome 或 Playwright Chromium。每轮构建后依次运行下列命令。

| 命令 | 覆盖范围 |
| --- | --- |
| `npm run test:browser` | 注册、三维现场、分支、主线、委托、助手经济、英文触控 |
| `npm run test:reasoning` | 引导、实录、证词、假设、归档、三件证物、反驳、推论复用、回访与亲笔结案 |
| `npm run test:devices` | 禁用 WebGL，手机、平板、宽屏与插画模式 |
| `npm run test:recovery` | 重试、草稿、账户隔离与双标签页冲突 |
| `npm run model:check` 和 `npm run test:model-browser` | 已安装模型的双语判断和真实讨论路径 |
| `npm run check:speech` 和 `npm run test:dictation` | macOS 合成录音、本机识别、Chrome 虚拟麦克风、转写编辑和回退 |

截图与清单位于 `test-results/terminal/`。模型、虚拟麦克风和三维资产的独立检查有额外依赖。另见[素材清单与使用范围](docs/ASSETS.md)、[角色手部工程](art/actors/README.md)、[场景验证](art/world/README.md)与[改动记录](CHANGELOG.md)。
