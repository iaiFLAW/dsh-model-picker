# dsh-model-picker 需求规格书（v1.2 紧凑胶囊与动效定稿）

> 状态：已完成开发、实机验证、v0.1.1 开源发布质量加固、v0.1.2 作用域 npm 包分发、v0.1.3 紧凑模式模型名修复、v0.1.4 浏览器 ModuleLoader 身份修复与 v0.1.5 DSH 0.4.0-rc.1 适配；v1.1 将推理档位移出模型弹窗，v1.2 进一步把「模型胶囊 + 推理胶囊」合并为单一「模型 · 档位 ⌄」胶囊（左区选模型、右区切档位），为模型弹窗补齐与推理轨道一致的平滑展开/收起动效；v0.1.1 加固并发偏好合并、隐私门禁、依赖缺失降级、CI 与打包检查（第 10 节）；v0.1.2 改用唯一作用域包名 `@iaiflaw/dsh-model-picker` 发布 npm（第 11 节）；v0.1.3 修复 DSH `data-model-compact` 导致窄窗口模型名消失、加入插件自有容器查询分级并验证真实 DSH 窄窗口/长模型名/无档位/亮暗主题（第 12 节）；v0.1.5 把 `engines.dsh` 升至 `>=0.4.0-rc.1 <0.5.0-0` 并适配 0.4 长模型名与新的行布局（第 14 节）。本文件顶部及第 8–14 节优先于旧版交互描述。第 13 节记录 v0.1.4 修复。
> 包名：`@iaiflaw/dsh-model-picker` ｜ 许可：MIT ｜ 目标运行环境：DSH `0.4.x`（当前验证 `0.4.0-rc.1`，Web / Desktop 客户端）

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
| 插件包名 | `@iaiflaw/dsh-model-picker`（npm 公共作用域包；裸名已被其他项目占用） |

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
| 打包形态 | **纯客户端插件 + 极简 Host 空壳**（或仅声明 entry 的 Host `index.js`），`window.__ModuleLoader__.load` 原生工厂函数，零构建工具、纯 `React.createElement` | 已验证的本地纯客户端插件结构；`package.json` 声明 `dsh.bundle.patch` 与 `dsh.client`（`platform: "web"`），`cordis.patch.yml` 仅一条 `insert`（`id: model-picker`, `name: @iaiflaw/dsh-model-picker`）。ModuleLoader id 由 `scripts/build-client.mjs` 从 `package.json.name` 动态读取并三层断言（0.1.4 起，不能写死旧名）；安装即生效，无需 esbuild/vite。 |
| 模型目录 | 直接使用槽位注入的 `directory` store（`subscribe` / `getSnapshot`）、`load()`、`select(selection)`、`available` | 官方 `ModelDirectoryResolver` 已自动监听 `llm/adapters-updated`、`models-updated`、`settings/document-updated`、`credentials/*` 事件，切换时底层调用正确的 `remote.session.selectModel` 或 `subagents.selectModelByUser` 并同步会话投影。 |
| Props 对齐 | 接收 `{ locked, available, directory, load, select, resolveText, t }`（子槽位用 `renderSlot` 渲染） | 与官方 `ModelSelect` 入参完全一致，保证「保持屏幕常亮/移动设备标签」等外层 wrapper 传入的 `locked` 生效。 |
| 触发器胶囊 | **单一「模型 · 档位」胶囊**：左区始终显示模型显示名，点击打开模型弹窗；细点 `·` 分隔；右区显示强度条图标 + 当前档位短标签 + 单一下拉箭头，点击在胶囊上方 4px 展开悬浮胶囊轨道；无推理能力模型只显示左区和箭头 | 外层 `.mp-combo` 总高 30px、基础上限 `min(360px, 60vw, calc(100cqw - 48px))`；**不读取**宿主 `--dsh-composer-model-text-display` / `--dsh-composer-model-icon-display` 或 `data-model-compact`。`.mp-combo-model-label` 固定 `display:inline-block` 并保留 ellipsis/nowrap；`.mp-combo-model-icon` 固定 `display:none`。插件自有 `@container` 两档（见第 12 节；v0.1.5 按 0.4 布局更新见第 14 节）：宿主输入框行内容宽 ≥588px 时为 `min(360px, 60vw, max(182px, calc(100cqw - 330px)))`（宽档下限 588px 行上限 258px、满宽 654px 行上限 324px）；446–460px 时为 `clamp(182px, calc(100cqw - 264px), 196px)`。模型名先省略且 182px 下限保留可辨识前缀；更窄时宿主工具栏自然换行、保留更完整模型名。 |
| 弹窗挂载 | 组件内 Portal 到 `document.body`（优先使用宿主传入的 `useDocumentPortal` 若有），遮罩点击 / `Esc` 关闭并归还焦点到触发器 | 避免被 docked composer 的 `overflow` 裁剪。 |
| 状态真实性 | 完全消费 `directory` 快照的 `current`、`pending`、`status`、`routable`；`select()` 返回 `{ ok: false, error }` 时展示真实错误（如 `session/writer-held` → 当前会话被占用） | 不做假成功乐观覆盖；成功后立即更新最近使用并关闭面板。 |
| 偏好持久化 | `localStorage` 单 key：`dsh-model-picker:prefs:v1`（`favorites: string[]`、`recents: {key, at}[]`、`hiddenProviders: string[]`、`lastEffortByModel: Record<string,string>`） | key 格式 `${provider}::${model}`。仅存偏好，无敏感信息；存储损坏时安全降级为空偏好。 |

