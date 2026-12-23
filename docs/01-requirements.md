# dsh-model-picker 需求规格书（v1.2 紧凑胶囊与动效定稿）

> 状态：已完成开发、实机验证、v0.1.1 开源发布质量加固与 v0.1.2 作用域 npm 包分发；v1.1 将推理档位移出模型弹窗，v1.2 进一步把「模型胶囊 + 推理胶囊」合并为单一「模型 · 档位 ⌄」胶囊（左区选模型、右区切档位），为模型弹窗补齐与推理轨道一致的平滑展开/收起动效；v0.1.1 加固并发偏好合并、隐私门禁、依赖缺失降级、CI 与打包检查（第 10 节）；v0.1.2 改用唯一作用域包名 `@iaiflaw/dsh-model-picker` 发布 npm（第 11 节）。本文件顶部及第 8–11 节优先于旧版交互描述。
> 包名：`dsh-model-picker` ｜ 许可：MIT ｜ 目标运行环境：DSH `0.3.x`（Web / Desktop 客户端）

## 1. 背景与问题定义

当前使用的第三方插件 `dsh-model-master`（v1.1.2，已停止维护）与 DSH 原生模型选择器都存在明显痛点：

### 1.1 老第三方插件的问题（基于源码核实）

- **界面臃肿、广告贴片**：弹窗头部堆叠「检查更新、TOP100、主题、ZH、清除测速、ESC」等大量按钮；内嵌原作者头像 + 「点个 ★」求星卡片、B 站个人空间链接、其他插件互推链接、特效滑块等非核心负担。
- **接管方式脆弱**：既用 `capture` 阶段全局 DOM 点击拦截 + `__reactFiber$` 内部属性嗅探劫持原生按钮，又在 `conversation.input.right` 和 `conversation.input.model` 重复注册，未使用官方槽位优先级机制。
- **状态与重试混乱**：自带乐观覆盖状态、多层 fallback 重试（props.select → modelDirectories → remote.session.selectModel）及自行拉取的后端兜底目录，容易与真实会话投影不同步。
- **外部数据依赖重**：TOP100 依赖抓取 OpenRouter / Artificial Analysis / Design Arena 榜单并定时同步。

### 1.2 DSH 原生模型选择器的不足

- 原生组件采用「根菜单 → 模型子菜单 → 推理档位」的钻取式交互，选一个模型并指定档位要点多次。
- 缺少收藏置顶、最近使用、隐藏闲置供应商等面对「多渠道、多模型」场景的收敛手段。

## 2. 产品定位与边界（已与用户确认）

### 2.1 一句话定位

> **只做选模型**：干净、无广告、零重绘内耗，3 秒在十几个渠道、上百个模型中找到并切换目标。

### 2.2 用户已拍板的四项决策

| 决策项 | 结论 |
| --- | --- |
| 测速功能 | **彻底砍掉**。不做单模型测速、批量测速、TTFT/TPS 展示、按速度排序，也不需要任何 Host 侧 LLM 调用或测速路由。 |
| UI 大方向 | **方向 A：Spotlight 居中弹窗 + 左栏渠道列表 + 右侧模型列表**（不做横向挤压滚动的渠道标签页，不做钻取二级菜单）；**模型名旁另设独立的推理档位胶囊**。 |
| 首版 P0 功能 | 核心切换 + 搜索 + **隐藏不常用供应商** + **面板内直接切推理档位** + **收藏星标与最近使用**。 |
| 全局快捷键唤起 | **不纳入首版 P0**（弹窗内完整键盘导航保留；不抢占系统/编辑器快捷键）。 |
| 插件包名 | `dsh-model-picker` |

### 2.3 非目标（明确不做）

- ❌ 测速 / 延迟 / 吞吐排行、跑分 TOP100 外部榜单抓取。
- ❌ 作者头像、求星卡片、社交链接、插件互推、检查更新轮询、任何遥测。
- ❌ 推理档位特效滑块、粒子动画、独立皮肤中心（严格跟随 DSH 原生 `--dsw-*` 主题变量，支持明/暗主题）。
- ❌ 全局 capture 点击劫持、`__reactFiber$` 嗅探、多路径 select fallback。
- ❌ 读取或存储 API Key、读取私网端点配置（不接触 `llm-pi-ai` 配置原文，只消费官方目录快照）。
- 多语言：仅简体中文 + English（通过 DSH `locale` 服务注册词条并跟随界面语言）。

