#!/usr/bin/env node
/**
 * Privacy & OSS hygiene gate for dsh-model-picker.
 *
 * Coverage:
 *  - every Git-tracked/non-ignored text file in the working tree (source, tests,
 *    locale metadata, README/CHANGELOG/docs, prototype, preview page, CI config)
 *  - Git history: all reachable blobs and commit/tag messages (full clone required)
 *  - metadata chunks in tracked PNG screenshots (tEXt/zTXt/iTXt/eXIf/tIME etc.)
 *
 * Detection includes local home paths, private network addresses, common
 * token/API-key formats, hardcoded credential assignments, personal social links
 * and contact details.
 *
 * SECURITY: findings never echo matched content, line excerpts, raw git stderr
 * or metadata payloads. Output contains only rule names, locations and lengths.
 * Exit code 1 on any finding, missing full history, or scan error.
 */
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const ALLOWED_UNIX_USERS = new Set(['runner', 'user', 'users', 'example', 'your', 'username', 'shared'])
const ALLOWED_WIN_USERS = new Set(['public', 'default', 'defaultuser'])

function placeholderLike(value) {
  return /^(?:<|\$\{|\{\{|your[_-]?|example[_-]?|placeholder|changeme|dummy|fake|test[_-]?|xxx|redacted|undefined|null|none\b)/i.test(value)
}

function isPlaceholderEmail(address) {
  const at = address.indexOf('@')
  if (at < 0) return true
  const domain = address.slice(at + 1).toLowerCase()
  if (['example.com', 'example.org', 'example.net', 'example.invalid', 'localhost', 'users.noreply.github.com', 'noreply.github.com'].includes(domain)) return true
  return domain.endsWith('.example') || domain.endsWith('.test') || domain.endsWith('.invalid')
}

const RULES = [
  {
    name: 'windows-user-path',
    re: /[A-Za-z]:[\\/]{1,2}(?:Users|Documents and Settings)[\\/]{1,2}([A-Za-z0-9_][A-Za-z0-9_.-]*)/gi,
    allow: m => ALLOWED_WIN_USERS.has(m[1].toLowerCase()),
  },
  {
    name: 'unix-home-path',
    re: /(?<![A-Za-z0-9_.-])\/(?:Users|home)\/([A-Za-z0-9_][A-Za-z0-9_.-]*)\//g,
    allow: m => ALLOWED_UNIX_USERS.has(m[1].toLowerCase()),
  },
  { name: 'private-key-block', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/g },
  { name: 'openai-or-anthropic-key', re: /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{16,}\b/g },
  { name: 'github-token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/g },
  { name: 'slack-token', re: /\bxox[a-z]-[A-Za-z0-9-]{10,}\b/g },
  { name: 'slack-webhook-url', re: /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]{20,}/g },
  { name: 'discord-webhook-url', re: /https:\/\/(?:discord|discordapp)\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]+/gi },
  { name: 'google-api-key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { name: 'google-oauth-token', re: /\bya29\.[0-9A-Za-z_-]{20,}\b/g },
  { name: 'aws-access-key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { name: 'stripe-key', re: /\b(?:sk|rk|pk)_(?:live|test)_[0-9A-Za-z]{20,}\b/g },
  { name: 'npm-token', re: /\bnpm_[A-Za-z0-9]{30,}\b/g },
  { name: 'gitlab-token', re: /\bglpat-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'huggingface-token', re: /\bhf_[A-Za-z0-9]{20,}\b/g },
  { name: 'jwt-token', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  { name: 'bearer-hardcoded', re: /\bBearer\s+[A-Za-z0-9._~+/-]{20,}=*\b/gi },
  {
    name: 'url-embedded-credentials',
    re: /https?:\/\/[^\s"'@/:]+:[^\s"'@/]+@[^\s"'`<>]+/gi,
  },
  {
    name: 'secret-assignment',
    re: /\b(?:api[_-]?key|apikey|secret(?:[_-]?key)?|client[_-]?secret|access[_-]?token|refresh[_-]?token|auth[_-]?token|bearer[_-]?token|password|passwd|pwd|token)\b\s*[:=]\s*(["'`])([A-Za-z0-9_./+=-]{16,})\1/gi,
    allow: m => placeholderLike(m[2]),
  },
  { name: 'private-ipv6', re: /(?<![0-9a-f:])(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):[0-9a-f]{0,4}:[0-9a-f:]{0,32}(?![0-9a-f:])/gi },
  { name: 'private-hostname', re: /\b(?:[a-z0-9-]+\.)+(?:local|internal|lan|corp|home\.arpa)\b/gi },
  { name: 'personal-social-bilibili', re: /space\.bilibili\.com\/\d+/gi },
  { name: 'personal-social-weibo', re: /(?:weibo\.com|weibo\.cn)\/(?:u\/|profile\/)?[A-Za-z0-9_]+/gi },
  { name: 'personal-social-twitter-x', re: /(?<![A-Za-z0-9.-])(?:www\.)?(?:twitter|x)\.com\/[A-Za-z0-9_]{2,30}(?!\.[A-Za-z])/gi },
  { name: 'personal-social-tiktok-douyin', re: /(?:tiktok\.com\/@|douyin\.com\/user\/)[A-Za-z0-9_.-]+/gi },
  { name: 'personal-social-instagram', re: /instagram\.com\/(?!p\/|reel\/|explore\/|accounts\/)[A-Za-z0-9_.]{2,}/gi },
  { name: 'personal-social-telegram', re: /(?:t\.me|telegram\.me)\/(?:joinchat\/)?[A-Za-z0-9_+-]{4,}/gi },
  { name: 'personal-social-reddit', re: /reddit\.com\/(?:user|u)\/[A-Za-z0-9_-]+/gi },
  { name: 'personal-social-zhihu', re: /zhihu\.com\/people\/[A-Za-z0-9_-]+/gi },
  { name: 'personal-social-juejin', re: /juejin\.cn\/user\/\d+/gi },
  { name: 'personal-social-linkedin', re: /linkedin\.com\/in\/[A-Za-z0-9_-]+/gi },
  {
    name: 'personal-email',
    re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g,
    allow: m => isPlaceholderEmail(m[0]),
  },
  { name: 'personal-qq-group', re: /(?:QQ群号?|QQ群|QQ号|qq群号?|qq号)\s*[:：]?\s*\d{5,12}/g },
  { name: 'personal-wechat-id', re: /(?:微信号?|微信号?|wechat\s*id|wxid_)\s*[:：=]\s*[A-Za-z0-9_-]{4,30}/gi },
]

const IPV4_CANDIDATE = /(?<![\d.])(\d{1,3}(?:\.\d{1,3}){3})(?![\d.])/g

function lineAt(text, index) {
  let line = 1
  for (let i = 0; i < index && i < text.length; i++) if (text.charCodeAt(i) === 10) line++
  return line
}

/** True for RFC1918 private, link-local, CGNAT, 0/8 and multicast/reserved ranges. */
function isSensitiveIPv4(ip) {
  const parts = ip.split('.').map(Number)
  if (parts.length !== 4 || parts.some(n => !Number.isInteger(n) || n < 0 || n > 255)) return false
  const [a, b] = parts
  if (a === 10) return true
  if (a === 172 && b >= 16 && b <= 31) return true
  if (a === 192 && b === 168) return true
  if (a === 169 && b === 254) return true
  if (a === 100 && b >= 64 && b <= 127) return true
  if (a === 0 || a >= 224) return true
  return false
}

/**
 * Scan text and return ONLY redacted findings ({ rule, line, length }).
 * Matched content is deliberately never included in the result.
 */
export function scanText(text) {
  if (typeof text !== 'string' || text.length === 0) return []
  const findings = []
  for (const rule of RULES) {
    rule.re.lastIndex = 0
    let match
    while ((match = rule.re.exec(text)) !== null) {
      if (match[0].length === 0) {
        rule.re.lastIndex += 1
        continue
      }
      if (rule.allow && rule.allow(match)) continue
      findings.push({ rule: rule.name, line: lineAt(text, match.index), length: match[0].length })
    }
  }
  IPV4_CANDIDATE.lastIndex = 0
  let ipMatch
  while ((ipMatch = IPV4_CANDIDATE.exec(text)) !== null) {
    if (isSensitiveIPv4(ipMatch[1])) {
      findings.push({ rule: 'private-ipv4', line: lineAt(text, ipMatch.index), length: ipMatch[0].length })
    }
  }
  findings.sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule))
  return findings
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const PNG_METADATA_CHUNKS = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'])
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff])

/** Detect textual/EXIF/timestamp metadata chunks in PNG buffers. Never returns payload text. */
export function scanPngMetadata(buffer) {
  const findings = []
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) return findings
  let offset = 8
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset)
    const type = buffer.toString('ascii', offset + 4, offset + 8)
    if (!/^[A-Za-z]{4}$/.test(type)) break
    if (PNG_METADATA_CHUNKS.has(type)) {
      findings.push({ rule: 'png-metadata-chunk', length, detail: type })
    }
    // zTXt/iTXt may compress text; the presence of any textual metadata chunk is already a failure.
    if (type === 'IEND') break
    const next = offset + 12 + length
    if (next <= offset || next > buffer.length) break
    offset = next
  }
  return findings
}