## 4. 功能需求（P0 详细定义）

### 4.1 输入框统一胶囊（v1.2）
- 左区显示当前模型名（`model.name || model.id`），点击只用于展开/收起模型选择弹窗；右区紧邻细点分隔符显示当前生效档位短标签（`Off / Min / Low / Med / High / XHigh / Max`）和强度条图标。无推理档位的模型不显示分隔点和右区，只保留模型名与箭头。
- **窄窗口/紧凑模式（v0.1.3）**：DSH 输入框行放不下时会加 `data-model-compact` 并设置 `--dsh-composer-model-text-display:none` / `--dsh-composer-model-icon-display:block` 来把官方触发器压成图标；本插件**故意忽略这两个变量**，始终保留可辨认的模型名，装饰星标始终 `display:none`。宿主行本身的 `container-type:inline-size` 被插件复用做两档宽度分级；空间不足时模型名先 ellipsis，低于可辨识下限后由宿主 `flex-wrap:wrap` 将右组自然折到下一行（不横向溢出，不改变 `conversation.input.model` 槽位或官方依赖）。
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


## 12. v0.1.3 紧凑模式模型名可见性修复（2026-12-23）

**问题根因**：DSH `0.3.0-rc.4` 的 `InputBar` 控制行（`.row`）在直接子项宽度和 + 列间距超过可用宽度时，由 `observeControlRow` 给行加 `data-model-compact`，并设置 `--dsh-composer-model-text-display:none` / `--dsh-composer-model-icon-display:block` 以把官方模型触发器压成图标。插件胶囊此前读取这两个变量，因而在宿主认为行宽不足时（实测约 ≤678px 窗口，以及更窄的某些宽度）模型名被隐藏成无标签星标；宿主并不知道插件会按基础 `min(360px, 60vw)` 与 ellipsis 自行收缩。

**修复（仅 CSS/模板与打包产物变更，Host 与运行逻辑不变）**：

1. `scripts/build-client.mjs` 的 CSS 模板与 `docs/preview.html` 同步：`.mp-combo-model-label` 固定 `display:inline-block`，保留 `overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0`；`.mp-combo-model-icon` 固定 `display:none`；删除所有对 `--dsh-composer-model-text-display` / `--dsh-composer-model-icon-display` 的读取。模型切换忙碌/禁用态仍显示模型名（`locked` 只禁用按钮，不隐藏标签）。
2. 插件自有容器宽度分级（基于宿主行 `@container` 与 `cqw` 单位，不依赖视口或 `data-model-compact`）：
   - 基础 `.mp-combo`：`max-width:min(360px, 60vw, calc(100cqw - 48px))`；≤420px 视口同样加第三项，使 320px 宽的宿主行第二行也不横向溢出。
   - 宽档 `@container (min-width: 588px)`：`max-width:min(360px, 60vw, max(182px, calc(100cqw - 406px)))`。在 DSH 最宽 654px 行内容宽时上限 248px；普通默认模型（自然宽 213.61px）保持完整，长模型名/无档位长模型名在 720px 及以上不挤换行，仅 ellipsis。
   - 窄档 `@container (min-width: 446px) and (max-width: 460px)`：`max-width:clamp(182px, calc(100cqw - 264px), 196px)`，匹配 DSH 左侧工具在 ≤460px 行宽时的收缩（约 522–508px 窗口，可保持单行且显示可辨识前缀）。
   - 182px 下限按真实 13px 字体测量：单行最少保留约 `DeepSeek-V4…`（具体到 500–522px 档可见 `DeepSeek-V4.1-…` 或 `DeepSeek-V4…`）；继续缩小会只剩 `DeepSeek…` 甚至更短的不可辨识前缀，因此低于下限时不再强行单行，而让宿主原生 flex-wrap 把右侧模型胶囊折到下一行，显示完整或更完整的模型名。折行是 DSH 控制行既有行为（此前图标态在 ≤540px 等宽度已会折行），不改变模型功能/槽位/官方依赖。