## 3. 技术方案（可行性已验证）

| 维度 | 方案 | 已核实依据 |
| --- | --- | --- |
| 接管位置 | 只注册 `conversation.input.model` 单一槽位，**`priority: -1`** | `SlotCore` 对 `single` 槽位按 priority 升序取最小者渲染；官方 `ModelSelect` 默认 `priority: 0`。声明同名 `children`（`.label` / `.options` / `.pane`）保证子槽位不丢。不碰 `conversation.input.right`。**绝不禁用 `@deepseek-ai/dsh-client-ui-model-selection` 包本身**（它的 `apply` 还提供 `ModelDirectoryResolver` 目录同步服务与 `/model` 斜杠命令，保留它可让 `/model` 原生命令零成本继续可用）。 |
| 打包形态 | **纯客户端插件 + 极简 Host 空壳**（或仅声明 entry 的 Host `index.js`），`window.__ModuleLoader__.load` 原生工厂函数，零构建工具、纯 `React.createElement` | 已验证的本地纯客户端插件结构；`package.json` 声明 `dsh.bundle.patch` 与 `dsh.client`（`platform: "web"`），`cordis.patch.yml` 仅一条 `insert`（`id: model-picker`, `name: dsh-model-picker`）。安装即生效，无需 esbuild/vite。 |
| 模型目录 | 直接使用槽位注入的 `directory` store（`subscribe` / `getSnapshot`）、`load()`、`select(selection)`、`available` | 官方 `ModelDirectoryResolver` 已自动监听 `llm/adapters-updated`、`models-updated`、`settings/document-updated`、`credentials/*` 事件，切换时底层调用正确的 `remote.session.selectModel` 或 `subagents.selectModelByUser` 并同步会话投影。 |
| Props 对齐 | 接收 `{ locked, available, directory, load, select, resolveText, t }`（子槽位用 `renderSlot` 渲染） | 与官方 `ModelSelect` 入参完全一致，保证「保持屏幕常亮/移动设备标签」等外层 wrapper 传入的 `locked` 生效。 |
| 触发器胶囊 | **单一「模型 · 档位」胶囊**：左区只显示模型显示名，点击打开模型弹窗；细点 `·` 分隔；右区显示强度条图标 + 当前档位短标签 + 单一下拉箭头，点击在胶囊上方 4px 展开悬浮胶囊轨道；无推理能力模型只显示左区和箭头 | 外层 `.mp-combo` 总高 30px、最多 `min(360px, 60vw)` 宽，复用官方 CSS 变量（`--dsh-composer-model-text-display` 等紧凑模式兼容）。 |
| 弹窗挂载 | 组件内 Portal 到 `document.body`（优先使用宿主传入的 `useDocumentPortal` 若有），遮罩点击 / `Esc` 关闭并归还焦点到触发器 | 避免被 docked composer 的 `overflow` 裁剪。 |
| 状态真实性 | 完全消费 `directory` 快照的 `current`、`pending`、`status`、`routable`；`select()` 返回 `{ ok: false, error }` 时展示真实错误（如 `session/writer-held` → 当前会话被占用） | 不做假成功乐观覆盖；成功后立即更新最近使用并关闭面板。 |
| 偏好持久化 | `localStorage` 单 key：`dsh-model-picker:prefs:v1`（`favorites: string[]`、`recents: {key, at}[]`、`hiddenProviders: string[]`、`lastEffortByModel: Record<string,string>`） | key 格式 `${provider}::${model}`。仅存偏好，无敏感信息；存储损坏时安全降级为空偏好。 |

## 4. 功能需求（P0 详细定义）

### 4.1 输入框统一胶囊（v1.2）
- 左区显示当前模型名（`model.name || model.id`），点击只用于展开/收起模型选择弹窗；右区紧邻细点分隔符显示当前生效档位短标签（`Off / Min / Low / Med / High / XHigh / Max`）和强度条图标。无推理档位的模型不显示分隔点和右区，只保留模型名与箭头。
- 点击右区在胶囊上方 4px 处展开/收起紧凑悬浮胶囊轨道（不打开模型弹窗、无全屏遮罩、无暗色提示条）；轨道滑块平移选中，失败时在轨道内显示红色内联错误并回退。
- `state.pending` 非空时显示旋转指示并禁止重复选择；`locked` 或 `available === false` 时禁用胶囊的两个分区并显示原生提示。

