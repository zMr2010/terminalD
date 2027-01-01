# Terminal Detective 素材清单

本机试玩版 0.2.0，2026-12-29。[玩法调研与设计取舍](SPEC.md)和[实机操作](PLAYTHROUGH.md)另列。下文区分风格参考、工程内资源和可选的本机依赖。

## 风格研究

在 [SilverPalaceArchive](https://github.com/Bocelli/SilverPalaceArchive) 的 Gravelkin 和 High Peers 场景图中观察前景框架、冷暖受光、城市分区和远景明度。另查了 [SilverPalaceWiki](https://github.com/mc-ctrl/SilverPalaceWiki) 与 [Frezmoee 的发布页](https://github.com/Frezmoee/Silver-Palace-Character/releases/tag/uemodel)。这些仓库只用于查阅。游戏里没有打包它们的角色、模型、场景、背景、图标、台词或配乐。

本作把这些观察用于白榆总站。候车厅的售票台、时钟和长椅围着天窗分布，白天靠金色日光和蓝灰色背光分开目标。钟楼用深蓝夜色和局部暖灯区分机件与高窗。物件在现场、证物详情和线索板上保持名称一致。角色、地点、对白、绘图和搭景为本项目另行制作。

## 项目文件

| 用途 | 原件及制作 | 游戏内文件与检查 |
| --- | --- | --- |
| 标题、城市、场景插画、肖像、证物与结局 | ImageGen 生成 12 张 PNG。[绘图说明](../art/illustrations/PROMPTS.md)保留各张的构图、角色约束和参考顺序 | 在项目根用 `node scripts/prepare-art.mjs` 从图集拆分、打包为 [30 张 WebP](../public/art)，合计约 5.3 MiB |
| 三维车站、列车和钟楼 | [场景程序](../src/world)生成拱顶、车厢、机械和物证，远景使用本项目城市插画 | [现场验证](../art/world/README.md)含大厅、机房、单助手视角、跟随视角和触控样本 |
| 助手外观及跟随视角 | [四份 Blender 工程](../art/actors)与[实际模型局部图](../art/actors/overview.png)。54 根骨骼、连续掌面和分指手套。使用顶点色，未展开 UV | [标准与轻量 GLB](../public/actors)各 4 份，合计约 9.3 MiB。[角色说明](../art/actors/README.md)记录导出警告、回读和姿势抽查范围 |
| 配乐与反馈音 | 使用 Sound 为本项目生成原创配乐。生成源文件留在本地 `.local/sound/`。界面音和脚步声由程序生成 | [elm.mp3](../public/audio/elm.mp3) 为 72 秒、48 kHz 立体声。[音频控制](../src/lib/audio.js)负责静音、切到后台和听写时暂停 |
| 图标 | 站徽见 [favicon.svg](../public/favicon.svg)。界面采用 [Lucide](https://github.com/lucide-icons/lucide) 的 React 图标 | 依赖版本见 [package-lock.json](../package-lock.json)。图标的 ISC 及原 Feather MIT 声明随 npm 包保留 |
| 展示字体 | [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 和 [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) | [中文子集](../public/fonts/Display.woff2)与[拉丁字形](../public/fonts/Cormorant.woff2)。保留 [Noto](../public/fonts/NotoSerifSC-OFL.txt) 与 [Cormorant](../public/fonts/CormorantGaramond-OFL.txt) 的 OFL 声明。玩家自由输入可使用系统后备字体 |

运行已打包的游戏无需原始字库。更新中文标题后，可将 Noto Serif SC 源文件放到 `.local/fonts/NotoSerifSC.ttf`，从根目录运行 `node scripts/subset-font.mjs`。需要 uv 和 fonttools，当前子集收录 1,173 个汉字和标点。核对源文件的 SHA-256 后再替换。当前两份字库的记录如下。

- NotoSerifSC.ttf 为 `050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9`。
- CormorantGaramond.ttf 为 `b20b7d9626dd956b2c5e558692ad328b1f19e3275e2782db4fa07670d83f35e0`。

## 实录及再录制

[首案实录](demo/silver-case.mp4)为隔离新档的 Chrome 自动操作。使用本地规则，中文画面，静音，1440 × 900，30 fps，H.264。额外的双助手与本机模型画面来自分别试玩的存档，见[图文](PLAYTHROUGH.md)。视频、封面和[英文字幕](../public/demo/silver-case.en.vtt)由 public/demo 提供，手册播放器按界面语言加载英文字幕。

[录制脚本](../scripts/demo.mjs)需要 Chrome、FFmpeg 和 ffprobe。先运行 `node scripts/demo.mjs --rehearse` 快速演练，或用 `--review` 将完整候选视频写入临时目录。无参数运行会在校验通过后**替换当前实录**。中文讲解改动后要同步更新[双语稿](../scripts/demo-captions.json)。[同步工具](../scripts/demo-assets.mjs)按[录制时序](demo/timing.json)生成英文字幕和[章节索引](../src/game/chapters.json)。重录后再核对图文链接与章节时刻，运行 `node --test tests/demo.test.js` 以及 `npm run test:reasoning`。

[双助手短片](demo/voices.mp4)使用本机模型，单独保存在文档里。1600 × 1000，30 fps，2,609 帧，静音，带中文讲解与可关的英文字幕。若播放器不显示字幕轨，可加载[单独的英文字幕](demo/voices.en.vtt)。执行 `node scripts/demo.mjs --voices --rehearse` 可预演。去掉 `--rehearse` 后，脚本在日志所示的临时目录生成 recording.mp4、cues.json 和 voices.en.vtt，不替换现有成片。[操作和双语讲解](../scripts/demo-voices.mjs)限定两次发言均有本机模型参与，自动核对两位专长、前提和证人。成片复用原视频流，封装英文 mov_text，时间与[录制记录](demo/voices-timing.json)一致。

## 沿用的工程代码和可选服务

旧工程保留在 [old/Terminal-Detective](../old/Terminal-Detective)，核对分支 main、版本 abcf6d5。四份文件沿用原代码，保留 [MIT 声明](Terminal-Detective-MIT.txt)。包括[启动恢复](../public/boot-recovery.js)、[加载恢复](../src/lib/chunkRecovery.js)、[恢复测试](../tests/chunkRecovery.test.js)和[程序音效](../src/game/theaterAudio.js)。旧版剧情、美术及云端账号没有导入。

Qwen3-4B、llama.cpp 和 Whisper small 是本机可选依赖，不在网页发布目录里。权重来源、缓存位置、校验和退出方式见[本机模型](local-model.md)和[语音识别](speech.md)。数据库、模型、音频源与账号信息均不属于试玩素材。
