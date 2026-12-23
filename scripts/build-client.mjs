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

// Drop prototype v0.1 rules that the v1.1/v1.2 interaction no longer uses.
const OBSOLETE_SELECTOR = /\.(?:mp-effort-pill|mp-efforts|mp-no-effort|mp-trigger(?:-[a-z]+)?|mp-toast|mp-body-toast|mp-reason-dot|mp-group-head|mp-busy-dot)\b/
function isAllowedSelector(sel) {
  const parts = sel.split(',').map(s => s.trim())
  return parts.length > 0 && parts.every(p => p.startsWith('.mp-') && !OBSOLETE_SELECTOR.test(p))
}

const cssPieces = []
for (const block of parseCssBlocks(styleMatch[1])) {
  if (block.header.startsWith('@keyframes')) {
    const name = block.header.replace(/^@keyframes\s+/, '')
    if (name.startsWith('mp') && !['mpFlash', 'mpFadeIn', 'mpPulse'].includes(name)) cssPieces.push(block.raw)
  } else if (block.header.startsWith('@media')) {
    const inner = parseCssBlocks(block.body).filter(b => isAllowedSelector(b.header)).map(b => b.raw).join('\n')
    if (inner.trim()) cssPieces.push(`${block.header} {\n${inner}\n}`)
  } else if (isAllowedSelector(block.header)) {
    cssPieces.push(block.raw)
  }
}

