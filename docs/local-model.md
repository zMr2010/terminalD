# 本机模型安装与验证

游戏默认具备完整的离线规则。启用本机模型后，助手能让语言模型判断自由编写的是非题，或为讨论选出证据和角度。可见事实、取证条件、能否解锁推演和体力消耗由游戏校验。详见[助手协议](agent-protocol.md)。

## 首次安装

在项目根目录使用 Node.js 22.13 及以上的 22 系列或 Node.js 24 及以上版本。Apple Silicon 的 macOS 可直接运行以下命令。

```sh
npm run model:setup
npm run model:check
npm run dev
```

1. [安装脚本](../scripts/setup-model.mjs)检查 `.local/ai/`。缺少文件或内容损坏时才下载。首次下载约 2.52 GB，建议预留至少 3 GB 磁盘空间。加载模型还需要额外内存。系统内存紧张时可直接用规则模式。
2. [自检](../scripts/check-model.mjs)串行运行 8 次本机请求，覆盖中英文判断、越界问题、玩家提问和助手自议。无需账户，不读写存档。自检会单独启动一个本机进程，请避开游戏正在推理的时段。正常结束后自动关闭。越界问题出现 `fallback` 表示规则拦截了不合要求的答案。
3. 启动游戏服务后，在游戏内选用本机模型。若游戏已运行，在安装或修改环境变量后重启游戏服务，让它重新检查可执行文件和模型路径。

已有缓存且不希望联网时，使用下列命令。它会验证现有文件，必要时从已校验的本地压缩包恢复运行库。缺少必要文件就报错退出。

```sh
npm run model:setup -- --offline
```

## 固定文件与校验

| 文件 | 字节数 | SHA-256 |
| --- | ---: | --- |
| [llama.cpp b13791 macOS arm64](https://github.com/ggml-org/llama.cpp/releases/download/b13791/llama-b13791-bin-macos-arm64.tar.gz) | 17,968,692 | `c9f4df19633a383999d9821a9293bfccdfee9f6465f95b92e5dd751756788621` |
| [Qwen3-4B Q4_K_M](https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf?download=true) | 2,497,280,256 | `7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5` |

下载时分块写入临时文件。长度或摘要不符会中止安装并移除临时文件。压缩包在解压前验证，解压到临时目录后，还会检查全部文件内容、文件名、执行权限和符号链接。已有可用文件会直接复用。替换损坏的安装时，旧文件保留在旁边带 `.bad-` 后缀的路径，脚本打印完整位置。下载中断后再次运行会重新获取未完成的文件。

默认目录如下。

```text
.local/ai/
  llama-b13791.tar.gz
  llama-b13791/llama-server
  Qwen3-4B-Q4_K_M.gguf
```

## 其他平台与自备文件

在其他系统上自行准备兼容的本地 `llama-server`，保留它依赖的动态库。可通过环境变量指定绝对路径。以下是 POSIX shell 示例。

```sh
export MIST_LLAMA_BIN="/path/to/llama-server"
export MIST_LLAMA_MODEL="/path/to/model.gguf"
npm run model:setup -- --offline
npm run model:check
npm run dev
```

- `MIST_LLAMA_BIN` 指向可执行文件。需要支持本项目使用的命令行参数、聊天补全和 JSON Schema 约束。参数可在[服务适配器](../server/model.js)中查看。
- `MIST_LLAMA_MODEL` 指向可读的 GGUF 文件。省略它并运行普通安装命令可获取上表中的权重。
- 安装器只检查自备文件的可访问性和模型的 GGUF 文件头，不覆盖这些文件。自备文件的来源、校验和兼容性由使用者确认。每次启动游戏时都应保留相同的环境变量。
- 若要强制只用规则，在启动服务前设置 `MIST_AI=off`，例如 `MIST_AI=off npm run dev`。恢复模型前清除该变量。

## 推理边界与故障处理

推理服务仅在首次需要时启动，以随机口令绑定本机回环地址 `127.0.0.1` 的临时端口，拒绝 HTTP 跳转。默认使用 4 个线程、1 个推理槽和 6144 个上下文令牌。游戏客户端不能选择任意网址、系统提示、模型路径或采样参数。模型只接收经过筛选的现场信息或本次讨论的文字和证据，不接收玩家档案或录音。语音转文字是独立的输入步骤。

启动最多等待 23 秒，整个请求最多等待 26 秒。启动错误、连接失败、超时或返回值未通过校验时，游戏内由规则接管。最后一个请求取消或失败后，服务回收对应进程。正常请求完成后空闲 90 秒回收，下次需要时再启动。服务关闭时同样清理其子进程。常规回收先请求退出，750 毫秒后仍未退出则强制终止。宿主被强制杀死或机器断电时无法保证运行清理逻辑。

以下测试使用临时模拟进程和内存中的下载样本，不会加载真实模型或联网。

```sh
node --test tests/model-setup.test.js tests/model-lifecycle.test.js
```

2026-12-29 在 Apple M5 Max、36 GiB 内存的 macOS 上，用现有已校验缓存完成离线复验、临时目录解压、损坏副本恢复和双语真实模型自检。未重新联网下载大文件，其他平台未做实机验证。