3. 回归测试（`test/client-bundle.test.mjs`）：新增 compact-mode 测试，断言 bundle CSS 与预览页的 label/icon 规则完全一致、三处源码不再含宿主紧凑变量、`.mp-combo` 基础规则/两档 `@container` 在 client.js 与 preview 中逐字同步、预览的 `.pv-controls` 是 `container-type:inline-size` + `flex-wrap:wrap` 的宿主行模拟；并在 `locked` 状态渲染下断言模型标签仍在 DOM 且文本正确、星标仅 `aria-hidden` 装饰（CSS `display:none`）、超长模型名完整渲染在标签并保留 `title`/`aria-label`。既有 CSS/无档位/偏好/降级等测试继续通过。
4. 文档：中英 README 当前版本与安装命令升至 0.1.3，补充紧凑模式与响应式说明；本文件更新触发器胶囊契约并新增本节；`CHANGELOG.md` 新增 `[0.1.3]`。
5. **真实 DSH 0.3.0-rc.4 验证**（本机 Desktop Host 实机，无头 Chrome 新会话；不保存/发布真实会话截图）：
   - 窗口宽度 **720–320px** 扫描：`data-model-compact` 在约 ≤648px 及更窄的行触发（宿主变量仍为 text:none/icon:block），但插件 `.mp-combo-model-icon` 计算样式始终 `display:none`、`.mp-combo-model-label` 始终可见；720–690px 完整模型名，678–650px 在 588px+ 宽档按剩余空间缩短并显示 `DeepSeek-V4.1…`/`DeepSeek-V4…`；约 648–523px 宿主工具栏自然折两行、完整名称保留；522–508px（行内容宽 446–460px 档）再次单行且显示 `DeepSeek-V4.1-…`/`DeepSeek-V4.…`；更低宽度折行并保持名称可见，320px 时显示 `DeepSeek-V4.1-Fl…` 且无横向溢出。折行时右侧胶囊右对齐、左侧工具留上一行；视觉检查浅色与深色均清晰可接受。
   - 无档位模型：在真实 DSH 模型列表中切到无推理能力的 `Gemini 2.5 Computer Use Preview 10-2025`（39 字符）→ 胶囊不渲染 `.mp-combo-effort`/分隔点、模型区内保留箭头、标签始终可见；720–690px 完整或近完整名称、678–650px 单行按档省略（650px 仍显示 `Gemini 2.5 Computer …`）、更窄按上述行为折行/省略；随后切回 `DeepSeek-V4.1-Flash`，档位区与分隔点恢复。
   - 长模型名：真实 DSH Host 页面中把实时模型标签替换为 81 字符超长名称仅用于布局压力测试（不改会话模型状态）；1440/720px 时宽档上限 248px 单行 ellipsis（显示 `DeepSeek-V4.1-Flash-Ul…`），690–650px 显示 `DeepSeek-V4.1…` 至 `DeepSeek-V…`，折行区间完整/长前缀可见，320px 仍显示 `DeepSeek-V4.1-Fl…`；无横向溢出。
   - 生成中/锁定预留态：`locked=true` 的组件回归断言模型标签仍在、按钮 disabled；DSH 宿主在真正 activity/生成时隐藏整个 `.standardControls`（模型槽位随官方模型选择器一同隐藏，显示活动/停止控件），属宿主既有行为，与本次 CSS 修复无关；该隐藏逻辑经 `InputBar.tsx` 源码与宿主 DOM 结构核查（未在真实生成流期间抓取胶囊画面，因为胶囊本身由宿主隐藏）；恢复空闲后胶囊与模型名正常显示。
   - 亮暗主题：通过真实 DSH 的 `prefers-color-scheme` 亮/暗两种模式测试；暗色下文字/背景正常切换，名称可见性、档位折叠与亮色一致；未截图公开真实会话。
