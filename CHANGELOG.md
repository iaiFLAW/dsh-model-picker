# Changelog

本项目的所有重要变更记录在此文件。格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [0.1.5] - 2026-12-27

DSH **0.4.0-rc.1** 兼容适配；运行时逻辑、Host 入口、locale 与槽位优先级均不变，更新 `engines.dsh` 并按 0.4 实际行布局放宽桌面宽档上限。0.1.4 已发布且不可覆盖，本版用于 DSH 0.4.x；仍在使用 DSH 0.3.x 的设备请继续使用并停留在 0.1.4。

### Fixed

- **DSH 升级到 0.4.0-rc.1 后插件被版本门槛拒绝**：v0.1.4 的 `engines.dsh` 原为 `>=0.3.0-rc.4 <0.4.0-0`，`plugin_manager` 对 `@iaiflaw/dsh-model-picker@0.1.4` 返回 `incompatible-version`、`runtimeVersion: 0.4.0-rc.1`；保存的 `enabled` 仍为 `true`，但 bundle 未加载、`rows` 为空，客户端槽位只有官方选择器生效。这是版本声明拒绝，不是 npm 安装损坏或 ModuleLoader 身份回归。`package.json` 的 `engines.dsh` 现声明 **`>=0.4.0-rc.1 <0.5.0-0`**，版本升至 **0.1.5**；重新安装 0.1.5 后插件立即在实时槽位注册（`priority: -1`、`active: true`），官方触发器保持 `priority: 0`、`active: false`（官方插件仍保持启用作为依赖）。
- **DSH 0.4 更长目录名在桌面宽屏被旧上限无谓截断**：0.4 官方模型标签形如 `DeepSeek V4.1 Flash (latest)`（28 字符，胶囊自然宽 255.33px）；v0.1.4 的宽档 `max(182px, calc(100cqw - 406px))` 在 DSH 最宽 654px 行只给 248px，导致宽屏也显示 `DeepSeek V4.1 Flash (lat…`，尽管该行完整胶囊仅需 499.33px。实测 0.4.0-rc.1 行内其它内容（左侧工具 + 发送按钮 + 列间距）约 244px，宽档预留改为 **`max(182px, calc(100cqw - 330px))`**，仍留约 86px 余量：宽档下限 588px 行给 258px、654px 行给 324px，新版 28 字符名称从 650px 窗口到宽屏完整单行，极长名称按 324px 上限省略。窄档（446–460px 的 182–196px）、基础规则与 `≤420px` 视口规则不变，窄窗口仍始终显示模型名、不出现横向溢出。`scripts/build-client.mjs`、`docs/preview.html` 与测试同步。

### Changed / Added

