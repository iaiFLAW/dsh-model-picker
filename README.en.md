# dsh-model-picker

English | [简体中文](README.md)

A **clean, ad-free, Spotlight-style model picker** for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH).

When you have a dozen providers and dozens of models configured, nested dropdown menus and ad-heavy or benchmark-laden pickers get in the way. `dsh-model-picker` does one thing well: **switch models and reasoning effort in three seconds.**

## Preview

> All screenshots below are freshly rendered from [`docs/preview.html`](docs/preview.html) in this repository using the **actual shipped plugin CSS with fictional sample data** (providers, models, workspaces and account labels are invented — `Acme AI`, `Aurora 2.5 Pro`, `Preview Mode`, etc.). They are **not captures of a real DSH session** and contain no real account, workspace/project names, local paths, or provider configuration. Open the preview in a browser and use `?theme=light|dark&state=overview|effort|modal` to reproduce.

| Unified capsule (light) | Effort rail (light) | Model picker modal (light) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/app-light-overview.png" width="420" alt="App screenshot: unified capsule (light)"> | <img src="docs/screenshots/app-light-effort-rail.png" width="420" alt="App screenshot: reasoning effort rail (light)"> | <img src="docs/screenshots/app-light-model-modal.png" width="420" alt="App screenshot: model picker modal (light)"> |
| <img src="docs/screenshots/app-dark-overview.png" width="420" alt="App screenshot: unified capsule (dark)"> | <img src="docs/screenshots/app-dark-effort-rail.png" width="420" alt="App screenshot: reasoning effort rail (dark)"> | <img src="docs/screenshots/app-dark-model-modal.png" width="420" alt="App screenshot: model picker modal (dark)"> |

**UI close-ups (2× captures cropped)**

| Unified capsule · light | Unified capsule · dark |
| :---: | :---: |
| <img src="docs/screenshots/ui-capsule-light.png" width="380" alt="UI screenshot: unified capsule (light)"> | <img src="docs/screenshots/ui-capsule-dark.png" width="380" alt="UI screenshot: unified capsule (dark)"> |
| **Effort rail · light** | **Effort rail · dark** |
| <img src="docs/screenshots/ui-effort-rail-light.png" width="380" alt="UI screenshot: effort rail (light)"> | <img src="docs/screenshots/ui-effort-rail-dark.png" width="380" alt="UI screenshot: effort rail (dark)"> |
| **Model modal · light** | **Model modal · dark** |
| <img src="docs/screenshots/ui-model-modal-light.png" width="380" alt="UI screenshot: model picker modal (light)"> | <img src="docs/screenshots/ui-model-modal-dark.png" width="380" alt="UI screenshot: model picker modal (dark)"> |

## Features

- **Unified "Model · Effort" capsule**: model and reasoning effort live inside one capsule beside the composer, e.g. `model-name · ▥ Max ⌄` (shown as the fictional `Aurora 2.5 Pro · ▥ Max ⌄` in the sample screenshots below), capped at 360px wide with ellipsis for long model names. **Click the left zone (model name) for models, click the right zone (effort) for reasoning effort** — one consistent look, less width.
- **Two-pane Spotlight model modal with smooth open/close motion**: appears only when clicking the capsule's left zone. Left rail for All models / Favorites / Recent / Providers (with counts); right pane for model rows. Rows only show a quiet static "Reasoning" tag — no interactive effort buttons inside. The modal fades/slides/scales in with a subtle settle and fades/scales out on close, matching the effort rail's motion language.
- **Floating reasoning-effort rail**: clicking the right zone opens a compact pill rail 4px above the unified capsule (e.g. `Low · High · Max`), with a subtle spring-in and fade-out; choose by click or `←` / `→`, with a sliding glider. No model modal, no backdrop, no black toasts. A spinner shows in the capsule while saving, a soft pulse confirms success, and errors appear inline in the rail then revert.
- **Multi-keyword cross-provider search**: type `claude opus` or `deepseek v4` (space-separated tokens) to match model name, model ID, and provider name/ID across all non-hidden providers. An optional "This provider only" checkbox narrows search when inside a provider tab.
- **Provider hiding & restore**: the eye button appears only on hover or keyboard focus (the count swaps out cleanly underneath, with no overlap). Restore individual providers or restore all from the "Hidden providers" popover at the bottom-left. If your active model's provider is hidden, a gentle banner offers one-click restore without interrupting your chat.
- **Favorites & recents**: star models via the icon or `Ctrl/Cmd + D`. Successful switches populate "Recent" (up to 10) and remember the last effort you used for each model.
- **Full keyboard support**: in the model modal, `↑`/`↓` move highlight, `Enter` selects, `Ctrl/Cmd + D` toggles favorite, `Esc` closes. In the effort capsule, `←`/`→` move between options, `Enter` selects, `Esc` closes the rail.
- **Bilingual UI**: follows DSH's language setting (Simplified Chinese / English), including the plugin detail page metadata.
- **Zero ads, zero benchmarks, zero telemetry**: no promo banners, QR codes, latency probes, analytics, or external network calls. Preferences live only in browser `localStorage` under `dsh-model-picker:prefs:v1`.
- **Non-destructive integration**: shadows only the `conversation.input.model` slot entry (`priority: -1`) while keeping the official `@deepseek-ai/dsh-client-ui-model-selection` `ModelDirectory` store and `/model` command intact. Disable or uninstall and restart to revert.