### 4.2 Spotlight 主面板（方向 A）
- **尺寸**：宽 `min(780px, calc(100vw - 32px))`，高 `min(540px, calc(100dvh - 64px))`，垂直居中略偏上（top ≈ 14vh）。
- **顶部搜索栏**：
  - 放大镜图标 + 大号输入框（自动聚焦）+ 一键清空按钮（有关键词时）+ `Esc` 关闭按钮。
  - 搜索范围：模型 `name`、模型 `id`、渠道 `name`、渠道 `id`；不区分大小写；支持**空格分隔多关键词**（如 `kimi max`、`claude sonnet` 需全部命中）。
  - 搜索时默认跨**所有未隐藏渠道**检索（即使当前左栏选中了某渠道，也可提供「仅在当前渠道搜索」的轻量开关，默认全局搜索更直觉——原型中演示默认行为）。

### 4.3 左侧栏（宽 196px）
- 三个固定视图：
  - **全部模型**（右侧显示未隐藏模型总数）
  - **收藏**（星标数）
  - **最近使用**（最多 10 个，按最近成功切换排序；空时显示占位说明）
- 分隔标签「渠道」+ 各渠道行：
  - 显示渠道名 + 模型数 + 当前模型所在渠道的圆点标记。
  - 点击切换右侧为该渠道模型列表（再点或点「全部模型」返回全部）。
  - 鼠标悬停（或键盘聚焦）时才显示「隐藏此渠道」小眼睛图标，同时以 `visibility: hidden` 隐藏数量文本，确保两者不重叠；点击即隐藏。当前渠道若正在被使用也可隐藏（仅影响浏览过滤，不影响已选模型运行）。
- 左栏底部：**「已隐藏渠道 (N)」**折叠栏：
  - 展开后列出已隐藏渠道，点击某行即恢复显示（或悬停点恢复图标）。
  - 提供「全部恢复」小按钮（N>0 时）。

### 4.4 右侧模型列表
- 行结构（单行高 46–52px，一屏可见约 8–9 行）：
  - 星标按钮：点击切换收藏（空心星 ↔ 实心琥珀星），不触发模型切换。
  - 主信息：模型显示名（15px/13px 主色）+ 官方 `badge`（若有）+ 当前模型勾选图标。
  - 次信息：等宽小字 `model.id`（若与 name 不同）或渠道名。
  - **不在模型行内放档位控件（v1.1 起）**：弹窗只负责切换模型。支持推理的模型行仅在最右侧显示一个静态、不可点击的「推理」小标签（`mp-reason-tag`）；点击任意模型行直接按「记住的档位 / Provider 默认档位」切换到该模型并平滑收起弹窗。推理档位统一由统一胶囊的右区切换。
- 默认排序：
  - 「全部模型」空搜索时：当前使用模型置顶（或标记）→ 收藏模型 → 最近使用 → 按渠道自然顺序；有搜索词时按匹配相关度（名称前缀 > 名称子串 > ID 子串 > 渠道名匹配）排列。
- 当前模型若 `routable === false`（渠道缺 Key 等），行内/顶部给出轻量警示提示但不阻塞查看。
- 加载/错误态：`status === 'loading'` 且空列表时显示骨架/提示；`failures` 非空时在顶部显示可折叠的「部分渠道加载失败」提示与「重试」按钮（调用 `load()`），不遮挡已可用模型。

### 4.5 键盘交互（面板内）
- 模型弹窗内：`↑` / `↓` 在可见模型行间移动高亮（自动滚入视野）；`Enter` 切换到当前高亮模型（使用其默认/记忆档位）；`Ctrl/Cmd + D` 或行内星标按钮切换收藏；`Esc` 播放退出动画后卸载弹窗并焦点回到统一胶囊左区。
- 推理档位胶囊展开时：`←` / `→` 在档位选项间移动焦点，`Enter` 确认切换，`Esc` 收起胶囊轨道并焦点回到推理胶囊；点击外部区域也会收起轨道。
- 重新打开模型弹窗时清空上一次的搜索词与渠道筛选，回到「全部模型」视图。