- **0.4.0-rc.1 升级指南与接口核查**：对照运行安装的升级指南摘要与 0.4.0-rc.1 官方源码，`conversation.input.model`（`single` / `session`）、owner `locked` / `useDocumentPortal`、`ModelSelectInjected`（`available` / `directory` / `load` / `resolveText` / `select`）、`ModelDirectory` 的 `store` / `getSnapshot` / `load` / `select`、`sessions.subagentAddress` 与 `locale.resolveText` 契约均保持兼容，`src/runtime.js` 无需改动。0.4 新增的可选 `ModelDirectoryState.retainedEffort` 与 `teamIcon` 触发子插槽本插件不依赖、不注册。`InputBar` 新增的 `.model` 包装计算为 `display:contents`、矩形 0，不改变 `.row` 的 `container-type:inline-size` 与插件容器查询；宿主 `data-model-compact` 及生成中隐藏 `.standardControls` 的行为不变。
- **测试**：更新宽档 CSS 断言，并新增 `DSH 0.4 compatibility` 回归（版本 0.1.5、`engines.node` / `engines.dsh` 精确范围、宽档公式及 258px > 255.33px、324px < 360px 边界）；测试总数 **40 → 41**，`npm run verify` 全部通过。
- **真实 DSH 0.4.0-rc.1 验证**：浅色 23 个宽度（1440–320px，含 700/680/670/660/650/648/640/620/600/580/540/520/510/500/480/420/390/360/320）与深色 17 个宽度的实机 DOM 扫描中，模型标签始终可见、装饰图标隐藏、档位可见、无横向溢出；650px 起完整显示新版 28 字符名称，540/420/390px 等宽度由宿主工具栏自然折行并继续显示模型名。真实交互验证模型弹窗打开、搜索过滤/清空、390×844 窄屏弹窗（374×620，左右各 8px）、`Esc` 退出动画与焦点归还；档位轨道展开/`Esc` 关闭且不打开模型弹窗；并经官方 `directory.select` 实际完成推理档位 `Max → Low → Max` 切换与恢复，无内联错误、无忙碌残留。`README.md`、`README.en.md` 与 `docs/01-requirements.md` 第 14 节记录本次适配与验证，所有版本/安装命令升至 0.1.5。
- **npm 0.1.5 发布与 registry 安装复验**：持久包级密钥助手发布成功，registry `latest` 指向 `0.1.5`，实际下载 tarball（1,906,164 bytes，37 文件）的 SHA-1 `14500456baff1df6a2a7b3c11d9b086b7b97321b`、SHA-512 integrity `sha512-oBSDJDhfDIjI4QWIMyUMWcSeLYRf3m8Dl7xzNwqk8EWB0nb2XSTZLjtZGLsWGaAwaOqreeCmjLjZLMYltTZLig==` 与本地打包及 registry `dist` 一致。全新隔离目录从 registry 安装 0.1.5 成功：安装副本 `engines.dsh` 正确、ModuleLoader id 为 `@iaiflaw/dsh-model-picker`、`client.js` 与工作区逐字节一致，副本 `check` 与 41/41 测试通过。本机 profile 移除开发挂载后经 `plugin_manager` 从 registry 安装 `0.1.5`（`application: applied`、`downloaded 1`、`added 1`），依赖精确为 `0.1.5`；实时 `conversation.input.model` 槽位再次确认本插件 `priority: -1`、`active: true`，官方触发器 `priority: 0`、`active: false`，真实页面复验胶囊、长名称与响应式布局。

## [0.1.4] - 2026-12-24

浏览器客户端模块身份修复；0.1.3 已发布且不可覆盖，本补丁取代 0.1.3 的 npm 安装包，紧凑模式模型名可见性修复完整保留。

### Fixed

- **npm 0.1.3 原包的浏览器模块 ID 与作用域包名不一致**：`0.1.3` 已把 `package.json.name`、`cordis.patch.yml` 与 npm 包名改为 `@iaiflaw/dsh-model-picker`，但 `scripts/build-client.mjs` 生成的 `window.__ModuleLoader__.load({ id: ... })` 仍写死旧名 `dsh-model-picker`（沿自未改名前版本）。DSH `0.3.0-rc.4` 以解析后的包名作为客户端模块身份，因此全新安装 0.1.3 后虽然 `plugin_manager` 返回 `enabled: true`、`application: applied`、`warnings: []`，实时 `conversation.input.model` 槽位却只有官方选择器生效，插件胶囊未注册（不是 npm 安装失败）。现在生成脚本从 `package.json.name` 读取模块 ID 并动态输出 `id: "@iaiflaw/dsh-model-picker"`；重建后的 `client.js` 注册名与包名完全一致，Host 入口、locale 命名空间 `dsh-model-picker`、槽位 `priority: -1` 与全部 UI/交互逻辑保持不变。

### Added

