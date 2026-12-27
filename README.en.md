# dsh-model-picker

English | [简体中文](README.md) | [Changelog](CHANGELOG.md) | [GitHub Releases](https://github.com/iaiFLAW/dsh-model-picker/releases) | [npm](https://www.npmjs.com/package/@iaiflaw/dsh-model-picker)

A **clean, ad-free, Spotlight-style model picker** for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (DSH).

When you have a dozen providers and dozens of models configured, nested dropdown menus and ad-heavy or benchmark-laden pickers get in the way. `dsh-model-picker` does one thing well: **switch models and reasoning effort in three seconds.**

> Current version: **v0.1.5**, published to npm as the scoped package **`@iaiflaw/dsh-model-picker`**. This plugin only replaces the model-picker UI in the composer. It **does not modify DSH core**, and it **requires the official model-selection plugin to stay enabled** (see [Compatibility & official dependency](#compatibility--official-dependency-verified)).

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

- **Unified "Model · Effort" capsule**: model and reasoning effort live inside one capsule beside the composer, e.g. `model-name · ▥ Max ⌄` (shown as the fictional `Aurora 2.5 Pro · ▥ Max ⌄` in the sample screenshots), capped at 360px wide with ellipsis for long model names. **Click the left zone (model name) for models, click the right zone (effort) for reasoning effort** — one consistent look, less width. **The model name never disappears in narrow windows**: the capsule ignores DSH's `data-model-compact` icon substitution and always keeps an identifiable model name (ellipsized first). Plugin-owned container-width tiers tighten the pill; when even a readable prefix no longer fits, the host toolbar wraps naturally instead of turning the name into a label-less star.
- **Two-pane Spotlight model modal with smooth open/close motion**: appears only when clicking the capsule's left zone. Left rail for All models / Favorites / Recent / Providers (with counts); right pane for model rows. Rows only show a quiet static "Reasoning" tag — no interactive effort buttons inside. The modal fades/slides/scales in with a subtle settle and fades/scales out on close, matching the effort rail's motion language.
- **Floating reasoning-effort rail**: clicking the right zone opens a compact pill rail 4px above the unified capsule (e.g. `Low · High · Max`), with a subtle spring-in and fade-out; choose by click or `←` / `→`, with a sliding glider. No model modal, no backdrop, no black toasts. A spinner shows in the capsule while saving, a soft pulse confirms success, and errors appear inline in the rail then revert.
- **Multi-keyword cross-provider search**: type `claude opus` or `deepseek v4` (space-separated tokens) to match model name, model ID, and provider name/ID across all non-hidden providers. An optional "This provider only" checkbox narrows search when inside a provider tab.
- **Provider hiding & restore**: the eye button appears only on hover or keyboard focus (the count swaps out cleanly underneath, with no overlap). Restore individual providers or restore all from the "Hidden providers" popover at the bottom-left. If your active model's provider is hidden, a gentle banner offers one-click restore without interrupting your chat.
- **Favorites & recents**: star models via the icon or `Ctrl/Cmd + D`. **New favorites go to the front and keep that order in the Favorites view and the favorite group of All models**; successful switches populate "Recent" (newest first, up to 10) and remember the last effort used for each model. Preferences sync immediately across multiple session instances in one tab and also adopt `storage` events from other tabs.
- **Full keyboard support**: in the model modal, `↑`/`↓` move highlight, `Enter` selects, `Ctrl/Cmd + D` toggles favorite, `Esc` closes. In the effort capsule, `←`/`→` move between options, `Enter` selects, `Esc` closes the rail.
- **Bilingual UI**: follows DSH's language setting (Simplified Chinese / English), including the plugin detail page metadata.
- **Zero ads, zero benchmarks, zero telemetry**: no promo banners, QR codes, latency probes, analytics, or external network calls. Preferences live only in browser `localStorage` under `dsh-model-picker:prefs:v1`.
- **Non-destructive integration**: shadows only the `conversation.input.model` slot entry (`priority: -1`) while keeping the official `@deepseek-ai/dsh-client-ui-model-selection` `ModelDirectory` store and `/model` command intact. Disable or uninstall and restart to revert.

## Compatibility & official dependency (verified)

| Item | Status & contract |
| --- | --- |
| Verified DSH version | **DeepSeek Harness Desktop 0.4.0-rc.1** (real session in the local desktop profile; verified with both a local development link and the npm registry 0.1.5 installation) |
| Distribution names | **npm: `@iaiflaw/dsh-model-picker`** ([npmjs](https://www.npmjs.com/package/@iaiflaw/dsh-model-picker)) · GitHub: `iaiFLAW/dsh-model-picker`. The unscoped npm name `dsh-model-picker` belongs to another project; do not mix them. Both `package.json` `name` and the bundle module name in `cordis.patch.yml` are `@iaiflaw/dsh-model-picker` |
| Declared ranges | `package.json`: `engines.node >= 22`, `engines.dsh >= 0.4.0-rc.1 < 0.5.0-0`. Other 0.4.x patch releases were not individually tested; 0.3.x and 0.5.x are unsupported |
| Node.js | ≥ 22; verified locally on **v24.15.0**; CI covers Node 22 and 24 |
| **Official plugin (must stay enabled)** | [`@deepseek-ai/dsh-client-ui-model-selection`](https://github.com/deepseek-ai/deepseek-harness), shipped with DSH 0.4.0-rc.1. It provides the `modelDirectories` service, `ModelDirectory` state machine and `/model` command. **Do not disable or uninstall it**; without it this plugin does not claim the slot and model switching / `/model` will not work |
| Slot contract | `conversation.input.model` (DSH 0.4.0-rc.1: `single` / `session` scope). Registers with `priority: -1` and `inject(sessionId)` -> `{ available, directory, load, resolveText, select }`, consuming the owner's `locked` and the standard `useDocumentPortal`. Does not register the official selector's `label` / `teamIcon` trigger sub-slots or its `options` / `pane` menu sub-slots |
| ModelDirectory contract | Resolves the official per-session shared directory via `ctx.modelDirectories.directoryFor(sessionId)`: `directory.store` (`subscribe` / `getSnapshot`), `directory.load(): Promise<ModelDirectoryState>`, `directory.select(selection): Promise<RemoteResult<void>>`. The new optional `retainedEffort` field of the 0.4 `ModelDirectoryState` is not required by this plugin. The plugin never copies the state machine or calls Host APIs directly |
| Session contract | `ctx.sessions.subagentAddress(sessionId)`: `undefined` = ordinary session, `{ mode: 'continuable' }` = switchable continuable subagent, other modes disable the capsule; missing/throwing `sessions` degrades as unavailable |
| Safe degradation | Missing `modelDirectories` service: no slot registration and no throw. Missing/throwing `directoryFor` / store / `select` / `load`: disabled side-effect-free fallback capsule. Rejected advisory `load()` is caught and surfaced on the store. Never touches DSH core or official plugin files |
| Responsive layout | `docs/preview.html` verified at **390×844, 360×640, 320×568**: capsule, effort rail and modal remain inside the viewport (`mp-modal-frame` 8px inset, `mp-rail` 132px, `mp-cell` 38px, capsule capped at `min(340px, 66vw)`). Not touch-tested on a physical phone |
| Responsive capsule in real DSH | Verified in DSH 0.4.0-rc.1 across **1440–320px**: the host still sets `data-model-compact`, but it no longer affects this plugin — the model label stays visible and the decorative icon stays hidden; the new 0.4 `display:contents` model wrapper does not break the container queries. Plugin-owned `@container` tiers keyed to the host composer row tighten the pill; elsewhere the host toolbar wraps naturally with the fuller name and no horizontal overflow. The 182px floor keeps an identifiable prefix such as `DeepSeek V4…` in the real 13px font; the new 28-character catalog label (255.33px natural pill) stays completely visible from the 588px wide band up to desktop widths. Long names and light/dark themes were checked. Not touch-tested on a physical phone |

> **Keep the official model-selection plugin enabled.** This plugin is a UI overlay, not a `ModelDirectory` implementation. It claims the composer seat only while `modelDirectories` is available via Cordis `ctx.inject(['slots', 'modelDirectories', 'sessions'])`. Disabling the official plugin silently leaves the slot unregistered and the plugin provides no model functionality; restore the official plugin to use this UI. Also disable any other plugin replacing `conversation.input.model` (such as `dsh-model-master`) to avoid overlapping seats.

## Installation

**Easiest for other devices**: install the scoped npm package through DSH plugin management's `install_bundle`. DSH runs pnpm to download and install from the npm registry into the current profile. The package already contains the prebuilt `client.js`, so **another device does not need to clone, download a zip, run `npm install`, or build locally**.

### Option A — install from npm (recommended; nothing local required for non-developers)

On another device, ask the DSH Agent in a session to run:

```
plugin_manager action=install_bundle target=@iaiflaw/dsh-model-picker@0.1.5
```

Or install the latest npm release:

```
plugin_manager action=install_bundle target=@iaiflaw/dsh-model-picker
```

If that device already has the old unscoped local/GitHub package `dsh-model-picker`, remove that old bundle first so two model-selection plugins do not fight over the slot. npm page: https://www.npmjs.com/package/@iaiflaw/dsh-model-picker

### Option B — clone from GitHub (developers / offline)

```bash
git clone https://github.com/iaiFLAW/dsh-model-picker.git
# or pin the verified release
git clone --branch v0.1.5 https://github.com/iaiFLAW/dsh-model-picker.git
```

Open plugin management in DSH, or pass the cloned directory's absolute path to `install_bundle`:

```
plugin_manager action=install_bundle target=<absolute-path>/dsh-model-picker
```

The prebuilt `client.js` is committed, so **no `npm install` or build step is required** to install and load the plugin in Web / Desktop.

### Option C — download from GitHub Releases

Download `dsh-model-picker-v0.1.5.zip` or `.tgz` from [Releases](https://github.com/iaiFLAW/dsh-model-picker/releases), extract it into any local directory (the top-level folder is `dsh-model-picker/`), then select that folder in DSH plugin management or point `install_bundle` at the extracted directory.

### Option D — local `link:` in a profile

Add a link dependency and enable the bundle in `<profile>/package.json`:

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

### Post-install checklist

1. Confirm the official **`@deepseek-ai/dsh-client-ui-model-selection`** plugin is enabled; re-enable it if it was disabled earlier.
2. Disable any other model-selector plugin replacing `conversation.input.model`.
3. Restart DSH Desktop or refresh the Web window (Ctrl+R). A single `Model · ▥ Max ⌄` capsule should appear beside the composer. Left zone opens the two-pane model modal; right zone opens the effort rail 4px above the capsule.
4. If no capsule appears, check plugin management for `@iaiflaw/dsh-model-picker` being enabled at version 0.1.5, confirm DSH is a supported `0.4.x` release, and verify the official plugin is enabled. Remove any stale `dsh-model-picker` entry from the old distribution first.

## Uninstall & restore

1. Disable or uninstall `@iaiflaw/dsh-model-picker` in DSH plugin/bundle management; if the old local/GitHub package name is also present, remove `dsh-model-picker` too.
2. With a `link:` setup, remove `@iaiflaw/dsh-model-picker` from `<profile>/package.json` `dependencies` and `dsh.profile.bundles`, then resync/install dependencies.
3. Refresh the Web window or restart DSH Desktop. The composer should return to the official model selector and `/model` keeps working — **do not uninstall or disable the official `@deepseek-ai/dsh-client-ui-model-selection` plugin**.
4. The Host half is an empty operation (one placeholder row in `cordis.patch.yml`); no database, config file, or system service is mutated. Optional: clear browser-local preferences with `localStorage.removeItem('dsh-model-picker:prefs:v1')` in devtools (or clear site data).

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

- **Native trigger/menu sub-slots**: this plugin replaces the model seat entirely and does not render the official selector's `conversation.input.model.teamIcon` / `label` trigger sub-slots or the native dropdown's `conversation.input.model.options` / `pane` sub-slots (where toggles like Team Mode live in the native menu; Team mode can be configured in DSH's agent-team collaboration panel). `/model` and the official model directory service still work normally.
- **Responsive modal**: on narrow viewports (`≤680px`) the provider rail compacts and less-important keyboard hints are hidden; under `420px` the effort rail narrows its cells and the capsule tightens its max width. The capsule also uses plugin-owned container-query tiers: at row content width ≥588px the wide tier caps the pill to **258–324px** from the space left in the host row. DSH 0.4 measures about 244px of non-pill row content and gap at the widest 654px row, so reserving 330px still leaves ~86px headroom; the new 28-character catalog name has a 255.33px natural pill and stays fully single-line from the 588px tier floor up to desktop widths, while extremely long names truncate cleanly at the 324px cap. At 446–460px the narrow tier caps it to 182–196px. The model name is always ellipsized first, with a 182px pill floor that keeps a recognizable prefix such as `DeepSeek V4…` in the real 13px font; when even that cannot fit, the host toolbar wraps naturally and shows the fuller name. Verified in real DSH 0.4.0-rc.1 across 1440–320px with the 28-character catalog name and light/dark themes. During generation the host hides `.standardControls` (the model slot yields to the activity/stop controls alongside the official trigger — existing DSH behavior); the locked/saving reserved state is covered by regression renders. Not touch-tested on a real phone.
- **Catalog-driven efforts**: reasoning efforts and the DeepSeek official `off` hiding rule follow the official `ModelDirectory` catalog. Providers without `reasoning.efforts` simply show no capsule.
- **Switch races & recovery**: model/effort selection records preferences with functional updates against the latest shared prefs, so another session's favorite/hidden-provider changes made while a selection is pending are never overwritten. Duplicate in-flight attempts on one instance are ignored; failures (`{ ok: false }`, rejected Promise, or sync throw) release busy state, keep the current model unchanged, and can be retried from the modal/rail.
- **npm distribution & package name**: the plugin is published as `@iaiflaw/dsh-model-picker`; the unscoped npm name `dsh-model-picker` belongs to another project and neither can nor should be used to install this plugin. CI runs tests, syntax, generated-artifact consistency and `npm pack --dry-run` inventory/license checks; npm publish is performed manually by the maintainer after authentication, not automatically in CI.

## Development, tests & CI

Zero npm dependencies required:

```bash
npm run build        # extract .mp-* CSS from docs/prototype.html + bundle src/* into client.js, emit locale/*.json
npm run check:build  # read-only: committed client.js / locale metadata must match sources byte-for-byte
npm run check:syntax # node --check on every JS/MJS source, script, test and generated bundle
npm run check:pack   # npm pack --dry-run --json: inventory, DSH metadata and complete MIT LICENSE
npm test             # rebuild + all node:test suites + full privacy gate (working tree + Git history + screenshot metadata)
npm run verify       # check:build -> check:syntax -> check:pack -> npm test
```

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the same checks automatically on pushes/PRs across **Ubuntu + Windows × Node 22 + Node 24**. Checkout uses `fetch-depth: 0` so the privacy gate can inspect the complete Git history. `check:pack` verifies the package includes the prebuilt `client.js`, sources, scripts, tests, docs, `docs/preview.html` and all 12 screenshots, with complete MIT license text.

**Browser module identity (fixed in v0.1.4, re-verified on 0.4.0-rc.1)**: DSH has keyed client modules by the resolved package name since 0.3.0-rc.4, and 0.4.0-rc.1 still does. `scripts/build-client.mjs` reads `package.json.name` and emits `window.__ModuleLoader__.load({ id: "@iaiflaw/dsh-model-picker", ... })`; `buildArtifacts()` asserts during the build that there is exactly one registration and its `id === package.json.name`; `check:pack` repeats the assertion on the packaged artifact; the `test/client-bundle.test.mjs` VM harness and dedicated regression verify it as well. The original 0.1.3 package hard-coded the legacy id `dsh-model-picker`, so a fresh install applied successfully but never registered in the live slot; 0.1.4 fixes and supersedes it. The locale namespace `dsh-model-picker` and Host entry `name: model-picker` are unchanged.

- `src/logic.mjs` — pure filtering, ranking, search and preference helpers (unit tested directly).
- `src/locales.mjs` — `zh` / `en` strings.
- `src/runtime.js` — React view, shared preference sync, concurrency guards and safe-degradation adapter.
- `scripts/build-client.mjs` — bundles `client.js` and emits `locale/*.json`; also exports `buildArtifacts` for the consistency check.
- `scripts/check-build.mjs`, `check-syntax.mjs`, `check-pack.mjs` — generated-artifact, syntax and packaging/license checks.
- `scripts/check-privacy.mjs` — release privacy gate over all Git-tracked/non-ignored text files (including docs, prototype, preview and CI), full reachable Git history (blobs plus commit/tag messages) and PNG/JPEG metadata; detects home paths, private network addresses, common tokens/API keys and personal social/contact links; failures only print rule/location/length with **matched content redacted**.
- `test/*.test.mjs` — logic tests, client behavior/concurrency/degradation/responsive-CSS tests and privacy-scanner regression tests.
- `CHANGELOG.md` — release history (v0.1.5 / v0.1.4 / v0.1.3 / v0.1.2 / v0.1.1 / v0.1.0).
- `docs/preview.html` — standalone preview using the actual plugin CSS with fictional data; `docs/screenshots/` holds the release images.

## Privacy

- No telemetry, analytics, update pings, or speed tests.
- Never reads API keys, environment variables, or system credentials.
- Favorites, recents, hidden providers and last efforts live only in browser `localStorage`; same-origin tabs sync preferences through `storage` events (only the plugin's own preference key is read).
- Release gate: `node scripts/check-privacy.mjs` (included in `npm test`) covers working tree, full Git history and screenshot metadata with redacted failure output.
- Release screenshots are rendered with actual plugin CSS and fictional sample data only; no real DSH session, account name or project name is included.

## License & changelog

[MIT](LICENSE) · see [CHANGELOG.md](CHANGELOG.md) for version history.
