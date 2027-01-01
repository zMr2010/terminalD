# 白榆总站现场验收

在项目根目录执行 `node --test tests/world-navigation.test.js` 检查路线、碰撞、助手体力、同一物证多人站位、视角切换、取景边界和标记对工具栏的避让。

执行 `node art/world/verify.mjs` 启动独立的本机 Vite 与 Playwright 测试。脚本使用 5211 端口，优先选择已安装的 Chrome，其次使用 Playwright Chromium。测试结束自动关闭浏览器和服务。独立页面只挂载实际的 World 组件，使用公开物证和模拟出勤事件，不读写玩家账户。

- 加 `--update` 可在全部断言通过后更新 validation 目录下的 WebP 截图。
- 加 `--software` 可在测试浏览器强制使用 SwiftShader，检查轻量模型与缩小的绘图缓冲区。
- 减弱动效模式下分别测试暂停后恢复再退出、重新进场和暂停中直接退出。卸载组件时保持浏览器页面打开，以检查场景资源清理阶段的异常。
- 控制台的 rAF 是入场后连续 48 次浏览器动画回调的平均速率。实际表现会受设备、驱动和同时运行的程序影响。

## 复核图

| 画面 | 大厅 | 钟楼 |
| --- | --- | --- |
| 第一人称，三名助手 | [入口](validation/hall.webp) | [机房](validation/tower.webp) |
| 第一人称，单人随行并观察 | [五处标记](validation/hall-observe.webp) | [五处标记](validation/tower-observe.webp) |
| 跟随镜头，多角色压力测试 | [大厅](validation/hall-follow.webp) | [机房](validation/tower-follow.webp) |
| 物证近景 | [皮箱旁的银屑](validation/silver.webp) | [西侧长窗](validation/west-bridge.webp) |

[390 × 844 英文观察界面](validation/portrait.webp) 使用 Chrome 触摸模拟。现场外层的操作面板、语音、账户、工作流执行和结案逻辑由整体验收覆盖。

## 场景结构

建筑、拱架、列车、桥面缺口及物证由 src/world 运行时生成。远处天际线使用 public/art 下的 city.webp 与 city-night.webp，人物使用 public/actors 中的原创 GLB。第一人称不创建或请求玩家模型，随行助手按传入名单独立加载。切换视角只改变机位和在场模型，不更改玩家位置或案件记录。
