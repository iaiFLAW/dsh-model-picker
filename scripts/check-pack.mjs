#!/usr/bin/env node
/**
 * Package preflight: inspect `npm pack --dry-run --json`, verify the complete
 * source/docs/tests file list, DSH/package metadata and MIT license integrity.
 * Never publishes or writes a tarball.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8')
const pkg = JSON.parse(read('package.json'))
const errors = []
const fail = message => errors.push(message)

const npmCli = process.env.npm_execpath
let command = npmCli && npmCli.endsWith('.js') ? process.execPath : npmCli && fs.existsSync(npmCli) ? npmCli : (process.platform === 'win32' ? 'npm.cmd' : 'npm')
let args = ['pack', '--dry-run', '--json', '--ignore-scripts']
if (command === process.execPath) args = [npmCli, ...args]
const result = spawnSync(command, args, {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 128 * 1024 * 1024,
  env: { ...process.env, npm_config_loglevel: 'silent' },
  shell: process.platform === 'win32' && command === 'npm.cmd',
})
if (result.status !== 0) {
  console.error(`npm pack --dry-run failed (status ${result.status}).`)
  process.exit(1)
}
let parsed
try {
  parsed = JSON.parse(result.stdout.trim())
} catch {
  console.error('npm pack --dry-run returned unexpected non-JSON output.')
  process.exit(1)
}
const packed = Array.isArray(parsed) ? parsed[0] : Object.values(parsed)[0]
if (!packed || !Array.isArray(packed.files)) {
  console.error('npm pack --dry-run returned no file inventory.')
  process.exit(1)
}
const packedPaths = new Set(packed.files.map(file => file.path.split(path.sep).join('/')))

// Required top-level deliverables, metadata and release docs.
const required = [
  'package.json', 'index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'LICENSE',
  'README.md', 'README.en.md', 'CHANGELOG.md', 'locale/zh.json', 'locale/en.json',
  'docs/01-requirements.md', 'docs/prototype.html', 'docs/preview.html',
  'scripts/build-client.mjs', 'scripts/check-build.mjs', 'scripts/check-syntax.mjs',
  'scripts/check-privacy.mjs', 'scripts/check-pack.mjs',
  'src/logic.mjs', 'src/locales.mjs', 'src/runtime.js',
  'test/client-bundle.test.mjs', 'test/logic.test.mjs', 'test/privacy-scanner.test.mjs',
]
const walkFiles = (dir, out = []) => {
  for (const ent of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (ent.name.startsWith('.tmp')) continue
    const rel = `${dir}/${ent.name}`
    if (ent.isDirectory()) walkFiles(rel, out)
    else if (ent.isFile()) out.push(rel)
  }
  return out
}
for (const dir of ['docs/screenshots', 'src', 'scripts', 'test']) {
  for (const rel of walkFiles(dir)) required.push(rel)
}
for (const rel of [...new Set(required)]) {
  if (!packedPaths.has(rel)) fail(`required file missing from npm pack: ${rel}`)
}
// Allow only declared deliverables; hidden/CI/local artifacts must never leak into the package.
const allowedTop = new Set(['package.json', 'index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'LICENSE', 'README.md', 'README.en.md', 'CHANGELOG.md'])
const allowedDirs = ['locale/', 'docs/', 'src/', 'scripts/', 'test/']
for (const rel of packedPaths) {
  if (allowedTop.has(rel)) continue
  if (allowedDirs.some(prefix => rel.startsWith(prefix))) continue
  fail(`unexpected file in npm pack: ${rel}`)
}

if (packed.id !== `${pkg.name}@${pkg.version}` || packed.version !== pkg.version) fail('packed name/version does not match package.json')
if (pkg.license !== 'MIT') fail('package.json license must be MIT')
if (pkg.dsh?.bundle?.patch !== './cordis.patch.yml') fail('package.json dsh.bundle.patch is missing or wrong')
if (pkg.dsh?.client?.platform !== 'web') fail('package.json dsh.client.platform must be web')
if (!Array.isArray(pkg.dsh?.client?.inject) || !pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-model-selection')) fail('official model-selection client dependency missing from dsh.client.inject')
if (!pkg.engines?.node || !pkg.engines?.dsh) fail('package.json engines.node and engines.dsh are required')
if (pkg.private === true) fail('package.json must not be private')
if (pkg.name !== '@iaiflaw/dsh-model-picker') fail('package.json name must stay @iaiflaw/dsh-model-picker (the unscoped npm name is owned by another project)')
if (pkg.publishConfig?.access !== 'public') fail('package.json publishConfig.access must be public for scoped publishing')
const patchText = read('cordis.patch.yml')
const patchName = /^\s*name:\s*['"]?([^\s'"]+)['"]?\s*$/m.exec(patchText)?.[1]
if (patchName !== pkg.name) fail(`cordis.patch.yml bundle row name (${patchName || 'missing'}) must match package.json name (${pkg.name})`)
const clientText = read('client.js')
const loaderIds = [...clientText.matchAll(/window\.__ModuleLoader__\.load\(\{\s*id:\s*(['"])(.*?)\1/g)].map(match => match[2])
if (loaderIds.length !== 1) fail(`client.js must contain exactly one __ModuleLoader__.load call (found ${loaderIds.length})`)
else if (loaderIds[0] !== pkg.name) fail(`client.js __ModuleLoader__.load id (${loaderIds[0]}) must match package.json name (${pkg.name})`)

const license = read('LICENSE')
for (const fragment of [
  'MIT License',
  'Copyright (c) 2026 dsh-model-picker contributors',
  'Permission is hereby granted, free of charge, to any person obtaining a copy',
  'The above copyright notice and this permission notice shall be included in all',
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND',
]) {
  if (!license.includes(fragment)) fail(`LICENSE is missing MIT fragment: ${fragment}`)
}
if (!packedPaths.has('LICENSE')) fail('LICENSE is not included in npm pack')
if (!packedPaths.has('README.md') || !packedPaths.has('README.en.md')) fail('README.md and README.en.md must be included')

if (errors.length > 0) {
  console.error(`Package check FAILED (${errors.length}):`)
  for (const error of errors) console.error('  - ' + error)
  process.exit(1)
}
console.log(`Package check OK (${packed.entryCount} files, ${packed.unpackedSize} bytes unpacked, license MIT complete).`)