### 4.6 切换反馈（v1.1）
- 模型切换：调用 `select({ provider, model, reasoningEffort? })`。失败时模型弹窗保持打开，顶部内联错误条展示真实错误并支持重试；成功时记录 `recents`/`lastEffortByModel` 并关闭弹窗，模型胶囊立即反映新模型。**不再显示暗色悬浮 toast**（旧版黑框提示已彻底移除）。
- 推理切换：调用 `select({ provider: current.provider, model: current.model, reasoningEffort })`。调用期间推理胶囊显示旋转指示，胶囊轨道游标立即平滑滑到目标档位；成功时游标保留、轨道收起、推理胶囊轻弹高亮反馈并写入偏好；失败时游标回退、轨道保持展开并在轨道内显示内联错误，不打开模型弹窗、不显示黑色提示条。

## 5. 视觉规范

- 全部颜色、圆角、阴影、字号使用 DSH `--dsw-alias-*` / `--dsw-static-*` / `--dsw-radius-*` / `--dsw-elevation-prominent` 变量，自动适配 `body[data-ds-dark-theme]` 深色模式。
- 圆角：弹窗 `16px`（`--dsw-radius-lg`）、模型行与输入框 `10–12px`、小胶囊 `6–8px`。
- 无外部字体/图片请求，无 Emoji 堆叠（用简洁内联 SVG 图标：放大镜、星、勾选、眼睛、关闭、警告、箭头）。

## 6. 开源与隐私安全规范（GitHub 就绪）

1. 仓库代码、测试、文档、注释、示例截图**零个人真实路径**（不出现真实 Windows 用户目录、本机盘符绝对路径、私网地址或带端口 loopback 等真实值）、**零 Token/Key/Cookie/QQ 号**、**零个人社交账号链接**。隐私门禁的具体检测类别见 `scripts/check-privacy.mjs` 与第 10 节。
2. README 安装路径统一写 `<你的插件目录>` / `link:../dsh-model-picker` 通用相对写法；截图与原型全部使用虚构/公开通用模型与供应商名（如 `OpenAI`、`Anthropic`、`DeepSeek`、`OpenRouter`、`Local Lab` 等 12 个渠道与公开模型名）。
3. 附带 `scripts/check-privacy.mjs`（或单测内断言）在提交前扫描隐私正则与敏感词，以及 Node 内置 `node:test` 单元测试覆盖过滤/排序/搜索/偏好逻辑。
4. 安装文档明确提示：**同时只启用一个 `conversation.input.model` 替换插件**（使用本插件请在 profile 中移除或停用 `dsh-model-master`）。

## 7. 里程碑

1. **阶段 1（已完成）**：需求定稿（本文档）。
2. **阶段 2（已完成）**：交付 `docs/prototype.html`（初版方向 A 视觉原型，历史留档；最终交互以第 8 节 v1.1 为准），用户确认布局与交互细节。
3. **阶段 3（已完成）**：实现插件包 → 在本机 profile 中停用 `dsh-model-master`、以 `link:` 挂载 `dsh-model-picker` → 实测验证并截图；v1.1 已按反馈完成独立推理胶囊改造并重新实测。
4. **阶段 4（已完成）**：`README.md`（中英）+ `LICENSE` (MIT) + 隐私扫描 + 干净 git 提交；已推送到 GitHub 公开仓库 `iaiFLAW/dsh-model-picker`，发布 `v0.1.0`、`v0.1.1` 与 `v0.1.2` 的 tag / Release；`v0.1.2` 同时以作用域名 `@iaiflaw/dsh-model-picker` 发布到 npm。

## 8. v1.1 交互优化修订记录（2026-12-23）

根据首版实机截图后的反馈进行以下调整：