- **构建/打包/测试三层断言**：`buildArtifacts()` 在生成后断言 `client.js` 中恰有一个 `__ModuleLoader__.load` 且其 `id === package.json.name`（不一致时直接抛错，`npm run build`/`check:build` 均会失败）；`check:pack` 对实际打包的 `client.js` 再做同一断言；`test/client-bundle.test.mjs` 的 Node VM harness 以 `package.json.name` 校验 `__ModuleLoader__` 注册 ID，并新增独立回归（`id === '@iaiflaw/dsh-model-picker'`、不等于旧 `dsh-model-picker`、注册调用唯一、Host 入口仍以 `priority: -1` 占用 `conversation.input.model`）。
- 中英文 README 与 `docs/01-requirements.md` 第 13 节记录模块身份修复与三层校验；版本/安装命令升至 `0.1.4`。
- 真实安装闭环：修复后通过本地/registry 安装验证插件在 `conversation.input.model` 槽位为 `priority: -1`、`active: true`，官方触发器 `priority: 0`、`active: false`（官方插件仍保持启用作为依赖），复用 0.1.3 已有的容器分级/模型名可见性 CSS 修复。

## [0.1.3] - 2026-12-23

窄窗口模型名可见性补丁；无破坏性变更。0.1.2 已在此前发布并占用，npm 版本不可复用、已发布 tag/Release 不改写，因此本次修复使用 0.1.3。

### Fixed

- **DSH 紧凑模式下模型名称消失**：DSH 输入框控制行放不下时会给行加 `data-model-compact`，并设置 `--dsh-composer-model-text-display:none` / `--dsh-composer-model-icon-display:block` 将官方触发器压成纯图标；插件此前也读取这两个变量，导致窄窗口下胶囊退化成无标签星标。现在 `.mp-combo-model-label` 固定 `display:inline-block`（保留 `overflow:hidden`、`text-overflow:ellipsis`、`white-space:nowrap`、`min-width:0`），`.mp-combo-model-icon` 固定 `display:none`；模板与预览页同步，不再读取任何宿主紧凑变量。禁用/保存中状态仍保留模型名，只禁用交互。
- **中等窄宽度工具栏改善**：插件自有 `@container` 宽度分级与宿主 `container-type:inline-size` 行容器配合：基础 `max-width` 增加极窄余量项 `calc(100cqw - 48px)`；行内容宽 ≥588px 时用 `min(360px, 60vw, max(182px, calc(100cqw - 406px)))`（DSH 最宽 654px 行为 248px，普通模型完整、长模型与无档位长模型在 720px 以上保持单行）；行内容宽 446–460px 时用 `clamp(182px, calc(100cqw - 264px), 196px)`。模型名始终先省略，182px 下限在真实 13px 字体下保留约 `DeepSeek-V4…` 的可辨识前缀；更窄时宿主工具栏自然换行并保留更完整名称，不再隐藏成图标，也无横向溢出。

### Added / Changed

- `test/client-bundle.test.mjs`：新增紧凑模式回归，覆盖 client.js 与 `docs/preview.html` 的 label/icon 规则完全一致、三处源码不含宿主紧凑变量、两档 `@container` 规则与预览逐字同步、预览 `.pv-controls` 以 `container-type:inline-size` + `flex-wrap:wrap` 模拟 DSH 控制行、`locked` 状态仍渲染模型名、81 字符超长模型名完整保留于标签并带 `title`/`aria-label`。
- `docs/preview.html`：同步 CSS 与宿主式可换行 `.pv-controls` 容器（示例数据仍全部为虚构）；中英 README 与 `docs/01-requirements.md` 新增第 12 节，说明紧凑模式契约、宽度分级与实测结果；版本与安装命令升至 0.1.3。
- **真实 DSH 0.3.0-rc.4 验证**：720–320px 宽度扫描（浅/深主题）中 `data-model-compact` 仍由宿主设置，但插件模型标签始终可见、图标始终隐藏；真实无档位模型（39 字符）切换与恢复、81 字符长模型名实时布局压力均已实测；锁定/保存中预留态由组件回归断言验证；生成中宿主隐藏整个 `.standardControls`（模型槽位随官方触发器一同暂时隐藏并显示活动/停止控件）的既有行为由 DSH `InputBar` 源码与 DOM 结构核查，恢复空闲后胶囊正常显示。可见性修复经 `npm run verify`（39 项测试）与后续 CI 验证，视觉确认单行或自然两行均可接受。