// Extra rules for real DSH integration and the v1.2 unified capsule / animated modal.
cssPieces.push(`
.mp-toolbar, .mp-toolbar *, .mp-effort-pop, .mp-effort-pop *, .mp-overlay, .mp-overlay * { box-sizing: border-box; }
.mp-toolbar { display: inline-flex; align-items: center; min-width: 0; position: relative; }
.mp-modal .mp-search-input, .mp-modal .mp-search-input:focus, .mp-modal .mp-search-input:focus-visible { border: none; outline: none; box-shadow: none; background: transparent; }
.mp-failures { margin: 2px 12px 4px; font-size: 11px; color: var(--dsw-alias-state-warn-label); flex: none; }
.mp-failures-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 8px; border-radius: 8px; background: color-mix(in srgb, var(--dsw-static-amber-500) 10%, transparent); }
.mp-failures-toggle { border: none; background: none; color: inherit; cursor: pointer; padding: 0; font-size: 11px; text-align: left; flex: 1; }
.mp-failures-list { margin: 4px 0 2px; padding: 6px 8px; max-height: 92px; overflow-y: auto; border-radius: 8px; background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-secondary); line-height: 1.55; word-break: break-word; }
.mp-failures-item + .mp-failures-item { margin-top: 3px; }
.mp-retry-mini { border: none; background: transparent; color: var(--dsw-alias-button-info-fill); font-weight: 600; cursor: pointer; font-size: 11px; padding: 0 2px; flex: none; }
.mp-kbd-esc { font-size: 11px; color: var(--dsw-alias-label-caption); border: 1px solid var(--dsw-alias-border-l2); border-radius: 5px; padding: 0 5px; line-height: 16px; flex: none; }
.mp-scope-check { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--dsw-alias-label-secondary); cursor: pointer; white-space: nowrap; }
.mp-banner { margin: 6px 14px 2px; padding: 7px 10px; border-radius: 8px; font-size: 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex: none; line-height: 1.45; }
.mp-banner--error { background: color-mix(in srgb, var(--dsw-static-red-500) 12%, transparent); color: var(--dsw-alias-state-error-primary); border: 1px solid color-mix(in srgb, var(--dsw-static-red-500) 30%, transparent); }
.mp-banner--warn { background: color-mix(in srgb, var(--dsw-static-amber-500) 10%, transparent); color: var(--dsw-alias-state-warn-label); }
.mp-banner-retry { border: 1px solid currentColor; background: transparent; color: inherit; font-size: 11px; border-radius: 6px; padding: 3px 10px; cursor: pointer; flex: none; }
.mp-footer-cur { flex: 1; min-width: 0; margin-right: 12px; }
.mp-reason-tag { flex: none; display: inline-flex; align-items: center; gap: 4px; padding: 2px 6px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-button-info-fill) 8%, transparent); color: var(--dsw-alias-label-tertiary); font-size: 10px; line-height: 16px; white-space: nowrap; }
.mp-reason-tag .mp-effort-glyph { color: var(--dsw-alias-label-caption); }

/* ── Unified "Model · Effort" capsule ───────────────────────────────────── */
.mp-combo { display: inline-flex; align-items: center; min-width: 0; max-width: min(360px, 60vw); height: 30px; padding: 1px; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--dsw-alias-button-info-fill) 18%, transparent); background: color-mix(in srgb, var(--dsw-alias-button-info-fill) 6%, var(--dsw-alias-bg-layer-1)); color: var(--dsw-alias-label-primary); box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); transition: border-color .18s ease, background .18s ease, box-shadow .18s ease; }
@media (hover: hover) { .mp-combo:hover { border-color: color-mix(in srgb, var(--dsw-alias-button-info-fill) 32%, transparent); background: color-mix(in srgb, var(--dsw-alias-button-info-fill) 9%, var(--dsw-alias-bg-layer-1)); } }
.mp-combo.open { border-color: color-mix(in srgb, var(--dsw-alias-button-info-fill) 42%, transparent); background: color-mix(in srgb, var(--dsw-alias-button-info-fill) 9%, var(--dsw-alias-bg-layer-1)); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-button-info-fill) 11%, transparent); }
.mp-combo.just-changed { animation: mpComboPulse .56s cubic-bezier(.2,.8,.2,1); }
@keyframes mpComboPulse { 0% { box-shadow: 0 0 0 0 color-mix(in srgb, var(--dsw-alias-button-info-fill) 45%, transparent); } 100% { box-shadow: 0 0 0 9px transparent; } }
.mp-combo-model, .mp-combo-effort { appearance: none; border: none; outline: none; background: transparent; height: 100%; display: inline-flex; align-items: center; color: inherit; cursor: pointer; border-radius: 999px; padding: 0; font-family: inherit; transition: background .16s ease, color .16s ease, transform .12s ease, opacity .16s ease; }
.mp-combo-model { padding: 0 8px 0 9px; gap: 4px; font-size: 13px; line-height: 20px; font-weight: 500; min-width: 0; flex: 0 1 auto; }
.mp-combo-model-label { display: var(--dsh-composer-model-text-display, inline-block); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }
.mp-combo-model-icon { display: var(--dsh-composer-model-icon-display, none); flex: none; }
.mp-combo-sep { flex: none; color: var(--dsw-alias-label-caption); font-size: 12px; line-height: 1; margin: 0 1px; user-select: none; pointer-events: none; }
.mp-combo-effort { padding: 0 5px 0 6px; gap: 4px; font-size: 12px; line-height: 20px; font-weight: 650; flex: none; white-space: nowrap; }
.mp-combo-effort .mp-effort-glyph { color: var(--dsw-alias-button-info-fill); }
.mp-combo-effort-label { color: var(--dsw-alias-label-primary); }
.mp-combo-chevron { display: flex; align-items: center; color: var(--dsw-alias-label-tertiary); transition: transform .22s cubic-bezier(.2,.8,.2,1), color .16s ease; flex: none; }
.mp-combo.open .mp-combo-chevron, .mp-combo-chevron.open { transform: rotate(180deg); color: var(--dsw-alias-button-info-fill); }
@media (hover: hover) { .mp-combo-model:hover:not(:disabled), .mp-combo-effort:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); } }
.mp-combo-model.open, .mp-combo-effort.open { background: color-mix(in srgb, var(--dsw-alias-button-info-fill) 13%, transparent); }
.mp-combo-model:active:not(:disabled), .mp-combo-effort:active:not(:disabled) { transform: scale(.96); }
.mp-combo-model:focus-visible, .mp-combo-effort:focus-visible { box-shadow: inset 0 0 0 1.5px var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); }
.mp-combo-model:disabled, .mp-combo-effort:disabled { opacity: .55; cursor: default; }
.mp-combo-effort:disabled .mp-combo-effort-label { color: var(--dsw-alias-label-secondary); }
.mp-combo-busy { width: 11px; height: 11px; border-radius: 50%; border: 1.5px solid color-mix(in srgb, var(--dsw-alias-button-info-fill) 30%, transparent); border-top-color: var(--dsw-alias-button-info-fill); animation: mpEffortSpin .7s linear infinite; flex: none; box-sizing: border-box; display: inline-block; }
@keyframes mpEffortSpin { to { transform: rotate(360deg); } }

/* ── Compact reasoning-effort rail, close above the unified capsule ─────── */
.mp-effort-pop { position: fixed; z-index: 1300; transform: translateY(-100%); display: flex; flex-direction: column; align-items: center; gap: 6px; animation: mpEffortPopIn .2s cubic-bezier(.22,.9,.3,1) both; will-change: transform, opacity; }
.mp-effort-pop--closing { animation: mpEffortPopOut .14s cubic-bezier(.4,0,.6,1) both; pointer-events: none; }
.mp-effort-rail { --mp-cell: 46px; position: relative; display: flex; align-items: center; padding: 4px; border-radius: 999px; background: var(--dsw-alias-bg-layer-1); border: 1px solid color-mix(in srgb, var(--dsw-alias-button-info-fill) 16%, var(--dsw-alias-border-l2)); box-shadow: var(--dsw-elevation-prominent); }
.mp-effort-glider { position: absolute; left: 4px; top: 4px; width: var(--mp-cell); height: 28px; border-radius: 999px; pointer-events: none; background: color-mix(in srgb, var(--dsw-alias-button-info-fill) 15%, var(--dsw-alias-bg-layer-1)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--dsw-alias-button-info-fill) 32%, transparent), 0 2px 6px color-mix(in srgb, var(--dsw-alias-button-info-fill) 16%, transparent); transform: translateX(calc(var(--mp-idx, 0) * var(--mp-cell))); transition: transform .24s cubic-bezier(.25,.9,.3,1); }
.mp-effort-option { position: relative; z-index: 1; width: var(--mp-cell); height: 28px; padding: 0; border: 0; border-radius: 999px; background: transparent; color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 11px; font-weight: 500; line-height: 28px; text-align: center; cursor: pointer; transition: color .16s ease; }
@media (hover: hover) { .mp-effort-option:hover:not(:disabled) { color: var(--dsw-alias-label-primary); } }
.mp-effort-option:focus-visible { outline: none; box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--dsw-alias-button-info-fill) 55%, transparent); color: var(--dsw-alias-label-primary); }
.mp-effort-option.current { color: var(--dsw-alias-label-primary); font-weight: 700; }
.mp-effort-option:disabled { cursor: default; }
.mp-effort-error { max-width: 320px; padding: 6px 10px; border-radius: 10px; font-size: 11px; line-height: 1.45; color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 92%, var(--dsw-alias-state-error-primary)); border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 26%, transparent); box-shadow: var(--dsw-elevation-panel); text-align: center; word-break: break-word; }
@keyframes mpEffortPopIn { 0% { opacity: 0; transform: translateY(calc(-100% + 5px)) scale(.94); } 70% { opacity: 1; transform: translateY(calc(-100% - 1px)) scale(1.015); } 100% { opacity: 1; transform: translateY(-100%) scale(1); } }
@keyframes mpEffortPopOut { from { opacity: 1; transform: translateY(-100%) scale(1); } to { opacity: 0; transform: translateY(calc(-100% + 4px)) scale(.94); } }

/* ── Model modal enter/exit animation, same motion language as the rail ─── */
.mp-overlay { animation: mpOverlayIn .2s ease both; }
.mp-modal-frame { width: min(780px, calc(100vw - 32px)); height: min(548px, calc(100dvh - 80px)); min-height: 0; display: flex; animation: mpModalIn .25s cubic-bezier(.22,.9,.3,1) both; will-change: transform, opacity; }
.mp-overlay--closing { animation: mpOverlayOut .16s ease both; pointer-events: none; }
.mp-overlay--closing .mp-modal-frame { animation: mpModalOut .16s cubic-bezier(.4,0,.6,1) both; }
.mp-modal { width: 100%; height: 100%; }
.mp-modal--shake { animation: mpShake .3s ease; }
@keyframes mpOverlayIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes mpOverlayOut { from { opacity: 1; } to { opacity: 0; } }
@keyframes mpModalIn { 0% { opacity: 0; transform: translateY(14px) scale(.955); } 72% { opacity: 1; transform: translateY(-2px) scale(1.008); } 100% { opacity: 1; transform: translateY(0) scale(1); } }
@keyframes mpModalOut { from { opacity: 1; transform: translateY(0) scale(1); } to { opacity: 0; transform: translateY(7px) scale(.97); } }
@media (max-width: 680px) {
  .mp-modal-frame { width: calc(100vw - 16px); height: min(78dvh, 620px); }
  .mp-rail { width: 132px; }
  .mp-prov-btn { padding-left: 7px; font-size: 12px; }
  .mp-keys span:nth-child(n+3) { display: none; }
}
@media (max-width: 420px) {
  .mp-effort-rail { --mp-cell: 38px; }
  .mp-effort-option { font-size: 10px; }
  .mp-combo { max-width: min(340px, 66vw); }
}
@media (prefers-reduced-motion: reduce) {
  .mp-overlay, .mp-modal-frame, .mp-effort-pop, .mp-combo-chevron, .mp-effort-glider, .mp-combo { animation-duration: .01ms !important; transition-duration: .01ms !important; }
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
  zh: { title: '模型选择器（清爽无广告）', description: '替代原生模型选择器的纯净面板：单一「模型 · 档位」胶囊（左侧选模型、右侧切推理）、渠道栏、收藏与最近使用、渠道隐藏，带平滑展开/收起动效，零广告零遥测。' },
  en: { title: 'Model Picker', description: 'A clean, ad-free Spotlight model picker for DeepSeek Harness: one compact Model · Effort capsule (click left for models, right for effort), provider rail, favorites, recents and provider hiding, with smooth open and close motion.' },
}
for (const lang of ['zh', 'en']) {
  fs.writeFileSync(
    path.join(root, 'locale', `${lang}.json`),
    JSON.stringify({ meta: meta[lang] }, null, 2) + '\n',
    'utf8',
  )
}