1. **模型弹窗职责收窄**：居中双栏面板仅在点击模型名胶囊时出现，只用于切换模型；移除了面板内所有可点击的推理档位胶囊及底部档位文案。
2. **独立推理档位胶囊**：输入框工具行新增紧邻模型名的胶囊（带强度条图标 + 当前档位短标签 + 下拉箭头）。点击后只在上方浮出一个胶囊轨道，选项等高 46px（极窄屏 38px）；选中背景使用主题 `--dsw-alias-button-info-fill` 的柔和混合色与滑块（`mp-effort-glider`），通过 CSS transform 平滑过渡；切换成功时有轻弹光晕反馈，整个流程无全屏遮罩、无大弹窗。
3. **移除暗色 toast bug**：旧版成功提示使用 `--dsw-alias-label-primary` 作背景，在浅色主题下表现为遮挡输入区的莫名黑框。v1.1 已删除 `mp-toast` / `mp-body-toast` 及其状态与定位 CSS，改为推理胶囊自身动画与内联错误提示。
4. **修复渠道行重叠**：旧版补充样式把所有渠道行的隐藏眼睛按钮设为常驻 `display: flex`，与模型数量文字重叠；v1.1 恢复为仅在 `:hover` 或 `:focus-visible` 时显示眼睛按钮，并在悬停/聚焦时隐藏数量文本，长渠道名以省略号截断，不重叠。
5. **搜索框焦点样式**：覆盖宿主全局输入框焦点轮廓，避免弹窗搜索框出现生硬的蓝色方框。

## 9. v1.2 紧凑统一胶囊与弹窗动效（2026-12-23）

根据实机截图后的第二轮反馈（「两个胶囊并排看着有点散，宽度也占地方」「模型弹窗很生硬」）进行以下调整：

1. **单一「模型 · 档位 ⌄」胶囊**：原模型胶囊与推理胶囊合并为 `.mp-combo` 外层胶囊（最多 `min(360px, 60vw)` 宽、高 30px、`999px` 圆角、统一浅蓝底与描边）。内部由细点 `·` 分为两个可点击分区：
   - 左区 `.mp-combo-model`（模型名，可省略号截断）点击打开/关闭模型弹窗，`aria-haspopup="dialog"`；
   - 右区 `.mp-combo-effort`（强度条图标 + 当前档位短标签 + 单一下拉箭头）点击展开/收起推理胶囊轨道，`aria-haspopup="listbox"`；
   - 两个分区合用一个旋转箭头（`.mp-combo.open` 时旋转 180°），悬浮与展开各自分区有轻量高亮，保持一体视觉；无推理能力的模型仅显示左区与箭头，不显示分隔点与右区。
2. **推理轨道贴近输入框与动效统一**：
   - 推理轨道定位改为相对统一胶囊右区中心，底边距离胶囊顶边仅 **4px**（原 8px），更贴近输入框；
   - 展开动画 `mpEffortPopIn` 200ms（`cubic-bezier(.22,.9,.3,1)`）：从下方 5px、缩放 `.94` 淡入，70% 处轻微回弹到 `1.015`，最终落位 `1`；
   - 收起动画 `mpEffortPopOut` 140ms（`cubic-bezier(.4,0,.6,1)`）：淡出并下移 4px、缩放回 `.94`，随后卸载（140ms 退出计时）。
3. **模型弹窗平滑展开/收起**：新增外层 `.mp-modal-frame` 承担宽度/高度与动效，内层 `.mp-modal` 保留外观与错误抖动：
   - 遮罩 `.mp-overlay` 200ms 淡入 / 160ms 淡出；
   - 弹窗展开 `mpModalIn` 250ms（`cubic-bezier(.22,.9,.3,1)`）：从 `translateY(14px) scale(.955)` 淡入，72% 处轻微回弹到 `translateY(-2px) scale(1.008)`，最终归位；
   - 收起 `mpModalOut` 160ms（`cubic-bezier(.4,0,.6,1)`）：下移 7px、缩放至 `.97` 淡出；关闭后仍保留 170ms 执行退出动效再卸载，并把焦点归还左区按钮；
   - 错误时仍可在内层 `.mp-modal--shake` 上抖动，不与外层进出场动画冲突；`prefers-reduced-motion: reduce` 时动画时长降到 `.01ms`。
4. **盒模型与紧凑尺寸**：为插件所有子树显式设置 `box-sizing: border-box`，确保统一胶囊总高精确为 30px（内部分区 26px），不因宿主缺少全局 box-sizing 规则而膨胀到 36px。

## 10. v0.1.1 开源发布质量审查与加固（2026-12-23）

v0.1.0 发布后的非破坏性质量加固，UI、交互、架构与功能保持不变：

