# dsh-model-picker

[English](README.en.md) | 简体中文

一款为 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)（DSH）设计的**干净、零广告、Spotlight 风格模型选择器**。

当你配置了十几个 Provider、几十个模型时，原生的二级菜单和带推广/广告位、测速延迟的第三方选择器都会变得很笨重。`dsh-model-picker` 只专注一件事：**让你在三秒内找到并切换想用的模型和推理档位**。

## 特性

- **双栏 Spotlight 布局**：左侧是渠道栏（全部模型 / 收藏 / 最近使用 / 各 Provider 及其模型数），右侧是模型列表。
- **行内推理档位（Effort Pills）**：支持推理的模型直接在同一行展示 `Low / Med / High / Max` 档位，点击即切换；当前模型切换档位**不关闭面板**，方便连续对比档位。
- **多关键词跨渠道搜索**：输入 `claude opus` 或 `deepseek v4`（空格分隔多个关键词），自动跨所有未隐藏渠道匹配模型名称、模型 ID 和渠道名称。在渠道内搜索时也可勾选「仅本渠道」。
- **渠道隐藏与恢复**：鼠标移到左侧渠道上的眼睛图标即可隐藏不常用的渠道；左下角「已隐藏渠道」支持单个恢复或一键全部恢复。若当前正在使用的渠道被隐藏，面板顶部会给出温和提示与一键恢复按钮，**不会中断当前会话**。
- **收藏与最近使用**：点击星标或按 `Ctrl/Cmd + D` 收藏；成功切换过的模型自动进入「最近使用」（最多 10 条）并记住你为该模型最后选用的推理档位。
- **完整键盘操作**：`↑` / `↓` 移动高亮，`Enter` 切换选中模型，`Ctrl/Cmd + D` 收藏，`Esc` 直接关闭并归还焦点给输入区按钮。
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
| 点击底部输入框右侧的模型名 | 打开模型选择面板 |
| 输入关键词（空格分隔多个词） | 跨渠道过滤名称 / ID / 渠道 |
| 点击左侧眼睛图标 | 隐藏该渠道 |
| 点击左下角「已隐藏渠道」 | 查看、单个恢复或全部恢复隐藏渠道 |
| 点击行内 `Low` / `Med` / `High` 等胶囊 | 以该推理档位切换到该模型（当前模型不关闭面板） |
| `↑` / `↓` | 在可见列表中循环移动高亮 |
| `Enter` | 切换到当前高亮模型（使用记住或默认档位） |
| `Ctrl+D`（macOS 上亦支持 `Cmd+D`） | 收藏 / 取消收藏当前高亮模型 |
| `Esc` / 点击遮罩 / 点击右上角 `×` | 直接关闭面板 |

## 设计取舍与已知限制

- **与模型菜单内子面板的关系**：本插件完全接管模型选择主界面，因此不渲染原生菜单里的 `conversation.input.model.options` / `pane` 子插槽（例如「团队模式」入口位于原生菜单的二级面板中）。`/model` 命令与官方模型目录服务不受影响。
- **不接管移动端专用抽屉**：面板为响应式弹窗，在窄屏（< 680px）下会自动压缩侧栏与档位胶囊宽度。
- **数据层兼容**：模型目录、推理档位列表、`off` 档位在官方 DeepSeek 渠道上的隐藏规则均复用官方 `ModelDirectory` 与目录返回结构。若第三方 Provider 未声明 `reasoning.efforts`，则不显示档位胶囊。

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
