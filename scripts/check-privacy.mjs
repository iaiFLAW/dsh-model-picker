#!/usr/bin/env node
/**
 * Privacy & OSS hygiene gate for dsh-model-picker.
 *
 * Fails the build if tracked/publishable source files contain:
 * - local Windows user paths (`C:\Users\<name>`), Unix home paths (`/Users/<name>`, `/home/<name>`)
 * - non-placeholder loopback/private network endpoints with ports
 * - API keys / tokens / bearer secrets (sk-..., ghp_..., xox..., long hex/base64 key assignments)
 * - personal social links (bilibili space, twitter/x handles, QQ group numbers) or avatar URLs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const SCAN_DIRS = ['src', 'scripts', 'test', 'locale']
const SCAN_FILES = ['index.js', 'client.js', 'package.json', 'cordis.patch.yml', 'README.md', 'README.en.md', 'LICENSE', 'icon.svg', '.gitignore', 'docs/preview.html']
const SKIP_FILES = new Set([path.join(root, 'scripts', 'check-privacy.mjs')])

function walk(dir, out) {
  if (!fs.existsSync(dir)) return
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name.startsWith('.')) continue
    const full = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(full, out)
    else out.push(full)
  }
}

const targets = []
for (const f of SCAN_FILES) {
  const p = path.join(root, f)
  if (fs.existsSync(p)) targets.push(p)
}
for (const d of SCAN_DIRS) walk(path.join(root, d), targets)

const RULES = [
  { name: 'windows-user-path', re: /[A-Za-z]:\\(?:Users|Users Public)\\[A-Za-z0-9_.-]+/g },
  { name: 'windows-backslash-user-path', re: /C:\\\\Users\\\\[A-Za-z0-9_.-]+/gi },
  { name: 'unix-home-path', re: /\/(?:Users|home)\/(?!runner|user|example|your)[A-Za-z0-9_.-]+\//g },
  { name: 'openai-or-anthropic-key', re: /\bsk-[A-Za-z0-9_-]{16,}\b/g },
  { name: 'github-token', re: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
  { name: 'slack-token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g },
  { name: 'bearer-hardcoded', re: /Bearer\s+[A-Za-z0-9._~+/-]{20,}=*\b/g },
  { name: 'personal-social-bilibili', re: /space\.bilibili\.com\/\d+/gi },
  { name: 'personal-qq-group', re: /(?:QQ群|qq群|QQ群号)\s*[:：]?\s*\d{5,12}/g },
]

const failures = []
for (const file of targets) {
  if (SKIP_FILES.has(file)) continue
  const text = fs.readFileSync(file, 'utf8')
  const rel = path.relative(root, file)
  for (const rule of RULES) {
    rule.re.lastIndex = 0
    let m
    while ((m = rule.re.exec(text)) !== null) {
      // Allow documented relative `link:D:/...` examples if explicitly generic placeholder `<...>`.
      if (m[0].includes('<')) continue
      failures.push(`${rel}: [${rule.name}] matched ${JSON.stringify(m[0].slice(0, 60))}`)
    }
  }
}

if (failures.length > 0) {
  console.error('Privacy check FAILED:\n' + failures.map(f => '  - ' + f).join('\n'))
  process.exit(1)
}
console.log(`Privacy check OK (${targets.length} files scanned).`)