1. **异步偏好竞态修复**：`attemptModelSelect` / `switchEffort` 的成功回调改用函数式更新 `recordRecent(current => ...)` 合并最新共享偏好，不再覆盖其他会话在切换进行期间新增/修改的收藏、隐藏渠道等；新增共享偏好缓存与跨标签页 `storage` 事件同步。同一实例的模型/档位选择增加同步在途锁，重复点击不会并发发起多次 `select`；`{ ok:false }`、Promise rejection、同步抛错都释放忙碌状态并允许重试。
2. **排序核查**：`toggleFavorite` 新收藏置前；`computeVisible` 在「全部模型」「收藏」及搜索同分时按收藏顺序排序，「最近使用」按最新在前且去重封顶；补充纯函数与 UI 回归测试。
3. **隐私门禁加固**：`scripts/check-privacy.mjs` 覆盖全部 Git 跟踪/未忽略文本（含文档、原型、预览页、CI）、完整 Git 历史（blob + commit/tag 消息，浅克隆失败）以及 PNG/JPEG 元数据；新增 RFC1918 私网、link-local、CGNAT、IPv6 私有段、私有主机名、常见 Token/API Key、URL 凭据、secret 赋值、个人社交链接/联系方式检测（loopback 作为非敏感示例地址不拦截）；**失败输出只含路径/行号/规则/长度，不含匹配内容**；新测试在运行时拼接假密钥并验证日志脱敏。
4. **DSH 0.3.0-rc.4 接口核查与安全降级**：确认 `conversation.input.model` 槽位、`ModelDirectoryResolver`/`ModelDirectory`、`sessions.subagentAddress` 与 `useDocumentPortal` 的当前契约；官方 `modelDirectories` 缺失时不注册槽位不抛错；`directoryFor`/store/`load`/`select` 畸形或抛错时返回禁用的无副作用占位；`package.json` 增加 `engines.dsh`；README 明确官方模型选择插件必须保持启用并给出安装/卸载步骤。
5. **CI / 打包**：新增 `.github/workflows/ci.yml`（Ubuntu + Windows × Node 22 + Node 24，fetch-depth: 0）运行构建产物一致性、语法、`npm pack --dry-run` 清单/许可证与 `npm test`；新增 `check:build`、`check:syntax`、`check:pack` scripts；`files` 含源码/脚本/测试/文档/截图，LICENSE 核验完整 MIT 文本。
6. **响应式**：预览页在 390×844、360×640、320×568 视口实测胶囊、轨道与弹窗均在视口内；真实手机触摸未验证（如实保留为限制）。

## 11. v0.1.2 作用域 npm 分发（2026-12-23）

功能、UI、交互与运行时行为与 v0.1.1 完全一致，仅调整分发包名与发布渠道：

1. npm 公共 registry 上裸名 `dsh-model-picker` 已被其他项目占用（已有 1.0.2），本插件不能使用该裸名发布；改用维护者 npm 作用域下的唯一包名 **`@iaiflaw/dsh-model-picker`**（npm 用户 `iaiflaw`，scope 可用）。`package.json` 的 `name`、`cordis.patch.yml` 中 bundle 行的 `name` 与 `publishConfig.access: "public"` 同步更新；版本升至 **`0.1.2`**。
2. `scripts/check-pack.mjs` 增加包名/作用域/bundle 行模块名一致性断言（`cordis.patch.yml` 的 `name` 必须等于 `package.json` 的 `name`；`publishConfig.access` 必须为 `public`）。
3. 其他设备可通过 DSH 的 `plugin_manager action=install_bundle target=@iaiflaw/dsh-model-picker@0.1.2`（或省略版本安装 latest）直接由 pnpm 从 npm registry 安装，无需本地 clone、下载 zip、`npm install` 或本地构建；GitHub 克隆、Release 附件与本地 `link:` 方式仍保留，本地 `link:` 的依赖键改为作用域包名。
4. 中英 README 与 CHANGELOG 更新：说明 npm 作用域包名、npm/Bundle 安装步骤、旧本地/GitHub 包名（`dsh-model-picker`）需先移除避免重复占用槽位、安装/卸载与官方插件必须保留。发布截图与 UI 不变。
5. npm 发布由维护者在该次会话中完成 `npm login` 后手动执行 `npm publish --access public`（CI 不自动发布）；GitHub 侧发布对应 `v0.1.2` tag、Release 与 zip/tgz 资产。