6. 版本与分发：**0.1.2 已在此前发布并占用，npm 版本不可复用、GitHub 已发布 tag/Release 不改写**，因此本次补丁按语义化版本升至 **0.1.3** 并发布 npm `@iaiflaw/dsh-model-picker@0.1.3`、GitHub tag `v0.1.3` / Release 与归档。


## 13. v0.1.4 浏览器 ModuleLoader 身份修复（2026-12-24）

**问题（由实际安装 Agent 在另一台设备发现并验证）**：v0.1.3 已把 npm 包名、`package.json.name` 与 `cordis.patch.yml` 的 bundle 行改为作用域名 `@iaiflaw/dsh-model-picker`，但 `scripts/build-client.mjs` 生成的 `window.__ModuleLoader__.load({ id: ... })` 仍写死旧的不带作用域名 `dsh-model-picker`。DSH `0.3.0-rc.4` 使用**解析后的包名**作为客户端模块身份；全新安装 npm `@iaiflaw/dsh-model-picker@0.1.3` 后 `plugin_manager` 虽返回 `enabled: true`、`application: applied`、`warnings: []`，实时 `conversation.input.model` 槽位却只有官方选择器（`priority: 0`）生效，插件（应为 `priority: -1`）没有注册；不是 npm 安装失败，也不只是视觉/CSS 问题。

**修复**：

1. `scripts/build-client.mjs` 在模块顶层读取并校验 `package.json.name`（非空字符串），构造 `moduleIdLiteral = JSON.stringify(pkg.name)`，模板生成 `window.__ModuleLoader__.load({ id: ${moduleIdLiteral}, factory... })`，实际产物为 `id: "@iaiflaw/dsh-model-picker"`（作用域包名）。保留 locale 命名空间 `NS = "dsh-model-picker"` 与 Host `index.js` 的 `name = "model-picker"`（两者不是 ModuleLoader 包身份，不需要也不应跟包名一起改写）。
2. **三层断言**：
   - `buildArtifacts()` 在拼装 `client.js` 后断言 `window.__ModuleLoader__.load` 注册调用恰好 1 处，且解析出的 `id === pkg.name`；不一致时直接抛错（`npm run build` / `check:build` 均会失败）。
   - `scripts/check-pack.mjs` 对发布包清单中的 `client.js` 再断言同一等式（恰 1 处、id 等于 package.json.name），防止源码与打包产物脱节。
   - `test/client-bundle.test.mjs`：VM sandbox 的 `__ModuleLoader__` 注册检查改为 `assert.equal(sandbox.__mod.id, packageJson.name)`；新增独立回归 `browser bundle registers under package.json.name ...` 断言 `window.__ModuleLoader__.load` 唯一注册 id 等于 package.json.name 且等于包名、不等于旧 id `dsh-model-picker`；仍验证 factory/Host 行为：`conversation.input.model`、`priority: -1`、locale `dsh-model-picker` 等原有断言保留。
3. **版本**：0.1.3 已发布且不可覆盖（npm 版本不可变、GitHub 已发布 tag/Release 不改写），因此按补丁版本升至 **0.1.4**；保留 0.1.3 的紧凑模式模型名可见性修复（第 12 节）及所有既有功能，仅修复浏览器模块身份与相应测试/文档/发布。旧 `v0.1.2`/`v0.1.3` tag、Releases、npm tarball 与归档均保留。
4. **验证**：本地 `npm run verify` 通过（新增该回归后测试数 40/40）；构建后的 `client.js` 顶层 `window.__ModuleLoader__.load({ id: "@iaiflaw/dsh-model-picker", ... })` 与 package.json.name、cordis.patch.yml 行名一致；`npm pack`/全新安装副本在 VM harness 与独立断言中注册身份正确。实际安装 Agent 临时补丁同机验证：槽位 `conversation.input.model` 中插件 `priority: -1`、`active: true`，官方触发器 `priority: 0`、`active: false`（官方插件仍保持启用作为依赖），新版胶囊显示、窄输入区模型名按预期 `DeepSeek V4.1 Fla…` 截断且档位 `Max` 可见。发布后本机（从 npm registry 安装 0.1.4）与全新目录模拟安装再复验一次，确保不是旧缓存/手动补丁的假阳性。


## 14. v0.1.5 DSH 0.4.0-rc.1 适配（2026-12-27）