## [0.1.2] - 2026-12-23

分发包名调整版本；UI、交互、架构与运行时行为与 v0.1.1 一致，非破坏性补丁升级。

### Changed

- **npm 作用域包名**：公共 npm 上不带作用域的 `dsh-model-picker` 已被其他项目占用，本插件改用唯一作用域包名 **`@iaiflaw/dsh-model-picker`**（npm 用户 `iaiflaw` 的作用域）；`package.json` 的 `name`、`cordis.patch.yml` 的 bundle 模块名同步更新，版本号升至 **`0.1.2`**，增加 `publishConfig.access: "public"`。
- **简化其他设备安装**：README/README.en 新增 npm 安装方式：`plugin_manager action=install_bundle target=@iaiflaw/dsh-model-picker@0.1.2`（或省略版本安装 latest）；由 DSH 通过 pnpm 从 registry 安装到 profile，**无需克隆、下载 zip、`npm install` 或本地构建**。GitHub 克隆、Release zip/tgz 与本地 `link:` 方式保留；本地 `link:` 依赖键改为作用域包名，旧不带作用域的本地包 `dsh-model-picker` 需先移除避免重复占用槽位。
- `scripts/check-pack.mjs` 增加一致性检查：`package.json` 必须保持 `@iaiflaw/dsh-model-picker` 且 `publishConfig.access === 'public'`，`cordis.patch.yml` 的 bundle 行 `name` 必须与包名一致。

### Added

- 包发布到公共 npm registry：**`@iaiflaw/dsh-model-picker@0.1.2`**（npm 页面：https://www.npmjs.com/package/@iaiflaw/dsh-model-picker）；由维护者 `npm login` 后手动发布，CI 不自动执行 npm publish。
- GitHub 对应发布 `v0.1.2` tag 与 Release（zip/tgz 资产），CI 继续以 Ubuntu + Windows × Node 22 + Node 24 验证。

## [0.1.1] - 2026-12-23

v0.1.0 开源发布后的质量审查与加固版本。保持现有 UI、交互、架构与功能不变，不包含破坏性变更。

### Fixed

- **异步切换覆盖偏好（竞态）**：`attemptModelSelect` 与 `switchEffort` 的成功回调不再使用点击时捕获的旧 `prefs` 快照；`recordRecent` 现在以函数式更新合并到最新的共享偏好。其他会话在模型/档位切换进行期间新增的收藏、隐藏渠道等偏好不会被迟到的回调覆盖。
- **同实例并发重复提交**：模型与档位切换增加同步的在途锁；在 React 重新渲染之前连续触发同一操作只会发起一次 `select`。无论失败为 `{ ok: false }`、Promise rejection 还是同步抛错，锁与忙碌状态都会释放，当前模型/档位保持不变，并可从头重试。
- **收藏排序**：收藏列表及「全部模型」中的收藏组现在严格保持最新收藏在最前（此前收藏排序退化为目录自然顺序）；搜索同分时也按收藏时间顺序作为 tie-breaker。
- **响应式预览**：`docs/preview.html` 的示例外壳支持窄屏（隐藏示例侧栏、压缩内容），保证发布预览与响应式检查在手机宽度下仍有意义（未改变插件实际 CSS 与 UI）。

### Security / Privacy

