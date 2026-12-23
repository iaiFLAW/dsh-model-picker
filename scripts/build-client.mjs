#!/usr/bin/env node
/**
 * Assemble the self-contained browser bundle `client.js` from:
 *   - styles extracted from docs/prototype.html (`.mp-*` rules only, no `:root` overrides)
 *   - src/logic.mjs   (pure functions, unit-tested directly)
 *   - src/locales.mjs (zh / en dictionaries)
 *   - src/runtime.js  (React view + slot registration)
 *
 * Zero external npm dependencies. Run `node scripts/build-client.mjs` after editing src/.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => fs.readFileSync(path.join(root, p), 'utf8')

const protoHtml = read('docs/prototype.html')
const styleMatch = protoHtml.match(/<style>([\s\S]*?)<\/style>/)
if (!styleMatch) throw new Error('prototype.html <style> block not found')

/** Parse top-level CSS rules with balanced braces. */
function parseCssBlocks(src) {
  const blocks = []
  let i = 0
  while (i < src.length) {
    while (i < src.length && /\s/.test(src[i])) i++
    if (i >= src.length) break
    if (src[i] === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end === -1 ? src.length : end + 2
      continue
    }
    const open = src.indexOf('{', i)
    if (open === -1) break
    const header = src.slice(i, open).trim()
    let depth = 1
    let j = open + 1
    while (j < src.length && depth > 0) {
      if (src[j] === '{') depth++
      else if (src[j] === '}') depth--
      j++
    }
    blocks.push({ header, body: src.slice(open + 1, j - 1), raw: src.slice(i, j) })
    i = j
  }
  return blocks
}

function isAllowedSelector(sel) {
  const parts = sel.split(',').map(s => s.trim())
  return parts.length > 0 && parts.every(p => p.startsWith('.mp-'))
}

const cssPieces = []
for (const block of parseCssBlocks(styleMatch[1])) {
  if (block.header.startsWith('@keyframes')) {
    if (block.header.startsWith('@keyframes mp')) cssPieces.push(block.raw)
  } else if (block.header.startsWith('@media')) {
    const inner = parseCssBlocks(block.body).filter(b => isAllowedSelector(b.header)).map(b => b.raw).join('\n')
    if (inner.trim()) cssPieces.push(`${block.header} {\n${inner}\n}`)
  } else if (isAllowedSelector(block.header)) {
    cssPieces.push(block.raw)
  }
}