**触发与根因**：运行中的 DeepSeek Harness 升级到 `0.4.0-rc.1` 后，插件 v0.1.4 的 `package.json` 仍声明 `engines.dsh: >=0.3.0-rc.4 <0.4.0-0`。`plugin_manager` 列出 `@iaiflaw/dsh-model-picker@0.1.4` 时返回 `code: "incompatible-version"`，`runtimeVersion` 为 `0.4.0-rc.1`，`requirements` 为旧范围；保存的 `enabled` 虽仍为 `true`，bundle 未加载、`rows` 为空，客户端槽位只有官方选择器生效。这是 DSH 有意的版本门槛拒绝，不是 npm 安装损坏，也不是 v0.1.4 已修复的 ModuleLoader 身份回归。

**升级指南与 0.4.0-rc.1 契约核查**：

1. 阅读运行安装内 `docs/upgrade-guide/README.md` 及从 v0.3.0-rc.4 到 0.4.0-rc.1 的各版本指南摘要，未发现要求本插件所用 `conversation.input.model` 槽位、`modelDirectories`、`sessions.subagentAddress` 或 `locale` API 迁移的条目（例如 `team-menu-default` 只调整 Team 配置默认值的保存语义；`input-trigger` 只影响自定义 Web 组合的挂载方式）。
2. 对照 `0.4.0-rc.1` 运行包源码逐项确认契约仍兼容：`dsh-client-ui-model-selection` 的 `conversation.input.model` 仍为 `single` / `session`，owner 仍提供 `locked` / `useDocumentPortal`，`ModelSelectInjected` 仍为 `{ available, directory, load, resolveText, select }`；`directoryFor(sessionId)`、`directory.store`（`subscribe` / `getSnapshot`）、`directory.load(): Promise<ModelDirectoryState>`、`directory.select(selection): Promise<RemoteResult<void>>` 与 `sessions.subagentAddress` 语义不变。0.4 新增的可选状态字段 `retainedEffort` 与 `teamIcon` 触发器子插槽，以及既有的 `label` / `options` / `pane` 子插槽，均非本插件所需；本插件不依赖也不注册它们。
3. `dsh-client-ui-conversation` 的 `InputBar` 在 0.4.0-rc.1 给模型槽位新增 `<div className={css.model}>{renderSlot('conversation.input.model', ...)}</div>` 包装。实机计算样式为 `display: contents`、布局矩形为 0，不产生新的包含块；`.row` 仍为 `display:flex; flex-wrap:wrap; container-type:inline-size`，因此插件的 `@container` 与 `cqw` 仍以宿主行内容宽为基准。`.row[data-model-compact] .model` 只给该包装挂宿主紧凑变量（本插件继续忽略）；`.standardControls[hidden]` 与生成中隐藏规则不变。
4. **0.4 目录长名与旧宽档上限的冲突**：0.4 官方选择器显示的模型名变为更长的 `DeepSeek V4.1 Flash (latest)`（28 字符，胶囊自然宽 255.33px；v0.1.4 时验证的旧名约 19 字符）。v0.1.3/v0.1.4 的宽档公式 `calc(100cqw - 406px)` 在 DSH 最宽 654px 行内容宽时把胶囊上限设为 248px，导致即使行内尚余约 162px 也在桌面宽屏截成 `DeepSeek V4.1 Flash (lat…`；而 0.4 实测该行其它内容（左侧工具 176px + 发送按钮等 56px + 列间距 12px）仅 232px 加间距，完整胶囊需要 499.33px < 654px。

**实现变更**：

