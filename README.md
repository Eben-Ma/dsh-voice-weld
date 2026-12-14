# dsh-voice-weld

> DSH（DeepSeek Harness）桌面版的**语音输入**插件：按下输入框右侧的麦克风说话，文字边识别边出现在草稿里；停止后可以让模型把口语顺成书面语。

**来源说明**：fork 自 [tangzheng202202/dsh-voice-live](https://github.com/tangzheng202202/dsh-voice-live)（原版是 DSH 的实时语音对话插件，WebSocket + 火山引擎 ASR/TTS）。本版本只保留听写路线：宿主 HTTP 路由 + 阿里云百炼流式 ASR，另加口语润色、词表、录音时长上限。改造明细见 [HANDOVER.md](HANDOVER.md)，体检结论与大白话模块地图见 [AUDIT.md](AUDIT.md)。

状态：自用向项目，当前 `0.3.0`，在 Windows + DSH 桌面版 `0.3.0-rc.2` 上验证。

English: a speech-to-text input plugin for the DSH desktop app. Speak into the composer, watch the text stream in, then optionally let the model rewrite your spoken words into written Chinese. Fork of `dsh-voice-live`, reworked to use Alibaba DashScope streaming ASR over host HTTP routes.

---

## 它解决什么问题

打字慢、懒得打字、或者手上有别的事——按一下麦克风说话，文字直接进输入框，不用切输入法、不用一段段敲。识别是流式的：你说到哪，字就出到哪，随时能看到识别对不对。

适合：写长段落的说明、口述笔记、把脑子里的话一次性倒出来。

不适合：嘈杂环境（没有专用环境降噪模型）、需要多语种精准混说（目前只针对中文和中英混说调过）。

## 装之前需要准备

| 需要 | 说明 |
|---|---|
| DSH 桌面版 `>=0.3.0-rc.2 <0.4.0-0` | `package.json` 的 `engines.dsh`。0.3.0 改了客户端模块、React 和子路径导入，旧的 0.2.1 插件会被新版本判定为不兼容 |
| 阿里云百炼 API Key | 在[百炼控制台](https://bailian.console.aliyun.com/)开通后获取，形如 `sk-...`。识别按音频时长计费，很便宜 |

DSH 0.3 自带官方语音输入实验包。本插件不依赖它、也不依赖某个语音账号；如果输入框旁同时出现两个麦克风，按喜好用其中一个即可，不要同时录。

## 安装

目前没有发布到 npm，从 git 或本地 tarball 装。

```sh
# 1. 装进你的 profile（把 desktop 换成你自己在用的 profile 名）
dsh plugin --profile desktop add github:Eben-Ma/dsh-voice-weld

# 或者装本地打出的 tarball（路径换成你自己的，不要带空格）：
# dsh plugin --profile desktop add file:E:/path/to/dsh-voice-weld-0.3.0.tgz

# 2. 让它作为 bundle 被加载：编辑该 profile 的 package.json，
#    把 "dsh-voice-weld" 加进 dsh.profile.bundles 数组
# 3. 完全退出 DSH 再打开；客户端插件需要刷新页面才会出现按钮
```

第 2 步容易漏：**只装依赖不会加载插件**，bundle 列表里有名字才会被挂上。

## 配置 API Key

Key 只存在宿主进程里，浏览器（前端）从头到尾不碰它——所以设置页里没有填 Key 的输入框，这是刻意的。

两种给法，任选一种：

**方式一：环境变量**（临时、适合调试）

```sh
DASHSCOPE_API_KEY=sk-你的key
```

**方式二：写进 DSH 凭据文件**（推荐）

编辑 `~/.dsh/.credentials.yaml`，在 `refs` 段加一行：

```yaml
refs:
  DASHSCOPE_API_KEY: sk-你的key
```

改完重启 DSH 生效。取不到 Key 时，点麦克风会直接提示「未找到 DASHSCOPE_API_KEY」，不会静默失败。

## 怎么用

1. 打开任意会话，点输入框**右侧**的麦克风
2. 说话，文字实时出现在草稿里；每轮都是在你已有内容后面**追加**，不会覆盖
3. 点停止（或按到时长上限自动停）——如果润色力度不是 0，这时会把口语整理成书面语
4. 想放弃这一轮：录音中按 `Esc`，或在「正在连接麦克风…」时再点一下麦克风——草稿还原到这一轮开始前
5. 正在「整理中」时按钮暂时禁用，等它出结果即可

## 设置

设置页里的「**语音输入（百炼）**」分区：

| 项 | 说明 |
|---|---|
| 整理力度（0–3） | `不改写` 只补标点；`轻度` 补标点、规范数字；`标准` 去口癖和重复、分句；`较强` 会合并被停顿切碎的半句、微调语序，但不增删信息 |
| 单次录音时长上限 | 1–60 分钟，默认 10。到点自动停止并提示，不会悄无声息地断 |
| 词表 / 上下文 | 最多 400 字，专有名词（人名、术语、产品名）写进去，识别时会优先选它们。保存后**下一次录音**生效 |

界面文案目前是中文硬编码（0.3.0 移除了从未用上的 i18n 词典）。

## 它稳在哪

- **长录音不会自己断**：分三层超时——建连 15 秒、空闲 120 秒看门狗，录音本身没有整体超时
- **不会越说越滞后**：音频按绝对时间轴推给上游，不靠逐帧 sleep 累加
- **识别侧死了不会假装在录**：上游断连或超时会收尾、保留已识别的文字、弹提示，而不是让红点一直亮
- **停止不截尾**：等待在飞的音频分片落地、把 pending 的尾巴补发完，再叫上游收尾
- **取消真还原**：Esc 后草稿回到本轮开始前，晚到的部分识别结果不会写回输入框
- **没有常驻进程**：随 DSH 启动、随 DSH 退出，不监听端口、不用开机自启
- **孤儿会话自动回收**：前端崩溃没来得及收尾的会话，识别完 5 分钟、仍在录 30 分钟后清掉
- **Key 不上前端**：只从宿主环境变量 / DSH 凭据文件读；路由走宿主统一的 `/api` 鉴权

## 已知限制

- 润色是**整段替换**：停止后才把草稿换成书面语，上屏时会跳一下（不是逐字改写）
- 纯网络抖动（超时但会话还在）只丢那一小段音频，前端不弹窗——避免每 200 毫秒报一次错
- 没有静音自动断句：只有手动停止或到时长上限才结束（说话中间停顿太多，自动断句会切碎）
- 时长上限只管单次录音，不跨轮记忆
- 只针对中文调过，其他语言的质量未验证
- 按钮和提示条用固定颜色值，不跟 DSH 明暗主题；是否每家主题下都够清楚未系统验证
- 没有导出 `.d.ts` 类型声明（旧的 tsc 产物已删，构建只出两个 js）

## 排错

| 症状 | 大概原因 |
|---|---|
| 按钮和设置分区一起消失，界面不报错 | 客户端包渲染期抛错。DSH 的插件加载器对渲染错误是**静默**的，槽位直接空白；先跑 `npm test` 的 client-boot 用例或看控制台 |
| 按钮根本不出现 | profile 的 `dsh.profile.bundles` 里没有 `dsh-voice-weld`，或没重启 DSH |
| 点了没反应、没有报错 | 宿主没重启（只刷新页面不够，`/api` 路由不会更新）；或 Key 没配上 |
| 说话有字但明显不准 | 词表没填；或网络丢帧 |
| 录了很久突然停、并提示「识别已中断」 | 上游断连。正常连说不会触发，看 DSH 日志里的 `asr socket closed` |
| 输入框旁有两个麦克风 | DSH 0.3 自带的官方语音输入与本插件各有一个，用你喜欢的一个 |
| 从外部 `curl` 打 `/api/voice-weld/start` 返回 401 | 正常：所有 `/api` 路由先过宿主鉴权，**401 不代表路由坏了** |

## 开发

```sh
npm install
npm run typecheck       # tsc 只检查，不出文件
npm run build           # 产出 lib/index.js（宿主）+ lib/client.js（前端）
npm test                # 19 个单元测试，不需要麦克风、不出网
npm pack                # prepack 会自动跑 typecheck + build + test
```

改代码前后必看的两条：

- `build.mjs` 里客户端那段必须是 `jsx: 'automatic'`（配 `jsxDev: false`）。esbuild 默认的 classic transform 会编成 `React.createElement`，而组件只 `import { useState } from 'react'`，渲染时直接 `ReferenceError: React is not defined`，**界面一个字都不报**。`_test/client-boot.test.ts` 是这条的护栏。
- 改了宿主侧（`src/index.ts`、`src/host/*`）必须整进程重启 DSH；只改客户端刷新页面即可。

架构、协议、扩展点见 [HANDOVER.md](HANDOVER.md)；怎么给非程序员的自己讲明白这个插件，见 [AUDIT.md](AUDIT.md)。

## 许可

[MIT](LICENSE)。LICENSE 保留的是上游（DeepSeek）的版权声明，修改部分同样以 MIT 发布。