/**
 * Detect EXIF/XMP/IPTC/comment metadata blocks in JPEG files (APP1/APP2/APP13/COM).
 * Returns only marker names and block sizes, never payload bytes.
 */
export function scanJpegMetadata(buffer) {
  const findings = []
  if (!Buffer.isBuffer(buffer) || buffer.length < 4 || !buffer.subarray(0, 3).equals(JPEG_SIGNATURE)) return findings
  let offset = 2
  while (offset + 4 <= buffer.length) {
    if (buffer[offset] !== 0xff) break
    let marker = buffer[offset + 1]
    if (marker === 0xff) { offset++; continue }
    if (marker === 0xd9 || marker === 0xda) break // EOI / start of scan; image data is not metadata
    if (marker >= 0xd0 && marker <= 0xd7) { offset += 2; continue } // RST markers have no length
    const length = buffer.readUInt16BE(offset + 2)
    if (length < 2) break
    if (marker === 0xe1 || marker === 0xe2 || marker === 0xed || marker === 0xfe) {
      findings.push({ rule: 'jpeg-metadata-block', length, detail: `0xFF${marker.toString(16).toUpperCase().padStart(2, '0')}` })
    }
    offset += 2 + length
  }
  return findings
}

function isPng(buffer) { return buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE) }
function isJpeg(buffer) { return buffer.length >= 3 && buffer.subarray(0, 3).equals(JPEG_SIGNATURE) }
function looksBinary(buffer) {
  const n = Math.min(buffer.length, 8192)
  for (let i = 0; i < n; i++) if (buffer[i] === 0) return true
  return false
}

