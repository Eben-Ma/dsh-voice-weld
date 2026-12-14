# dsh-voice-weld · 技术交接

> DSH（DeepSeek Harness）桌面版的语音输入插件。按下输入框右侧的麦克风说话，文字边识别边出现在草稿里；停止后可以让模型把口语顺成书面语。

- 当前版本 **0.3.0** ｜ 适用 DSH 桌面 `>=0.3.0-rc.2 <0.4.0-0`（写在 `engines.dsh`）
- 安装、配置、使用见 [README.md](README.md)
- 体检结论与大白话模块地图见 [AUDIT.md](AUDIT.md)

---

## 1. 这是什么

一句话：**语音转文字，直接写进 DSH 的对话框**。

| 环节 | 用什么 |
|---|---|
| 识别 | 阿里云百炼 DashScope `qwen-audio-3.1-asr-flash-streaming`（WebSocket 流式，中文为主，支持中英混说） |
| 润色 | DashScope OpenAI 兼容接口 `qwen-flash`，0–3 档力度（0 = 不改写） |
| 运行形态 | **无常驻进程**：随 DSH 加载，DSH 退出即消失；不监听端口、不需要开机自启 |

## 2. 它从哪来（演变脉络）

| 阶段 | 是什么 | 留下什么 |
|---|---|---|
| 起点 | `@goodandready/dsh-voice` + 自建 Node 代理 `dsh-voice-proxy`（监听 8787，转发到百炼） | 链路长、要常驻进程；代理没起来就表现为「按了没反应」 |
| 分支 | fork 自 [`tangzheng202202/dsh-voice-live`](https://github.com/tangzheng202202/dsh-voice-live)（语音对话 + 火山引擎 ASR/TTS 的完整实现） | 客户端 UI、槽位注册、录音管线的骨架 |
| 0.1–0.2 | 砍掉代理与 WebSocket 升级路由，改走宿主 HTTP 路由；识别换成百炼；补润色、词表、时长上限 | 0.2.1 是老版本的最后一个版本 |
| 0.3.0 | 适配 DSH 0.3.0-rc.2；删掉**从没接通的旧路线**（火山 TTS、唤醒词、语音对话 hook 等）；修 3 个体检发现的 bug | 现在仓库只有一条活路径 |

> 老实现（`volcengine.ts`、`VoiceController.ts`、`voice-server.ts`、`usePipelineVoice.ts`、`wake-word.ts` 等）已在 0.3.0 从工作树删除。真要参照，用 `git show 90fc627:<路径>` 看 0.2.1，或去上游仓库。删除决定：它们从没进过 0.3 的加载图，留着只会让「以后能扩展」变成「先被旧代码骗一轮」；要用时从 git 历史拿，比背着一堆坏链接轻。

## 3. 相对 0.2.1 改了什么

### 适配 DSH 0.3.0-rc.2

1. **兼容性门禁**：`package.json` 加 `"engines":{"dsh":">=0.3.0-rc.2 <0.4.0-0"}`，删掉旧的一堆 `@deepseek-ai/*` `peerDependencies` 上限（它们卡在 `<0.3.0-0`，正是新 DSH 报 `incompatible-version` 的直接原因）。
2. **客户端子路径**：所有 `@deepseek-ai/*` 的 type-only 导入改成 `/client` 入口（如 `@deepseek-ai/dsh-client-ui-conversation/client`、`...ui-slots/client`、`...ui-renderer/client`）；devDeps 升级到 `0.3.0-rc.2`，React 运行时和类型升到 19（`react`/`react-dom` 19.3.1、`@types/react` 19.3.3）。
3. **`ctx.slots` 的类型来源变了**：0.3.0 里 `Context.slots` 由 `@deepseek-ai/dsh-client-ui-renderer/client` 的声明增强提供。devDeps 加该包，`src/client/apply.ts` 加一行 `import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'`，否则 `tsc` 报 `Property 'slots' does not exist on type 'Context'`。
4. **删 `./invariant` 出口**：DSH 0.2.0 就取消了 runtime invariant 插件机制，`src/invariant.ts`、`lib/invariant.js` 和 `package.json` 的导出一起删。
5. **入口保留**：bundle 仍是 `cordis.patch.yml`，client 仍是 `dsh.client` + `platform: web` + 三个 `inject`（ui-conversation、ui-settings、ui-renderer）；槽位名 `conversation.input.right`、`settings.section` 不变。

### 瘦身

- **删 i18n**：`src/client/locales.ts` + `apply.ts` 的 `ctx.locale.register` + 两个组件的 `PropsLocale` 全删。原因：词典的 key 都是旧语音对话时代的（如 `voice.live.start` 等早已没人用），从没真正被翻译过；0.3.0 起两个槽位的显示文案直接写中文。若以后要多语言，再按 0.3.0 的 `ctx.locale.register` 正式加。
- **删死代码/死资产**（19 项 + `lib/types` 整棵）：旧 host `volcengine.ts`、`voice-server.ts`、`voice-trust.ts`；旧 client `VoiceController.ts`、`usePipelineVoice.ts`、`wake-word.ts`；已经没人用的 CSS Modules 文件、`css-modules.d.ts`、`shims.d.ts`；根部的旧入口 `client.js`、`index.js`、`invariant.js`；探针 `_*.mjs` / `_probe-out.js` 等；根下自行打包的 `dsh-voice-weld-0.2.0.tgz`、`-0.2.1.tgz`；`_asar.mjs`、`_boot*.mjs`；`tooling-package.json`。
- **删旧 `lib/types/**` 并去掉 `types` 字段**：它是过期 `tsc` 产物（里面有已删的 VoiceController 等），`build.mjs` 根本不产出它。现在发布只带 `lib/index.js` + `lib/client.js`；`tsconfig.check.json` / `npm run typecheck` 仍保留作检查。
- **运行时依赖只有 `ws`**。`clsx` 已不用，被删；DSH 自己的客户端 UI 包由宿主提供，不重复打包进插件。
- **`prepack`** 取代原 `prepublishOnly`：`npm run typecheck && npm run build && npm run test`。npm 的坑：`npm pack` 不跑 `prepublishOnly`，以前容易把旧 `lib/` 打进去；现在 `npm pack`/`npm publish` 都走 `prepack`。

### 体检顺手修的 3 个真 bug（均有回归测试）

| 问题 | 原来 | 现在 |
|---|---|---|
| Esc 取消不还原草稿 | `cancel()` 不调 `cb.onText(base)`，已识别部分留在输入框 | 正常还原本轮开始前的草稿；晚到的 chunk 响应也因会话 id 不符而丢弃 |
| 连接麦克风时点停止没反应 | `stop()` 只在 `listening` 受理；按钮在 `acquiring` 却显示可点 | `acquiring` 时 `stop()` 走取消：停掉 getUserMedia 流、不调 `/start`、若有晚到的会话 id 补 `/end`；提示文案改「点击取消」 |
| 停止时截掉尾巴 | `await flush()` 遇到 `inflight` 直接返回，最后 pending 的约 200 ms 音频没发 | 先等 in-flight 落地，再补发 pending，最后才 `/end` |

## 4. 代码结构（0.3.0 的真实文件）

```
src/index.ts                       宿主入口：读 API Key（env → 凭据文件）+ 注册路由
src/host/voice-http.ts             4 个 HTTP 路由、会话表、mergeText 去重、孤儿会话 GC
src/host/dashscope.ts              百炼流式 ASR（WS）+ qwen-flash 润色（OpenAI 兼容 SSE）
src/host/asr-utterance.ts          一句话筒：音频队列 → asrStream → onPartial/onFinal
src/host/bounded-queue.ts          有界字节队列（背压，丢弃字节计入 droppedBytes）
src/client/index.ts                浏览器入口，导出 apply 等
src/client/apply.ts                客户端 apply：注册两个槽位（不再有 locale）
src/client/VoiceHttpController.ts  录音状态机：AudioWorklet → 16 kHz Int16 → POST
src/client/VoiceInputButton.tsx    输入框右侧的麦克风按钮（三态 + 计时）
src/client/VoiceSettingsSection.tsx 设置页「语音输入（百炼）」分区
_test/*.test.ts                    19 个 vitest 单测（mock 音频与 fetch，不碰麦、不出网）
build.mjs                          esbuild 双入口产物 lib/index.js + lib/client.js
cordis.patch.yml                   把 dsh-voice-weld 插进 profile 的补丁
```

数据流（用户按键那一秒发生的事）：

```
麦克风 → AudioWorklet 2048 个 Float32（约 128ms）→ Int16 小块累积
       → 每 200ms 或满 64KB，POST /api/voice-weld/chunk（octet-stream）
       → voice-http：session.utt.push → BoundedQueue → asrStream WS（100ms 一帧匀速送）
       → 上游 result-generated：sentence_end?  final : partial
       → chunk 响应 {partial}；前端 inputActions.setDraft(base + 部分文本)
停止 → 等 in-flight → 清 pending → POST /end → 等 final(最多 20s)
     → 草稿写 base+final（可一句句累积）→ 可选 POST /polish → 覆盖成书面语
```

状态机：`idle → acquiring → listening → thinking → idle`；start 失败 → `failed → idle`；acquiring/listening 中取消 → `idle`。thinking 时按钮 `disabled`，Esc 不响应。

### HTTP 契约

| 方法 & 路径 | 请求 | 响应 |
|---|---|---|
| POST `/api/voice-weld/start` | `{context?: string(≤400), polish?: boolean, level?: 1..3}` | `{id}` 或 503 `{error}` |
| POST `/api/voice-weld/chunk?id=<id>` | 原始 PCM（16kHz，mono，s16le） | `{partial, ended, dropped?, error?}`；会话不在 → 404 |
| POST `/api/voice-weld/end` | `{id}` | `{final, error?, ended:true, dropped?}` |
| POST `/api/voice-weld/polish` | `{text, level}` | `{text, error?}`（失败也回原文 text） |

- 路由通过 `ctx.inject(['connection'], …)` + `connection.fetch.register({path, methods, requestBody:'buffered', fetch})` 挂载；鉴权是宿主 `/api` 的统一门。**从外部 curl 打 401 是正常的**。该变量的类型目前是局部强转（本仓没有 type-only 的 connection 类型包）——升级 DSH 大版本时要重看这行。
- 关键存储 key（localStorage）：`dsh-voice-polish-level`（默认 2）、`dsh-voice-max-minutes`（默认 10，1–60）、`dsh-voice-context`（词表）。
- 关键常量：AudioWorklet 帧 2048 → 16k Hz Int16；`FLUSH_MS=200`、`CHUNK_TIMEOUT_MS=15000`、`END_TIMEOUT_MS=30000`、`POLISH_TIMEOUT_MS=30000`；建连 15 s、空闲看门狗 120 s；session GC 每 60 s，finished 5 分钟/未结束 30 分钟清。

## 5. 开发与构建

```powershell
cd E:\AI_Assets\DeepSeek_Harness\DSH_workspace\dsh-voice-weld
npm install
npm run typecheck      # tsc -p tsconfig.check.json（只查，不出文件）
npm run build          # node build.mjs → lib/index.js + lib/client.js
npm test               # vitest run：3 文件 19 用例
npm pack               # 触发 prepack（typecheck+build+test），打出 dsh-voice-weld-0.3.0.tgz
```

开发约定/坑：

- **`build.mjs` 的客户端 esbuild 必须 `jsx: 'automatic'`（`jsxDev: false`）**：classic transform 会要 `React.createElement`，而组件只 `import { useState } from 'react'` → 渲染时 `React is not defined`，DSH 把渲染错静默吞掉，按钮和设置区一起消失。`_test/client-boot.test.ts` 是护栏。
- **宿主侧改了**（`src/index.ts`、`src/host/*`）：整进程退出 DSH 再开。只刷新页面不会换 `/api` 路由。
- **只改客户端**：build 后刷新页面即可（客户端插件热重载依赖 DSH 自己的 HMR 状态，不保证）。
- **升级客户端相关 DSH 包时**：tsconfig 的检查依赖 devDeps 里的 `@deepseek-ai/*@0.3.0-rc.2`；React 19 的 `@types` 要对齐。运行时这些包由宿主提供、插件里不打包它们。
- **`npm pack` 不跑 `prepublishOnly`**：现在由 `prepack` 兜底，不用手记。
- **`mergeText()`**：partial 与 final 有重叠时按 2–6 字最长公共前缀去重（治「我我们」）；它只做简单前缀重叠，不是通用 diff。
- **等 `task-started` 才发音频**（最多 3 s），发早了上游会断；上行按绝对时间轴 100 ms 一帧（3200 bytes）。
- **句末标志**：`payload.output.sentence.sentence_end === true`。
- 本机 PowerShell 7.2：调用原生 exe 参数带双引号会被吞；用 `ProcessStartInfo.ArgumentList` 或避开内层双引号。

## 6. 以后往哪加

| 想加什么 | 改哪里 |
|---|---|
| 换识别服务 | 实现一个 `asrStream(source, apiKey, onText, options)`（`src/host/dashscope.ts` 的签名）→ 在 `src/host/asr-utterance.ts` 里换掉 import。旧火山实现可从 `git show 90fc627:src/host/volcengine.ts` 找到 |
| 换润色模型/提示词 | `src/host/dashscope.ts` 的 `polishRules()` / `polishStream()`；模型名可由 env `VOICE_POLISH_MODEL` 覆盖 |
| 新增 HTTP 端点 | 在 `src/host/voice-http.ts` 里加一个 Route 对象到 `routes`（路径都挂 `/api/voice-weld` 前缀），客户端在 `VoiceHttpController` 用 `fetch` 调 |
| 改录音/按钮/设置 | 三个 client 文件；注意 `VoiceHttpController` 是状态机，改状态转移先加 `_test/controller.test.ts` 用例 |
| 重新加多语言 | devDeps 加 `@deepseek-ai/dsh-client-locale`，`apply.ts` inject `locale`，`ctx.locale.register(NS, {zh,en})`，槽位再传 `locale`；不要照搬已删的旧词典 |
| 语音对话 / TTS / 唤醒词 | 当前**没有**这些活代码；从 0.2.1 的 git 历史或上游 fork 重新评估。本插件只管听写，不是「语音聊天」 |

## 7. 已知限制 / 有意不做

- 润色是整段替换（停止后上屏会跳一下），不是逐字改写：`/polish` 的 onChunk 目前被丢，没接前端
- 纯网络抖动（超时不致命）只丢那一片；前端不弹窗
- 没有静音自动断句（刻意：说话中间停顿会切碎）；到时长上限才自动停
- 不限时长上限跨轮；只对中文调过
- 固定配色，不跟 DSH 主题；未做无障碍系统审查
- 词表原样塞进 `input.context`（≤400 字符），是提示不是强约束
- `connection.fetch` 的 route 类型是局部强转，不是编译期校验；换大版本优先验它
- 无 `.d.ts` 发布（不用 TS 的声明产物）
- 不用官方 `@deepseek-ai/dsh-experimental-voice-input-bundle`，与它并存不冲突

## 8. 版本记录

| 版本 | 改动 |
|---|---|
| 0.1.0 | 从 `dsh-voice-live` fork 改造成百炼版：宿主 HTTP 路由 + 流式识别 + 润色 + 词表 |
| 0.2.0 | 长录音修复（60s 整体超时 → 建连 15s + 空闲 120s）；绝对时间轴灌帧；chunk/end 的 ended/error/dropped；各路由超时；时长上限；按钮三态；会话 GC |
| 0.2.1 | 修 JSX 编译模式回归；新增 client-boot 单测护栏 |
| 0.3.0 | 适配 DSH 0.3.0-rc.2（engines.dsh、React 19 类型、/client 子路径、ctx.slots 类型增强）；删 i18n 与全部死代码/旧产物；修 Esc 还原、acquiring 取消、停止截尾；prepack 自动验证；19 测试 |

## 9. 验收记录

见 [AUDIT.md](AUDIT.md) 的「怎么验证的」：2026-12-14 在 Windows、DSH 0.3.0-rc.2 上 typecheck / build / 19 tests 全过，并会记录重新装进 profile 后的兼容性结果。

## 许可

见 [LICENSE](LICENSE)（MIT，保留上游版权声明）。
