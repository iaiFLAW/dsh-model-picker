# dsh-model-picker

[English](README.en.md) | 简体中文 | [更新日志](CHANGELOG.md) | [GitHub Releases](https://github.com/iaiFLAW/dsh-model-picker/releases) | [npm](https://www.npmjs.com/package/@iaiflaw/dsh-model-picker)

一款为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）设计的**干净、零广告、Spotlight 风格模型选择器**。

当你配置了十几个 Provider、几十个模型时，原生的二级菜单和带推广/广告位、测速延迟的第三方选择器都会变得很笨重。`dsh-model-picker` 只专注一件事：**让你在三秒内找到并切换想用的模型和推理档位**。

> 当前版本：**v0.1.5**，npm 作用域包名 **`@iaiflaw/dsh-model-picker`**。本插件只替换输入框的模型选择 UI，**不修改 DSH 核心**，并且**依赖官方模型选择插件保持启用**（详见[兼容性与官方依赖](#兼容性与官方依赖已验证)）。

## 界面预览

> 以下截图均由本仓库的 [`docs/preview.html`](docs/preview.html) 使用**实际插件 CSS + 虚构示例数据**独立渲染（供应商、模型、工作区、账号均为虚构，如 `Acme AI` / `Aurora 2.5 Pro` / `Preview Mode`），**不是真实 DSH 会话截图**，不含任何个人账号、项目名称、本机路径或真实渠道配置。你也可以在浏览器打开该页面，通过 `?theme=light|dark&state=overview|effort|modal` 交互/复现。

| 统一胶囊（浅色） | 推理档位轨道（浅色） | 模型选择弹窗（浅色） |
| :---: | :---: | :---: |
| <img src="docs/screenshots/app-light-overview.png" width="420" alt="应用截图：统一胶囊（浅色）"> | <img src="docs/screenshots/app-light-effort-rail.png" width="420" alt="应用截图：推理档位轨道（浅色）"> | <img src="docs/screenshots/app-light-model-modal.png" width="420" alt="应用截图：模型选择弹窗（浅色）"> |
| <img src="docs/screenshots/app-dark-overview.png" width="420" alt="应用截图：统一胶囊（深色）"> | <img src="docs/screenshots/app-dark-effort-rail.png" width="420" alt="应用截图：推理档位轨道（深色）"> | <img src="docs/screenshots/app-dark-model-modal.png" width="420" alt="应用截图：模型选择弹窗（深色）"> |

**界面近景（2× 渲染裁剪）**

| 统一胶囊 · 浅色 | 统一胶囊 · 深色 |
| :---: | :---: |
| <img src="docs/screenshots/ui-capsule-light.png" width="380" alt="界面截图：统一胶囊（浅色）"> | <img src="docs/screenshots/ui-capsule-dark.png" width="380" alt="界面截图：统一胶囊（深色）"> |
| **推理轨道 · 浅色** | **推理轨道 · 深色** |
| <img src="docs/screenshots/ui-effort-rail-light.png" width="380" alt="界面截图：推理档位轨道（浅色）"> | <img src="docs/screenshots/ui-effort-rail-dark.png" width="380" alt="界面截图：推理档位轨道（深色）"> |
| **模型弹窗 · 浅色** | **模型弹窗 · 深色** |
| <img src="docs/screenshots/ui-model-modal-light.png" width="380" alt="界面截图：模型选择弹窗（浅色）"> | <img src="docs/screenshots/ui-model-modal-dark.png" width="380" alt="界面截图：模型选择弹窗（深色）"> |

## 特性

- **统一「模型 · 档位」胶囊**：模型与推理档位合并成输入框右侧的单一胶囊，如 `模型名 · ▥ Max ⌄`（虚构示例截图中为 `Aurora 2.5 Pro · ▥ Max ⌄`），整颗胶囊最多 360px 宽，长模型名自动省略。**点左区（模型名）选模型，点右区（档位）切推理**，视觉统一、占地更省。**窄窗口下模型名不会消失**：胶囊不受 DSH 宿主 `data-model-compact` 图标替换的影响，始终显示可辨识的模型名（先以 ellipsis 省略）；插件按自身容器宽度分档收紧，连可辨识前缀都放不下时让宿主工具栏自然换行，而不是把模型名藏成无标签星标。
- **双栏 Spotlight 模型面板（带平滑展开/收起动效）**：只在点击左区切换模型时出现。左侧是渠道栏（全部模型 / 收藏 / 最近使用 / 各 Provider 及其模型数），右侧是模型列表；模型行右侧仅用静态「推理」小标签标明支持推理的模型，不塞交互按钮。弹窗展开时淡入、上浮并轻微回弹，收起时缩放淡出，动效节奏与推理轨道一致。
- **推理档位悬浮胶囊轨道**：点击统一胶囊右区后，轨道紧贴胶囊上方 4px 处展开（如 `Low · High · Max`），带轻微回弹的展开与收起动画；鼠标点选或 `←` / `→` 切换，滑块平滑移动。**不会弹出模型面板、没有遮罩、没有黑色提示条**；切换中胶囊显示旋转指示，成功后胶囊轻弹反馈，失败时在轨道内红色内联报错并回退。
- **多关键词跨渠道搜索**：输入 `claude opus` 或 `deepseek v4`（空格分隔多个关键词），自动跨所有未隐藏渠道匹配模型名称、模型 ID 和渠道名称。在渠道内搜索时也可勾选「仅本渠道」。
- **渠道隐藏与恢复**：鼠标移到左侧渠道上的眼睛图标即可隐藏不常用的渠道；左下角「已隐藏渠道」支持单个恢复或一键全部恢复。若当前正在使用的渠道被隐藏，面板顶部会给出温和提示与一键恢复按钮，**不会中断当前会话**。
- **收藏与最近使用**：点击星标或按 `Ctrl/Cmd + D` 收藏；**新收藏排在最前，收藏页与「全部模型」里的收藏组都保持这一顺序**；成功切换过的模型自动进入「最近使用」（最新在前，最多 10 条）并记住你为该模型最后选用的推理档位。偏好通过本地存储事件在同一浏览器标签页的多个会话实例间实时同步，也会响应其他标签页的 `storage` 更新。
- **完整键盘操作**：统一胶囊左区可聚焦打开模型面板，右区可聚焦展开推理轨道；模型面板内 `↑` / `↓` 移动高亮、`Enter` 切换、`Ctrl/Cmd + D` 收藏、`Esc` 关闭；推理轨道内 `←` / `→` 切换选项、`Enter` 选中、`Esc` 收起。
- **中文 / 英文自动跟随**：界面文案跟随 DSH 语言设置自动切换，包括官方插件详情页名称与简介。
- **零广告、零测速、零遥测**：没有任何推广横幅、群二维码、自动测速请求、埋点上报或外部网络请求。所有偏好只保存在浏览器本地的 `localStorage`（键名 `dsh-model-picker:prefs:v1`）中，不上传、不写 Host 配置。
- **可卸载、可还原**：只通过优先级（`priority: -1`）遮蔽原生 `conversation.input.model` 插槽入口，保留官方 `@deepseek-ai/dsh-client-ui-model-selection` 的 `ModelDirectory` 数据层与 `/model` 斜杠命令。停用或卸载后重启即恢复原样。

## 兼容性与官方依赖（已验证）

| 项目 | 状态与契约 |
| --- | --- |
| DSH 已验证版本 | **DeepSeek Harness Desktop 0.4.0-rc.1**（本机 desktop profile 真实会话实机验证；本地开发挂载与 npm registry 0.1.5 安装产物均已验证） |
| 分发包名 | **npm：`@iaiflaw/dsh-model-picker`**（[npmjs](https://www.npmjs.com/package/@iaiflaw/dsh-model-picker)）· GitHub：`iaiFLAW/dsh-model-picker`。npm 上裸名 `dsh-model-picker` 已被其他项目占用，请勿混用；`cordis.patch.yml` 的 bundle 模块名与 `package.json` 的 name 均为 `@iaiflaw/dsh-model-picker` |
| 版本声明 | `package.json`：`engines.node >= 22`、`engines.dsh >= 0.4.0-rc.1 < 0.5.0-0`；其他 0.4.x 小版本未逐一实机验证，0.3.x 与 0.5.x 不在支持范围 |
| Node.js | ≥ 22；本机用 Node **v24.15.0** 验证，CI 覆盖 Node 22 / 24 |
| **官方插件（必须启用）** | [`@deepseek-ai/dsh-client-ui-model-selection`](https://github.com/deepseek-ai/deepseek-harness)（随 DSH 0.4.0-rc.1 提供）。它提供 `modelDirectories` 服务、`ModelDirectory` 状态与 `/model` 命令；**不要停用或卸载它**，否则本插件不会占用槽位，模型切换与 `/model` 也会不可用 |
| 插槽契约 | `conversation.input.model`（DSH 0.4.0-rc.1：`single` / `session` scope）。本插件用 `priority: -1` 注册 `inject(sessionId)` -> `{ available, directory, load, resolveText, select }`，消费 owner 的 `locked` 与标准 `useDocumentPortal`；不注册官方选择器的 `label` / `teamIcon` 触发器子插槽，也不注册 `options` / `pane` 菜单子插槽 |
| ModelDirectory 契约 | 通过 `ctx.modelDirectories.directoryFor(sessionId)` 取得官方每会话共享目录：`directory.store`（`subscribe` / `getSnapshot`）、`directory.load(): Promise<ModelDirectoryState>`、`directory.select(selection): Promise<RemoteResult<void>>`；0.4 的 `ModelDirectoryState` 新可选字段 `retainedEffort` 本插件不依赖；本插件不复制状态机，也不直接调用 Host API |
| Session 契约 | `ctx.sessions.subagentAddress(sessionId)`：`undefined` 为普通会话、`{ mode: 'continuable' }` 为可切换的 continuable 子代理，其他模式禁用胶囊；缺失/抛错的 `sessions` 服务按不可用降级 |
| 安全降级 | 官方 `modelDirectories` 服务缺失时不注册槽位、不抛错；`directoryFor` / store / `select` / `load` 缺失或抛错时返回禁用的无副作用占位胶囊；`load()` 拒绝被吞并反映在 store；不触碰 DSH 核心或官方插件文件 |
| 响应式 | 预览页在 **390×844、360×640、320×568** 视口下验证胶囊、推理轨道和模型弹窗均在视口内；真实 DSH 0.4.0-rc.1 下扫描 **1440–320px**：宿主仍设置 `data-model-compact`，但胶囊模型名始终可见、装饰图标始终隐藏；0.4 新增的 `display:contents` 模型包装不影响容器查询；插件以宿主输入框行为容器的两档 `@container` 规则收紧胶囊，其余宽度由宿主工具栏自然换行保留完整模型名（全程无横向溢出）。`mp-modal-frame` 边缘 8px、`mp-rail` 132px、`mp-cell` 38px、极窄屏胶囊上限 `min(340px, 66vw, calc(100cqw - 48px))`；未在真实手机触摸设备上验证 |

> **官方模型选择插件必须保留**：本插件是 UI 覆盖层，不是 `ModelDirectory` 的实现者。它只在官方插件已激活（`modelDirectories` 可用）时通过 Cordis `ctx.inject(['slots', 'modelDirectories', 'sessions'])` 注册输入框胶囊。禁用官方插件后，本插件的槽位注册会自动保持静默，不会报错，但也不会提供任何模型功能；请确保官方插件处于启用状态。除本插件外，也应停用其他替换 `conversation.input.model` 的插件（如 `dsh-model-master`），避免互相覆盖。

## 安装

**其他电脑最省事的方式**：用 DSH 插件管理器的 `install_bundle` 直接安装 npm 作用域包。DSH 会通过 pnpm 从 npm registry 下载并安装到当前 profile；包内自带预构建的 `client.js`，**其他设备不需要克隆、下载 zip、执行 `npm install` 或本地构建**。

### 方式 A：从 npm 安装（推荐，非开发者无需本地任何操作）

在另一台设备的 DSH 会话里让 Agent 执行：

```
plugin_manager action=install_bundle target=@iaiflaw/dsh-model-picker@0.1.5
```

或安装 npm 上最新版：

```
plugin_manager action=install_bundle target=@iaiflaw/dsh-model-picker
```

如果该设备以前装过旧的不带作用域包名的本地/GitHub 版本（`dsh-model-picker`），请先移除旧的 bundle 再安装，避免两个选择器同时占槽位。npm 页面：https://www.npmjs.com/package/@iaiflaw/dsh-model-picker

### 方式 B：从 GitHub 克隆（开发者 / 离线）

```bash
git clone https://github.com/iaiFLAW/dsh-model-picker.git
# 或固定到已验证的版本
git clone --branch v0.1.5 https://github.com/iaiFLAW/dsh-model-picker.git
```

在 DSH 中进入插件管理，或通过 `plugin_manager` 的 `install_bundle` 传入克隆目录的绝对路径：

```
plugin_manager action=install_bundle target=<绝对路径>/dsh-model-picker
```

插件自带预构建好的 `client.js`，安装后即可在 Web / 桌面端加载，**无需 `npm install` 或构建步骤**。

### 方式 C：从 GitHub Release 下载

从 [Releases](https://github.com/iaiFLAW/dsh-model-picker/releases) 下载 `dsh-model-picker-v0.1.5.zip` 或 `.tgz`，解压到任意本地目录（压缩包顶层是 `dsh-model-picker/`），然后在 DSH 插件管理中选择该目录，或使用上面的 `install_bundle` 命令指向解压后的目录。

### 方式 D：本地开发目录 `link:`

也可以手动在 profile 目录（`<profile>/package.json`）中添加本地链接依赖并启用 bundle：

```jsonc
{
  "dependencies": {
    "@iaiflaw/dsh-model-picker": "link:/absolute/path/to/dsh-model-picker"
  },
  "dsh": {
    "profile": {
      "bundles": ["@iaiflaw/dsh-model-picker"]
    }
  }
}
```

### 安装后检查

1. 确认 DSH 已启用的插件中 **`@deepseek-ai/dsh-client-ui-model-selection`（官方模型选择）仍在启用**；如果之前停用过它，请恢复启用。
2. 确认其他替换 `conversation.input.model` 的选择器插件已停用。
3. 重启 DSH Desktop 或在 Web 窗口刷新（Ctrl+R）；输入框右侧应出现一颗「模型名 · ▥ Max ⌄」胶囊。点击左区应打开双栏模型面板，点击右区应紧贴胶囊展开推理轨道。
4. 若胶囊未出现：检查插件管理里 `@iaiflaw/dsh-model-picker` 是否启用、版本是否为 0.1.5、DSH 是否为受支持的 `0.4.x`，以及官方插件是否启用。若同时存在旧的 `dsh-model-picker` 条目，请先移除旧条目。

## 卸载与还原

1. 在 DSH 插件管理中停用或卸载 `@iaiflaw/dsh-model-picker`（`plugin_manager` 的 bundle/plugin 管理，或设置页的插件列表）；如果曾装过旧的本地/GitHub 包名，也一并移除 `dsh-model-picker`。
2. 如果使用 profile 的 `link:` 方式，从 `<profile>/package.json` 的 `dependencies` 与 `dsh.profile.bundles` 中移除 `@iaiflaw/dsh-model-picker`，然后重新安装/同步依赖。
3. 刷新 Web 窗口或重启 DSH Desktop。输入框应恢复为官方模型选择控件，`/model` 命令保持可用——**不要卸载或停用官方 `@deepseek-ai/dsh-client-ui-model-selection` 插件**。
4. 插件 Host 半为空操作（仅一条 `cordis.patch.yml` 占位行），不会写入数据库、配置文件或系统服务，卸载不需要恢复 Host 状态。可选清理浏览器本地偏好：在开发者工具控制台执行 `localStorage.removeItem('dsh-model-picker:prefs:v1')`（或清除该站点存储数据）。

## 快捷键与交互

| 操作 | 效果 |
| --- | --- |
| 点击统一胶囊左区（模型名） | 平滑展开模型选择面板（仅用于切换模型） |
| 点击统一胶囊右区（`▥ Max ⌄` 档位区） | 紧贴胶囊上方展开悬浮胶囊轨道，不打开大面板 |
| 在推理轨道内点击其他档位 | 就地切换当前模型推理档位，滑块平滑移动后轨道淡出收起 |
| 输入关键词（空格分隔多个词） | 跨渠道过滤名称 / ID / 渠道 |
| 点击左侧眼睛图标 | 隐藏该渠道 |
| 点击左下角「已隐藏渠道」 | 查看、单个恢复或全部恢复隐藏渠道 |
| `↑` / `↓` | 在可见列表中循环移动高亮 |
| `Enter` | 切换到当前高亮模型（使用记住或默认档位） |
| `Ctrl+D`（macOS 上亦支持 `Cmd+D`） | 收藏 / 取消收藏当前高亮模型 |
| `Esc` / 点击遮罩 / 点击右上角 `×` / 点击当前模型行 | 平滑收起模型面板（缩放淡出）并归还焦点 |
| 推理轨道内 `←` / `→`、`Enter`、`Esc` | 移动/确认档位，或收起胶囊轨道 |

## 设计取舍与已知限制

- **与模型菜单内子面板的关系**：本插件完全接管模型选择主界面，因此不渲染官方模型选择器的 `conversation.input.model.teamIcon` / `label` 触发器子插槽和原生菜单里的 `conversation.input.model.options` / `pane` 子插槽（例如「团队模式」入口位于原生菜单的二级面板中；Team 模式可在 DSH 的智能体团队协作面板里设置）。`/model` 命令与官方模型目录服务不受影响。
- **不接管移动端专用抽屉**：模型面板为响应式弹窗，在窄屏（≤680px）下会压缩侧栏并隐藏不常用键盘提示，推理轨道缩小每格宽度。统一胶囊在极窄屏（≤420px）下收紧最大宽度；同时采用插件自有的容器查询分级收缩：宽档在宿主行内容宽 ≥588px 时按剩余空间把胶囊上限收紧至 **258–324px**（DSH 0.4 最宽 654px 行的实测其他内容约 244px，预留 330px 仍留有约 86px 余量；新版 28 字符名称自然宽 255.33px，从 588px 宽档下限到桌面宽屏均可完整单行，极长名称在 324px 上限内省略）；窄档在行内容宽 446–460px 时收紧至 182–196px。模型名始终是第一个被 ellipsis 省略的内容，182px 下限保留可辨识的模型名前缀（真实 13px 字体下约 `DeepSeek V4…`）；若连该前缀都放不下，宿主工具栏自然换行并显示更完整的模型名。已在真实 DSH 0.4.0-rc.1 的 1440–320px 桌面窗口、28 字符长模型名与亮暗主题下验证；生成中宿主会隐藏 `.standardControls`（模型槽位随官方触发器暂让位于活动/停止控件，属 DSH 既有行为），`locked`/保存中预留态由回归断言验证；未在真实手机触摸设备上验证。
- **数据层兼容**：模型目录、推理档位列表、`off` 档位在官方 DeepSeek 渠道上的隐藏规则均复用官方 `ModelDirectory` 与目录返回结构。若第三方 Provider 未声明 `reasoning.efforts`，则不显示推理胶囊。
- **切换竞态与状态恢复**：模型/推理档位切换的偏好记录以函数式更新合并到最新共享偏好，不会覆盖其他会话在异步期间新增的收藏或隐藏渠道；同一实例的在途选择会忽略重复点击；无论失败是 `{ ok: false }`、Promise rejection 还是同步抛错，忙碌状态都会释放、当前模型不变，并可在弹窗/轨道内重试。
- **npm 分发与包名**：本插件已发布为作用域包 `@iaiflaw/dsh-model-picker`（npm 上裸名 `dsh-model-picker` 已被其他项目占用，不能也不应使用裸名安装）。CI 验证测试/语法/构建一致性/`npm pack --dry-run` 清单与许可证；npm publish 由维护者认证后手动执行，不在 CI 中自动发布。

## 开发、测试与 CI

仓库源码无需安装任何 npm 依赖：

```bash
npm run build       # 从 docs/prototype.html 提取 .mp-* 样式并打包 src/* 到 client.js，生成 locale/*.json
npm run check:build # 不写文件：校验已提交的 client.js / locale 元数据与源码逐字节一致
npm run check:syntax# 对所有 JS/MJS 源文件、脚本、测试与生成产物执行 node --check
npm run check:pack  # npm pack --dry-run --json：检查发布文件清单、DSH 元数据、MIT LICENSE 完整性
npm test            # 重新构建 + 运行 node:test 全部测试 + 完整隐私扫描（工作树 + Git 历史 + 截图元数据）
npm run verify      # check:build → check:syntax → check:pack → npm test
```

GitHub Actions（[`.github/workflows/ci.yml`](.github/workflows/ci.yml)）在 push/PR 上以 **Ubuntu + Windows × Node 22 + Node 24** 矩阵自动执行上述检查；checkout 使用 `fetch-depth: 0`，确保隐私扫描覆盖完整 Git 历史。`check:pack` 核验的发布清单包括预构建 `client.js`、源码、脚本、测试、文档、`docs/preview.html` 与 12 张截图，许可证为完整 MIT 文本。

**浏览器模块身份（v0.1.4 修复，0.4.0-rc.1 复验）**：DSH 0.3.0-rc.4 起以解析后的包名作为客户端模块身份，0.4.0-rc.1 仍沿用。`scripts/build-client.mjs` 从 `package.json.name` 读取并生成 `window.__ModuleLoader__.load({ id: "@iaiflaw/dsh-model-picker", ... })`，`buildArtifacts()` 在构建时断言注册调用唯一且 `id === package.json.name`；`check:pack` 再对打包产物作同一断言；`test/client-bundle.test.mjs` 的 VM harness 与独立回归同样校验。0.1.3 原包把 id 写死为旧名 `dsh-model-picker`，导致全新安装时插件不在实时槽位生效（安装本身成功），0.1.4 修复并取代它。locale 命名空间 `dsh-model-picker` 与 Host 入口 `name: model-picker` 保持不变。

目录结构：

- `index.js` — 极简 Host 端入口（不执行任何网络或 LLM 调用）。
- `cordis.patch.yml` — Bundle 层声明，仅注册 Host 占位行。
- `client.js` — 由 `scripts/build-client.mjs` 自动生成的浏览器包（使用外部 `react`，其余逻辑全部内联）。
- `src/logic.mjs` — 纯函数过滤、排序、搜索与 `localStorage` 偏好读写（直接由 `node:test` 测试）。
- `src/locales.mjs` — 中英文案。
- `src/runtime.js` — React 视图、共享偏好同步、并发保护与安全降级适配。
- `scripts/build-client.mjs` — 打包 `client.js` 并生成 `locale/*.json`（也导出 `buildArtifacts` 供一致性检查）。
- `scripts/check-build.mjs` / `check-syntax.mjs` / `check-pack.mjs` — 构建产物一致性、语法、打包与许可证检查。
- `scripts/check-privacy.mjs` — 发布前隐私门禁：覆盖全部 Git 跟踪/未忽略文本文件（含文档、原型、预览页、CI）、完整可达 Git 历史（blob 与 commit/tag 消息）、PNG/JPEG 元数据；拦截本机用户路径、私网地址、常见 Token/API Key、私人社交链接与联系方式；失败时只输出规则/位置/长度，**不回显匹配内容**。
- `test/*.test.mjs` — 逻辑单测、客户端行为/并发/降级/响应式 CSS 测试、隐私扫描器回归测试。
- `CHANGELOG.md` — 版本变更记录（v0.1.5 / v0.1.4 / v0.1.3 / v0.1.2 / v0.1.1 / v0.1.0）。
- `docs/preview.html` — 使用实际插件 CSS + 虚构数据的独立界面预览；`docs/screenshots/` 为发布截图。

## 隐私

- 不发起任何遥测、统计、更新检查或测速请求。
- 不读取 API Key、环境变量或系统凭据。
- 收藏、最近使用、隐藏渠道与最后档位只存于浏览器本地 `localStorage`，清除站点数据即可重置；同源多标签页通过 `storage` 事件同步偏好（只读取友好插件自身键名）。
- 发布前运行 `node scripts/check-privacy.mjs`（`npm test` 已包含）；完整 Git 历史和截图元数据也在门禁内，失败输出经过脱敏。
- 发布截图全部为实际插件 CSS + 虚构示例数据渲染，不含真实 DSH 会话、账号名或项目名称。

## 开源协议与更新日志

[MIT](LICENSE) · 版本历史见 [CHANGELOG.md](CHANGELOG.md)。