- 重写 `scripts/check-privacy.mjs` 隐私门禁：
  - 通过 `git ls-files` 覆盖**全部 Git 跟踪及未忽略的文本文件**，包括 `src/`、`scripts/`、`test/`、文档、`docs/prototype.html`、`docs/preview.html`、README/CHANGELOG 与 `.github/workflows/ci.yml`；在无 `.git` 的发布包中安全回退到目录遍历。
  - 检查**完整可达 Git 历史**：`rev-list --objects --all` + `cat-file --batch` 扫描所有历史 blob、提交消息与 tag 注释；浅克隆直接判定失败并提示 `fetch-depth: 0`。
  - 检查**截图元数据**：PNG 的 `tEXt` / `zTXt` / `iTXt` / `eXIf` / `tIME` 等文本或 EXIF 元数据块；JPEG 的 APP1/APP2/APP13/COM 元数据块；当前 12 张发布截图不含任何元数据块。
  - 新增检测：RFC1918 私网、link-local、CGNAT、IPv6 ULA/link-local 与私有主机名（`.local` / `.internal` / `.lan` / `.home.arpa`）；更多常见 Token / API Key（OpenAI/Anthropic、GitHub classic/fine-grained、Slack、Discord webhook、Google API/OAuth、AWS、Stripe、npm、GitLab、Hugging Face、JWT、私钥块、硬编码 Bearer、URL 内嵌凭据、通用 secret 赋值）；个人社交链接与联系方式（Bilibili、微博、X/Twitter、TikTok/抖音、Instagram、Telegram、Reddit、知乎、掘金、LinkedIn、个人邮箱、QQ 群/号、微信号）；同时允许公开项目链接、官方文档链接、占位符与 loopback。
  - **失败输出完全脱敏**：只打印相对路径、行号、规则名、匹配长度/元数据块类型，绝不回显匹配文本、行摘录、原始密钥或 Git stderr；新增 `test/privacy-scanner.test.mjs` 使用运行时拼接的假密钥验证检测覆盖、历史/元数据扫描与日志脱敏。
- `docs/preview.html` 加入隐私扫描目标；`test/privacy-scanner.test.mjs` 通过运行时拼接夹具，测试文件自身不包含字面量密钥。

### Compatibility & Resilience

- 对照 DSH Desktop `0.3.0-rc.4` 内置的 `dsh-client-ui-model-selection`、`dsh-client-ui-slots`、`dsh-client-ui-conversation` 与 `dsh-client-ui-session` 核查接口：`conversation.input.model` 单槽 owner props（`locked`、`useDocumentPortal`）、`ModelDirectoryResolver.directoryFor` / `ModelDirectory.store/load/select`、`sessions.subagentAddress` 的 `undefined` 与 `{ mode: 'continuable' }` 语义。
- 进一步对齐官方形态：仅在 `modelDirectories` 实际可用时通过 `ctx.inject(['slots', 'modelDirectories'])` 注册输入框座位；官方模型选择插件缺失/停用时不再抛错或抢占槽位。每个会话的 `directoryFor`、store、`load`/`select` 缺失或抛错时返回禁用的无副作用占位胶囊；`sessions.subagentAddress` 缺失/抛错时禁用；`resolveText` 抛错时回退到原始字符串；`load()` 的同步异常/拒绝被安全吞并并反映到 store。
- `package.json` 增加 `engines.dsh: >=0.3.0-rc.4 <0.4.0-0`（保留 `engines.node >= 22`），并补充 `repository` / `homepage` / `bugs` 元数据。
- 新增并发、状态恢复与安全降级回归测试：迟到成功回调合并其他会话偏好变更、重复模型/档位点击、rejection / 同步抛错后重试、缺失/畸形服务、加载拒绝等。

### Added / Tooling