1. `package.json` 版本升至 **0.1.5**，`engines.dsh` 更新为 **`>=0.4.0-rc.1 <0.5.0-0`**（`engines.node >= 22`、包名、`dsh.bundle` / `dsh.client` 注入声明、Host 入口与 locale 命名空间均不变）。
2. **运行逻辑零改动**：`src/runtime.js`、`src/logic.mjs`、`src/locales.mjs`、`index.js`、`cordis.patch.yml` 与新契约兼容，无需修改；ModuleLoader id 仍由 `package.json.name` 生成。
3. **宽档容器查询重新定容**：`scripts/build-client.mjs` 与 `docs/preview.html` 的 `@container (min-width: 588px)` 上限从 `max(182px, calc(100cqw - 406px))` 改为 **`max(182px, calc(100cqw - 330px))`**。0.4 实测量非胶囊行内容加间距约 244px；预留 330px 后仍有约 86px 余量，在宽档下限 588px 行给出 258px、在最宽 654px 行给出 324px。255.33px 的新版 28 字符胶囊从 650px 窗口（行内容宽 588px）直到宽屏完整显示并保持单行；极长名称仍先以 ellipsis 截断（324px 上限），`360px / 60vw` 的宿主宽上限保留。基础规则、宽档以下自然换行、窄档 `446–460px` 的 `clamp(182px, calc(100cqw - 264px), 196px)` 与 `≤420px` 视口规则不变。
4. **测试**：`test/client-bundle.test.mjs` 更新宽档断言，并新增 `DSH 0.4 compatibility: engine range admits 0.4.0-rc.1 and wide capsule headroom matches the 0.4 row` 回归：断言 `version === 0.1.5`、`engines.node === >=22`、`engines.dsh === >=0.4.0-rc.1 <0.5.0-0`、宽档规则精确为 `min(360px, 60vw, max(182px, calc(100cqw - 330px)))`，并校验 588−330=258 > 255.33 自然宽、654−330=324 且仍小于 360px 宿主上限。测试数由 40 增至 **41**；`docs/preview.html` 与打包模板继续逐字同步宽档规则。

**实机验证**（本机 desktop profile，运行 DSH `0.4.0-rc.1`；先用本地开发目录安装 0.1.5 实测，发布后用 npm registry 0.1.5 复验；真实会话截图仅用于本地检查，不保存或发布）：

1. **安装与槽位**：`plugin_manager action=install_bundle` 指向工作区，`version: 0.1.5`、`application: applied`、`enabled: true`、`warnings: []`。实时查询 `conversation.input.model` 槽位子树：本插件注册为 `priority: -1`、`active: true`，官方触发器 `priority: 0`、`active: false`（官方插件保持启用作为依赖）。浏览器真实页面渲染的是本插件 `.mp-combo` 胶囊，而非官方触发器。
2. **宽度扫描（无头 Chrome 新会话、真实 DSH 页面，浅色 23 个宽度、深色 17 个宽度）**：浅色 `1440/1000/800/720/700/680/670/660/650/648/640/620/600/580/540/520/510/500/480/420/390/360/320`，深色 `1440/700/660/650/648/640/600/580/540/520/510/500/480/420/390/360/320`。全部宽度 `.mp-combo-model-label` 可见、`.mp-combo-model-icon` 计算 `display:none`、`.mp-combo-effort` 可见（当前 `Max`）、行 `scrollWidth <= clientWidth` 无横向溢出；`prefers-color-scheme` 暗色下文字颜色随 DSH 主题切换。
   - 宽屏到 650px：胶囊取自然宽 255.33px，显示完整 `DeepSeek V4.1 Flash (latest)`，行内容宽 654–588px、所需 499.33px，保持单行；这与 v0.1.4 未改宽档前的 248px/`(lat…` 截断形成对照。
   - 640–580px：行内容宽 578–518px，所需 487.33–499.33px，完整名称、单行。
   - 540px：行内容宽 478px，所需 487.33px，DSH 设置 `data-model-compact` 并使工具栏自然折两行（行高 96px），插件仍完整显示模型名与档位，无溢出。
   - 520/510px：命中窄档，胶囊 194/184px，分别显示 `DeepSeek V4.1 …` 与 `DeepSeek V4.…`，单行。
   - 500/480px：行内容宽 438/418px，所需 405.33px，完整名称、单行。
   - 420/390px：行内容宽 358/328px，所需 405.33px > 可用宽，工具栏自然折两行，完整名称、无溢出。
   - 360/320px：命中 `≤420px` 视口上限，胶囊 237.59/210px，显示 `DeepSeek V4.1 Flash (l…` 与 `DeepSeek V4.1 Fla…`，仍为两行且无溢出。
   - 0.4 新增的 `.model` 包装在实测中始终 `display:contents`、矩形 0×0；模型按钮可用、档位可用、`.standardControls` 未处于隐藏状态。