// Extra rules for real DSH integration (not present in prototype static CSS).
cssPieces.push(`
.mp-trigger:disabled { opacity: .55; cursor: default; }
.mp-trigger:disabled:hover { background: transparent; }
.mp-trigger-label, .mp-trigger-effort { display: var(--dsh-composer-model-text-display, inline-block); }
.mp-trigger-icon { display: var(--dsh-composer-model-icon-display, none); flex: none; }
.mp-failures { margin: 2px 12px 4px; font-size: 11px; color: var(--dsw-alias-state-warn-label); flex: none; }
.mp-failures-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 8px; border-radius: 8px; background: color-mix(in srgb, var(--dsw-static-amber-500) 10%, transparent); }
.mp-failures-toggle { border: none; background: none; color: inherit; cursor: pointer; padding: 0; font-size: 11px; text-align: left; flex: 1; }
.mp-failures-list { margin: 4px 0 2px; padding: 6px 8px; max-height: 92px; overflow-y: auto; border-radius: 8px; background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); line-height: 1.55; word-break: break-word; }
.mp-failures-item + .mp-failures-item { margin-top: 3px; }
.mp-retry-mini { border: none; background: transparent; color: var(--dsw-alias-button-info-fill); font-weight: 600; cursor: pointer; font-size: 11px; padding: 0 2px; flex: none; }
.mp-kbd-esc { font-size: 11px; color: var(--dsw-alias-label-caption); border: 1px solid var(--dsw-alias-border-l2); border-radius: 5px; padding: 0 5px; line-height: 16px; flex: none; }
.mp-modal--shake { animation: mpShake .3s ease; }
.mp-prov-row { display: flex; align-items: center; gap: 2px; border-radius: 8px; }
.mp-prov-row:has(.mp-prov-btn.active) { background: var(--dsw-alias-interactive-bg-active); }
.mp-prov-row .mp-prov-btn { flex: 1; min-width: 0; }
.mp-prov-btn.active, .mp-prov-btn:hover { background: transparent; }
.mp-prov-btn { display: flex; align-items: center; gap: 7px; flex: 1; min-width: 0; border: none; background: transparent; color: var(--dsw-alias-label-primary); padding: 6px 8px; border-radius: 8px; font-size: 12px; cursor: pointer; text-align: left; }
.mp-prov-btn:hover { background: var(--dsw-alias-interactive-bg-hover); }
.mp-prov-btn.active { background: var(--dsw-alias-interactive-bg-active); }
.mp-prov-count { font-size: 10px; color: var(--dsw-alias-label-caption); flex: none; }
.mp-prov-dot { width: 5px; height: 5px; border-radius: 50%; background: var(--dsw-alias-button-info-fill); flex: none; }
.mp-prov-hide { border: none; background: transparent; color: var(--dsw-alias-label-caption); cursor: pointer; width: 24px; height: 26px; border-radius: 6px; display: flex; align-items: center; justify-content: center; flex: none; }
.mp-prov-hide:hover { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
.mp-rail-scroll { flex: 1; overflow-y: auto; min-height: 0; }
.mp-rail-footer { position: relative; flex: none; border-top: 1px solid var(--dsw-alias-border-l1); padding: 6px; }
.mp-hidden-toggle { display: flex; align-items: center; gap: 7px; width: 100%; border: none; background: transparent; color: var(--dsw-alias-label-secondary); font-size: 12px; padding: 6px 8px; border-radius: 8px; cursor: pointer; }
.mp-hidden-toggle:hover { background: var(--dsw-alias-interactive-bg-hover); }
.mp-hidden-pop { position: absolute; left: 8px; bottom: calc(100% + 4px); width: 220px; z-index: 20; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; box-shadow: var(--dsw-elevation-prominent); padding: 8px; }
.mp-hidden-pop-head { display: flex; align-items: center; justify-content: space-between; font-size: 11px; color: var(--dsw-alias-label-secondary); padding: 2px 4px 6px; }
.mp-link-btn { border: none; background: transparent; color: var(--dsw-alias-button-info-fill); font-size: 11px; cursor: pointer; padding: 0; }
.mp-hidden-item { display: flex; align-items: center; justify-content: space-between; width: 100%; border: none; background: transparent; color: var(--dsw-alias-label-primary); font-size: 12px; padding: 6px; border-radius: 6px; cursor: pointer; text-align: left; }
.mp-hidden-item:hover { background: var(--dsw-alias-interactive-bg-hover); }
.mp-nav-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1; min-width: 0; }
.mp-scope-check { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--dsw-alias-label-secondary); cursor: pointer; white-space: nowrap; }
.mp-banner { margin: 6px 14px 2px; padding: 7px 10px; border-radius: 8px; font-size: 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex: none; line-height: 1.45; }
.mp-banner--error { background: color-mix(in srgb, var(--dsw-static-red-500) 12%, transparent); color: var(--dsw-alias-state-error-primary); border: 1px solid color-mix(in srgb, var(--dsw-static-red-500) 30%, transparent); }
.mp-banner--warn { background: color-mix(in srgb, var(--dsw-static-amber-500) 10%, transparent); color: var(--dsw-alias-state-warn-label); }
.mp-banner-retry { border: 1px solid currentColor; background: transparent; color: inherit; font-size: 11px; border-radius: 6px; padding: 3px 10px; cursor: pointer; flex: none; }
.mp-effort-pill.just-set { outline: 2px solid var(--dsw-alias-button-info-fill); outline-offset: 1px; }
.mp-toast { position: absolute; left: 50%; bottom: 46px; transform: translateX(-50%); z-index: 30; pointer-events: none; font-size: 12px; padding: 7px 14px; border-radius: 9px; background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-base); box-shadow: var(--dsw-elevation-prominent); white-space: nowrap; }
.mp-body-toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 2000; pointer-events: none; font-size: 12px; padding: 7px 14px; border-radius: 9px; background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-base); box-shadow: var(--dsw-elevation-prominent); transition: opacity .25s ease; }
@media (max-width: 680px) {
  .mp-modal { width: calc(100vw - 16px); height: min(78dvh, 620px); }
  .mp-rail { width: 132px; }
  .mp-prov-btn { padding-left: 7px; font-size: 12px; }
  .mp-efforts { flex-wrap: wrap; max-width: 118px; justify-content: flex-end; }
  .mp-keys span:nth-child(n+3) { display: none; }
}
`)