- 新增 `.github/workflows/ci.yml`：Ubuntu + Windows × Node 22 + Node 24 矩阵，覆盖生成的制品一致性检查（`check:build`）、语法检查（`check:syntax`）、`npm pack --dry-run` 清单与许可证检查（`check:pack`）、`npm test`（含完整历史隐私门禁）以及构建后 `git diff --exit-code`。checkout 使用 `fetch-depth: 0`。
- 新增 `scripts/check-build.mjs`：在不写磁盘的情况下重新生成 `client.js`、`locale/*.json` 并与已提交文件逐字节比较；`scripts/build-client.mjs` 导出 `buildArtifacts({ write })`。
- 新增 `scripts/check-syntax.mjs`：对全部 JS/MJS 源文件、脚本、测试与生成产物执行 `node --check`。
- 新增 `scripts/check-pack.mjs`：解析 `npm pack --dry-run --json`，核验发布清单包含所有源码/测试/文档/截图/许可，拒绝任何未声明或隐藏的 CI/本地文件，核验 DSH bundle 元数据、`engines` 与 MIT 许可证关键条款完整性。
- `package.json` 的 `files` 扩展为完整源码、脚本、测试、文档与截图，新增 `check`、`check:build`、`check:syntax`、`check:pack`、`verify` scripts；版本号由 `0.1.0` 升至 `0.1.1`。
- 新增多会话偏好同步：同一标签页内多个会话实例通过共享监听器实时同步；不同标签页通过 `storage` 事件采纳新偏好并保证不覆写 local storage 当前状态；非法 JSON 与无关 key 被安全忽略。
- 新增移动端 CSS 回归断言；使用 `docs/preview.html` 在 390×844、360×640、320×568 视口实测插件胶囊、推理轨道和弹窗均在视口内（弹窗左右各 8px、轨道 4px 间距、窄屏胶囊/轨道尺寸）。

### Documentation

- 重写中英文 README：明确**官方模型选择插件必须保持启用**、已验证的 DSH 版本与 API 契约、GitHub/Release 安装、手动 `link:` 安装、卸载/还原步骤、集合与最近排序、响应式与已知限制。
- 新增 `CHANGELOG.md`；更新 `docs/01-requirements.md`（v0.1.1 质量加固记录）。
- 发布截图保持 12 张（实际插件 CSS + 虚构示例数据，不含真实 DSH 会话截图）。

## [0.1.0] - 2026-12-23

首个公开版本。

### Added

- 单一「模型 · 档位」胶囊：左区选模型、右区切推理档位，统一 30px 高度、最大 `min(360px, 60vw)` 宽，共用旋转箭头。
- 双栏 Spotlight 模型选择弹窗：全部模型 / 收藏 / 最近使用 / 渠道列表、跨渠道多关键词搜索、收藏与最近使用、按模型记忆档位、悬停隐藏渠道与恢复、`/model` 兼容保留。
- 推理档位悬浮胶囊轨道：紧贴胶囊上方 4px，带滑块与键盘 `←/→` 操作。
- 统一动效：模型弹窗 250ms 展开 / 160ms 收起、遮罩 200ms / 160ms；推理轨道 200ms / 140ms；支持 `prefers-reduced-motion`。
- 中/英文自动跟随、深浅主题、响应式样式、零广告/零测速/零遥测；偏好仅存浏览器 `localStorage`。
- 12 张实际插件 CSS + 虚构示例数据的发布截图与独立预览页 `docs/preview.html`。
- 初始 20 项 `node:test` 测试、隐私扫描脚本与 GitHub Actions 之前的本地检查流程。

[0.1.5]: https://github.com/iaiFLAW/dsh-model-picker/releases/tag/v0.1.5
[0.1.4]: https://github.com/iaiFLAW/dsh-model-picker/releases/tag/v0.1.4
[0.1.3]: https://github.com/iaiFLAW/dsh-model-picker/releases/tag/v0.1.3
[0.1.2]: https://github.com/iaiFLAW/dsh-model-picker/releases/tag/v0.1.2
[0.1.1]: https://github.com/iaiFLAW/dsh-model-picker/releases/tag/v0.1.1
[0.1.0]: https://github.com/iaiFLAW/dsh-model-picker/releases/tag/v0.1.0
