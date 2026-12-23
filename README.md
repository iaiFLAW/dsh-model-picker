# dsh-model-picker

[English](README.en.md) | 简体中文

一款为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）设计的**干净、零广告、Spotlight 风格模型选择器**。

当你配置了十几个 Provider、几十个模型时，原生的二级菜单和带推广/广告位、测速延迟的第三方选择器都会变得很笨重。`dsh-model-picker` 只专注一件事：**让你在三秒内找到并切换想用的模型和推理档位**。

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

- **统一「模型 · 档位」胶囊**：模型与推理档位合并成输入框右侧的单一胶囊，如 `模型名 · ▥ Max ⌄`（见下方虚构示例截图中的 `Aurora 2.5 Pro · ▥ Max ⌄`），整颗胶囊最多 360px 宽，长模型名自动省略。**点左区（模型名）选模型，点右区（档位）切推理**，视觉统一、占地更省。
- **双栏 Spotlight 模型面板（带平滑展开/收起动效）**：只在点击左区切换模型时出现。左侧是渠道栏（全部模型 / 收藏 / 最近使用 / 各 Provider 及其模型数），右侧是模型列表；模型行右侧仅用静态「推理」小标签标明支持推理的模型，不塞交互按钮。弹窗展开时淡入、上浮并轻微回弹，收起时缩放淡出，动效节奏与推理轨道一致。
- **推理档位悬浮胶囊轨道**：点击统一胶囊右区后，轨道紧贴胶囊上方 4px 处展开（如 `Low · High · Max`），带轻微回弹的展开与收起动画；鼠标点选或 `←` / `→` 切换，滑块平滑移动。**不会弹出模型面板、没有遮罩、没有黑色提示条**；切换中胶囊显示旋转指示，成功后胶囊轻弹反馈，失败时在轨道内红色内联报错并回退。
- **多关键词跨渠道搜索**：输入 `claude opus` 或 `deepseek v4`（空格分隔多个关键词），自动跨所有未隐藏渠道匹配模型名称、模型 ID 和渠道名称。在渠道内搜索时也可勾选「仅本渠道」。
- **渠道隐藏与恢复**：鼠标移到左侧渠道上的眼睛图标即可隐藏不常用的渠道；左下角「已隐藏渠道」支持单个恢复或一键全部恢复。若当前正在使用的渠道被隐藏，面板顶部会给出温和提示与一键恢复按钮，**不会中断当前会话**。
- **收藏与最近使用**：点击星标或按 `Ctrl/Cmd + D` 收藏；成功切换过的模型自动进入「最近使用」（最多 10 条）并记住你为该模型最后选用的推理档位。
- **完整键盘操作**：统一胶囊左区可聚焦打开模型面板，右区可聚焦展开推理轨道；模型面板内 `↑` / `↓` 移动高亮、`Enter` 切换、`Ctrl/Cmd + D` 收藏、`Esc` 关闭；推理轨道内 `←` / `→` 切换选项、`Enter` 选中、`Esc` 收起。
- **中文 / 英文自动跟随**：界面文案跟随 DSH 语言设置自动切换，包括官方插件详情页名称与简介。
- **零广告、零测速、零遥测**：没有任何推广横幅、群二维码、自动测速请求、埋点上报或外部网络请求。所有偏好只保存在浏览器本地的 `localStorage`（键名 `dsh-model-picker:prefs:v1`）中，不上传、不写 Host 配置。
- **可卸载、可还原**：只通过优先级（`priority: -1`）遮蔽原生 `conversation.input.model` 插槽入口，保留官方 `@deepseek-ai/dsh-client-ui-model-selection` 的 `ModelDirectory` 数据层与 `/model` 斜杠命令。停用或卸载后重启即恢复原样。

## 安装

### 从本地目录安装（开发 / 调试）

在 DSH 中进入插件管理，或通过 `plugin_manager` 的 `install_bundle` 传入本仓库的绝对路径。插件自带预构建好的 `client.js`，安装后即可在 Web / 桌面端加载，**无需 `npm install` 或构建步骤**。

也可以手动在 profile 目录中添加本地链接依赖并启用 bundle：

```jsonc
// <profile>/package.json
{
  "dependencies": {
    "dsh-model-picker": "link:/absolute/path/to/dsh-model-picker"
  },
  "dsh": {
    "profile": {
      "bundles": ["dsh-model-picker"]
    }
  }
}
```

> 建议同时停用其他替换 `conversation.input.model` 的选择器插件（如 `dsh-model-master`），避免功能重复。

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

- **与模型菜单内子面板的关系**：本插件完全接管模型选择主界面，因此不渲染原生菜单里的 `conversation.input.model.options` / `pane` 子插槽（例如「团队模式」入口位于原生菜单的二级面板中）。`/model` 命令与官方模型目录服务不受影响。
- **不接管移动端专用抽屉**：模型面板为响应式弹窗，在窄屏（< 680px）下会自动压缩侧栏；统一胶囊在极窄屏（< 420px）下自动收紧最大宽度，推理轨道缩小每格宽度。
- **数据层兼容**：模型目录、推理档位列表、`off` 档位在官方 DeepSeek 渠道上的隐藏规则均复用官方 `ModelDirectory` 与目录返回结构。若第三方 Provider 未声明 `reasoning.efforts`，则不显示推理胶囊。

## 开发与测试

仓库源码无需安装任何 npm 依赖：

```bash
npm test      # 重新构建 client.js + 运行 node:test 单元测试 + 隐私扫描
npm run build # 仅从 docs/prototype.html 提取 .mp-* 样式并打包 src/* 到 client.js
```

目录结构：

- `index.js` — 极简 Host 端入口（不执行任何网络或 LLM 调用）。
- `cordis.patch.yml` — Bundle 层声明，仅注册 Host 占位行。
- `client.js` — 由 `scripts/build-client.mjs` 自动生成的浏览器包（使用外部 `react`，其余逻辑全部内联）。
- `src/logic.mjs` — 纯函数过滤、排序、搜索与 `localStorage` 偏好读写（直接由 `node:test` 测试）。
- `src/locales.mjs` — 中英文案。
- `src/runtime.js` — React 视图与 `conversation.input.model` 插槽注册。
- `scripts/check-privacy.mjs` — 发布前隐私扫描（拦截本机用户路径、密钥、Token、私人社交链接等）。

## 隐私

- 不发起任何遥测、统计、更新检查或测速请求。
- 不读取 API Key、环境变量或系统凭据。
- 收藏、最近使用、隐藏渠道与最后档位只存于浏览器本地 `localStorage`，清除站点数据即可重置。

## 开源协议

[MIT](LICENSE)