3. **真实交互**：点击模型区打开双栏弹窗（1440×960 下对话框 780×548，完全在视口内，当前模型高亮，搜索框自动获焦，body 禁止滚动）；输入 `flash` 后列表显著收敛且无错误，清空恢复；保持弹窗打开缩到 390×844 时弹窗框 374×620、左右各 8px、完全在视口内；按 `Esc` 先进入 `mp-overlay--closing` 退出态后卸载，`aria-expanded=false`、body 滚动恢复、焦点回到模型触发器。点击档位区只展开 `mp-effort-pop` 轨道（无模型弹窗、无遮罩），选项含 `Off / Low / High / Max` 且当前选中 `Max`，焦点落在当前选项；`Esc` 先进入 `mp-effort-pop--closing` 后卸载，焦点回到档位触发器。
4. **真实推理档位切换**：经插件轨道调用官方 `directory.select`，将当前会话从 `Max` 临时切到 `Low` 成功（胶囊标签更新为 `Low`、轨道自动收起、无内联错误），再打开轨道切回 `Max` 成功；最终胶囊模型名与档位均恢复到基线 `DeepSeek V4.1 Flash (latest)` / `Max`，轨道关闭、无忙碌状态。模型切换与档位切换共用同一 `directory.select` 路径，模型弹窗的搜索/过滤/关闭与已有组件回归（切换成功、失败回退、并发锁）保持通过。
5. **本地质量门禁**：`npm run verify` 通过（构建产物 3 文件一致、语法检查、打包清单与 MIT、**41/41** JSON/VM/隐私测试；详见发布记录与归档日志）。0.4 真实页面未保存公开会话截图，README 的 12 张发布截图仍为实际插件 CSS + 虚构数据，宽档改动体现在 `docs/preview.html` 同步规则与测试中。
6. **npm 发布与 registry 安装复验**：`0.1.5` 由持久包级密钥助手发布成功，公共 registry `dist-tags.latest=0.1.5`，`versions` 含 `0.1.5`；实际下载 tarball HTTP 200、1,906,164 bytes、`fileCount=37`、`unpackedSize=2,344,440`，SHA-1 `14500456baff1df6a2a7b3c11d9b086b7b97321b`、SHA-256 `f2e4b86ba3797ac79465d0ceb82704f5817229c8c85afe445001052e05c90817`、SHA-512 integrity `sha512-oBSDJDhfDIjI4QWIMyUMWcSeLYRf3m8Dl7xzNwqk8EWB0nb2XSTZLjtZGLsWGaAwaOqreeCmjLjZLMYltTZLig==`，与本地 `npm pack` 产物及 registry metadata `dist` 完全一致。在一处全新隔离目录（独立空缓存）从 registry 安装 `@iaiflaw/dsh-model-picker@0.1.5` 成功：安装副本 package/engines 正确、`client.js` 93,253 bytes、SHA-256 `9877dbcb6daa6eef9d3c1b367d0711df27e472b247ec1412d98afb7cc38a9d28` 与工作区逐字节一致、ModuleLoader id 唯一为 `@iaiflaw/dsh-model-picker`；安装副本 `npm run check` 与 `node --test` **41/41** 通过。本机 desktop profile 先移除开发 `link:` 依赖，再以 `plugin_manager action=install_bundle target=@iaiflaw/dsh-model-picker@0.1.5` 从 registry 安装（`downloaded 1`、`added 1`、`application: applied`、`version: 0.1.5`、`warnings: []`），profile 依赖恰为 `0.1.5`；安装后的 `client.js` 哈希与工作区一致。随后实时槽位再次确认插件 `priority: -1`、`active: true`、官方触发器 `priority: 0`、`active: false`；无头 Chrome 以 npm 安装后的真实 DSH 页面复验 13 个浅色宽度与 12 个深色宽度：完整名称/省略、两行折返、亮暗主题与无横向溢出表现与发布前一致；模型弹窗打开/搜索（行数收敛后清空恢复）/390×844 窄屏弹窗/`Esc` 退出与焦点归还，以及档位轨道展开/`Esc` 关闭/不打开模型弹窗均复验通过，基线仍为 `DeepSeek V4.1 Flash (latest)` / `Max`。

**版本与兼容边界**：0.1.4 已发布且 npm 版本不可覆盖、既有 tag/Release/归档不改写，因此按补丁版本升至 **0.1.5**。新 `engines.dsh` 只接受 `>=0.4.0-rc.1 <0.5.0-0`：0.3.x 用户应继续安装并停留在 0.1.4；0.4.x 用户安装 0.1.5；0.5.x 若到来需另行适配与发布。0.4.0-rc.1 与旧 0.3 的运行时逻辑完全相同，差异只在版本门槛、CSS 宽档预留与文档/测试。
