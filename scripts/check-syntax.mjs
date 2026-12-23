#!/usr/bin/env node
/** Check syntax of every JavaScript source, generated bundle, script and test. */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const git = spawnSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
})
let rels = []
if (git.status === 0 && typeof git.stdout === 'string') {
  rels = git.stdout.split('\0').filter(Boolean)
} else {
  const walk = dir => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', '.git', 'coverage', 'dist'].includes(ent.name) || ent.name.startsWith('.tmp')) continue
      const full = path.join(dir, ent.name)
      if (ent.isDirectory()) walk(full)
      else if (ent.isFile()) rels.push(path.relative(root, full).split(path.sep).join('/'))
    }
  }
  walk(root)
}
const files = [...new Set(rels)]
  .filter(rel => /\.(?:js|mjs|cjs)$/.test(rel))
  .filter(rel => { try { return fs.statSync(path.join(root, rel)).isFile() } catch { return false } })
  .sort()

const failures = []
for (const rel of files) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, rel)], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  })
  if (result.status !== 0) {
    const detail = (result.stderr || result.stdout || '').trim().split(/\r?\n/).slice(0, 12).join('\n')
    failures.push({ rel, detail })
  }
}
if (failures.length > 0) {
  console.error(`Syntax check FAILED (${failures.length} of ${files.length} files):`)
  for (const f of failures) console.error(`  - ${f.rel}\n${f.detail ? f.detail.replace(/^/gm, '      ') : ''}`)
  process.exit(1)
}
console.log(`Syntax check OK (${files.length} JavaScript files).`)