const logicSrc = read('src/logic.mjs')
  .replace(/^export\s+(const|function)\s+/gm, '$1 ')
const localesSrc = read('src/locales.mjs')
  .replace(/^export\s+const\s+/gm, 'const ')
const runtimeSrc = read('src/runtime.js')
  .replace(/\/\/ Body toast styles appended[\s\S]*$/, '')

const banner = `/**
 * dsh-model-picker — browser client (auto-generated by scripts/build-client.mjs; DO NOT EDIT client.js directly).
 *
 * Pure React.createElement model picker replacing only the conversation.input.model
 * slot at priority -1. Uses the official ModelDirectory store/load/select and DSH --dsw-* tokens.
 * License: MIT.
 */
window.__ModuleLoader__.load({
  id: 'dsh-model-picker',
  factory: (require) => {
    'use strict'
    const React = require('react')
`

const footer = `
    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), NS + ': dictionaries')

        const modelSelectable = (address) => address === undefined || address.mode === 'continuable'
        let sessions = null
        try { sessions = ctx.sessions } catch { sessions = null }

        ctx.slots.inject('conversation.input.model', () => ctx.slots.register({
          name: 'conversation.input.model',
          locale: NS,
          priority: -1,
          inject: (sessionId) => {
            const models = ctx.get('modelDirectories') || ctx.modelDirectories
            if (!models || typeof models.directoryFor !== 'function') {
              throw new Error('dsh-model-picker: modelDirectories service is unavailable')
            }
            const directory = models.directoryFor(sessionId)
            const address = sessions ? sessions.subagentAddress(sessionId) : undefined
            const available = modelSelectable(address)
            return {
              available,
              directory: directory.store,
              load: () => {
                if (!available) return
                directory.load().catch(() => {})
              },
              resolveText: (text) => ctx.locale.resolveText(text),
              select: (selection) => available
                ? directory.select(selection)
                : Promise.resolve({ ok: false, error: { code: 'unavailable', message: 'Model selection unavailable' } }),
            }
          },
        }, ModelPicker))
      },
    }
  },
})
`

const bundle = banner + logicSrc + '\n' + localesSrc + '\nconst NS = "dsh-model-picker"\nconst MODEL_PICKER_CSS = ' + JSON.stringify(cssPieces.join('\n')) + '\n\n' + runtimeSrc + '\n' + footer
fs.writeFileSync(path.join(root, 'client.js'), bundle, 'utf8')
console.log(`Built client.js (${bundle.length} bytes)`)

// Emit standalone locale JSONs for DSH plugin detail page metadata.
fs.mkdirSync(path.join(root, 'locale'), { recursive: true })
const meta = {
  zh: { title: '模型选择器（清爽无广告）', description: '替代原生模型选择器的纯净面板：左侧渠道栏、行内推理档位、收藏与最近使用、渠道隐藏，零广告零遥测。' },
  en: { title: 'Model Picker', description: 'A clean, ad-free Spotlight model picker for DeepSeek Harness: provider rail, inline effort pills, favorites, recents and provider hiding.' },
}
for (const lang of ['zh', 'en']) {
  fs.writeFileSync(
    path.join(root, 'locale', `${lang}.json`),
    JSON.stringify({ meta: meta[lang] }, null, 2) + '\n',
    'utf8',
  )
}