## Installation

Install this folder as a DSH bundle via plugin management (or `plugin_manager` `install_bundle` with the absolute path to this repo). A prebuilt `client.js` is committed and shipped, so **no `npm install` or build step is required** after installation.

Manual `link:` setup in a profile:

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

> Disable other model-seat replacement plugins (such as `dsh-model-master`) to avoid overlapping UI.

## Shortcuts

| Action | Effect |
| --- | --- |
| Click the left zone (model name) of the unified capsule | Smoothly open the model picker modal (model switching only) |
| Click the right zone (effort, e.g. `▥ Max ⌄`) | Open the floating pill rail right above the capsule — never the full modal |
| Click another effort option in the rail | Switch the current model's reasoning effort in place; the capsule glides to the new level and closes |
| Type space-separated keywords | Filter across name / ID / provider |
| Click provider eye icon | Hide that provider |
| Click "Hidden providers" (bottom-left) | Inspect, restore one, or restore all |
| `↑` / `↓` | Move highlight through visible rows |
| `Enter` | Select highlighted model with remembered/default effort |
| `Ctrl+D` (`Cmd+D` on macOS) | Toggle favorite on highlighted model |
| `Esc` / backdrop click / `×` / clicking the current model row | Smoothly slide/scale the modal out and return focus |
| `←` / `→`, `Enter`, `Esc` inside the effort rail | Move / confirm effort, or dismiss the rail |

## Trade-offs & limitations

- **Native menu sub-slots**: this plugin replaces the model seat entirely and does not render the native dropdown's `conversation.input.model.options` / `pane` sub-slots (where toggles like Team Mode live in the native menu). `/model` and the official model directory service still work normally.
- **Responsive modal**: on narrow viewports (`< 680px`) the provider rail compacts automatically; under `420px` the unified capsule tightens its max width and the effort rail narrows its cells.
- **Catalog-driven efforts**: reasoning efforts and the DeepSeek official `off` hiding rule follow the official `ModelDirectory` catalog. Providers without `reasoning.efforts` simply show no capsule.

## Development

Zero npm dependencies required:

```bash
npm test      # rebuilds client.js, runs node:test unit tests, runs privacy scan
npm run build # rebuilds client.js from docs/prototype.html styles + src/*
```

- `src/logic.mjs` — pure filtering, ranking, and preference helpers (unit tested directly).
- `src/locales.mjs` — `zh` / `en` strings.
- `src/runtime.js` — React view and `conversation.input.model` slot registration.
- `scripts/build-client.mjs` — bundles everything into `client.js` and emits `locale/*.json`.
- `scripts/check-privacy.mjs` — blocks local user paths, tokens, keys, and personal links from being published.

## Privacy

- No telemetry, analytics, update pings, or speed tests.
- Never reads API keys or credentials.
- Only `localStorage` is used for UI preferences.

## License

[MIT](LICENSE)