/** Render one finding without ever including matched content or metadata payloads. */
export function formatFinding(f) {
  if (f.rule === 'history-incomplete' || f.rule === 'history-scan-error') {
    return `${f.scope || 'history'}: [${f.rule}] ${f.message || 'history could not be scanned completely'}`
  }
  if (f.scope === 'history') {
    const where = f.path ? ` ${f.path}` : ''
    const line = f.line ? `:${f.line}` : ''
    const detail = f.detail ? ` chunk=${f.detail}` : ''
    return `history ${f.kind || 'blob'} ${(f.sha || '').slice(0, 12)}${where}${line}: [${f.rule}] redacted finding${detail} (length ${f.length ?? 0})`
  }
  const detail = f.detail ? ` chunk=${f.detail}` : ''
  const line = f.line ? `:${f.line}` : ''
  return `${f.path || '<stdin>'}${line}: [${f.rule}] redacted finding${detail} (length ${f.length ?? 0})`
}

function runGit(root, args, opts = {}) {
  return spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...opts })
}

function listWorkingTreeFiles(root) {
  const gitFiles = runGit(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])
  let rels = []
  if (gitFiles.status === 0 && typeof gitFiles.stdout === 'string') {
    rels = gitFiles.stdout.split('\0').filter(Boolean)
  } else {
    const walk = (dir) => {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        if (['node_modules', '.git', 'coverage', 'dist'].includes(ent.name) || ent.name.startsWith('.tmp')) continue
        const full = path.join(dir, ent.name)
        if (ent.isDirectory()) walk(full)
        else if (ent.isFile()) rels.push(path.relative(root, full).split(path.sep).join('/'))
      }
    }
    walk(root)
  }
  return rels.filter(rel => {
    const full = path.join(root, rel)
    try { return fs.statSync(full).isFile() } catch { return false }
  }).sort()
}

function scanBlob(buffer, rel, scope) {
  const findings = []
  if (isPng(buffer)) {
    for (const f of scanPngMetadata(buffer)) findings.push({ ...f, path: rel, scope })
  } else if (isJpeg(buffer)) {
    for (const f of scanJpegMetadata(buffer)) findings.push({ ...f, path: rel, scope })
  } else if (!looksBinary(buffer)) {
    const text = buffer.toString('utf8')
    for (const f of scanText(text)) findings.push({ ...f, path: rel, scope })
  }
  return findings
}

function scanGitHistory(root) {
  const result = { available: false, complete: false, reason: 'no-git-worktree', objects: 0, blobs: 0, screenshots: 0, commits: 0, findings: [] }
  const inside = runGit(root, ['rev-parse', '--is-inside-work-tree'])
  if (inside.status !== 0 || inside.stdout.trim() !== 'true') return result
  result.available = true
  result.reason = ''
  const shallow = runGit(root, ['rev-parse', '--is-shallow-repository'])
  if (shallow.status === 0 && shallow.stdout.trim() === 'true') {
    result.reason = 'shallow-clone'
    result.findings.push({ scope: 'history', rule: 'history-incomplete', message: 'shallow clone — fetch full history (e.g. fetch-depth: 0) before running the privacy gate' })
    return result
  }
  const listed = runGit(root, ['rev-list', '--objects', '--all'])
  if (listed.status !== 0) {
    result.reason = 'rev-list-failed'
    result.findings.push({ scope: 'history', rule: 'history-scan-error', message: `git rev-list failed with status ${listed.status}; raw stderr suppressed` })
    return result
  }
  const pathBySha = new Map()
  for (const line of listed.stdout.split(/\r?\n/)) {
    const m = /^([0-9a-f]{40,64})(?:\s+(.*))?$/.exec(line.trim())
    if (!m) continue
    if (!pathBySha.has(m[1])) pathBySha.set(m[1], m[2] || '')
  }
  const shas = [...pathBySha.keys()].sort()
  result.objects = shas.length
  result.complete = true
  if (shas.length === 0) return result
  const batch = spawnSync('git', ['-C', root, 'cat-file', '--batch'], {
    input: shas.join('\n') + '\n',
    maxBuffer: 512 * 1024 * 1024,
  })
  if (batch.status !== 0 || !Buffer.isBuffer(batch.stdout)) {
    result.reason = 'cat-file-failed'
    result.findings.push({ scope: 'history', rule: 'history-scan-error', message: `git cat-file failed with status ${batch.status}; raw stderr suppressed` })
    return result
  }
  const data = batch.stdout
  let offset = 0
  while (offset < data.length) {
    const newline = data.indexOf(0x0a, offset)
    if (newline < 0) break
    const header = data.toString('ascii', offset, newline).trim()
    offset = newline + 1
    const parts = header.split(' ')
    if (parts.length < 3) break
    const sha = parts[0]
    const type = parts[1]
    const size = Number(parts[2])
    if (!Number.isFinite(size) || size < 0 || offset + size > data.length) break
    const content = data.subarray(offset, offset + size)
    offset += size + 1 // cat-file separates objects with one LF

    if (type === 'blob') {
      result.blobs++
      const rel = pathBySha.get(sha) || '<unknown>'
      if (isPng(content) || isJpeg(content)) result.screenshots++
      for (const f of scanBlob(content, rel, 'history')) {
        result.findings.push({ ...f, scope: 'history', kind: 'blob', sha, path: rel })
      }
    } else if (type === 'commit' || type === 'tag') {
      result.commits++
      const text = content.toString('utf8')
      // Scan the complete object: message body, author/committer/tagger headers
      // and signatures. GitHub noreply / placeholder addresses are allowlisted by
      // the email rule, while a real personal address in history is flagged.
      for (const f of scanText(text)) {
        result.findings.push({ ...f, scope: 'history', kind: type, sha, path: '', detail: '' })
      }
    }
  }
  return result
}

/**
 * Run the full privacy gate. Returns structured findings only; safe to render
 * with formatFinding (never includes raw secrets).
 */
export function runPrivacyCheck({ root = defaultRoot, history = true } = {}) {
  const findings = []
  let textFiles = 0
  let screenshots = 0
  let binarySkipped = 0
  const files = listWorkingTreeFiles(root)
  for (const rel of files) {
    const full = path.join(root, rel)
    let buffer
    try { buffer = fs.readFileSync(full) } catch { continue }
    if (isPng(buffer) || isJpeg(buffer)) {
      screenshots++
      for (const f of scanBlob(buffer, rel, 'worktree')) findings.push(f)
      continue
    }
    if (looksBinary(buffer)) {
      binarySkipped++
      continue
    }
    textFiles++
    for (const f of scanText(buffer.toString('utf8'))) findings.push({ ...f, path: rel, scope: 'worktree' })
  }
  const historyResult = history
    ? scanGitHistory(root)
    : { available: false, complete: false, reason: 'disabled', objects: 0, blobs: 0, screenshots: 0, commits: 0, findings: [] }
  findings.push(...historyResult.findings)
  return {
    root,
    findings,
    summary: {
      textFiles,
      screenshots,
      binarySkipped,
      history: historyResult.reason === 'no-git-worktree' ? 'skipped (no git worktree)'
        : historyResult.reason === 'disabled' ? 'disabled'
          : historyResult.complete ? `full (${historyResult.objects} objects, ${historyResult.blobs} blobs, ${historyResult.commits} commits/tags, ${historyResult.screenshots} image blobs)`
            : `incomplete (${historyResult.reason || 'error'})`,
    },
  }
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isCli) {
  const args = process.argv.slice(2)
  let root = defaultRoot
  let history = true
  const rootArg = args.find(a => a.startsWith('--root='))
  if (rootArg) root = path.resolve(rootArg.slice('--root='.length))
  if (args.includes('--no-history')) history = false
  const result = runPrivacyCheck({ root, history })
  if (result.findings.length > 0) {
    console.error('Privacy check FAILED (matched content is redacted):')
    for (const f of result.findings) console.error('  - ' + formatFinding(f))
    process.exit(1)
  }
  const s = result.summary
  console.log(`Privacy check OK (${s.textFiles} working-tree text files, ${s.screenshots} screenshot(s), ${s.binarySkipped} other binary file(s) skipped; history: ${s.history}).`)
}
