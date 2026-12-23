/**
 * Privacy gate regression tests.
 *
 * Sensitive-looking fixtures are assembled from fragments at runtime so this
 * tracked test file itself never contains a literal credential. Assertions on
 * scanner output are redaction-aware: failures must never echo match content.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  scanText,
  scanPngMetadata,
  scanJpegMetadata,
  formatFinding,
  runPrivacyCheck,
  defaultRoot,
} from '../scripts/check-privacy.mjs'

const scannerPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'check-privacy.mjs')

function ruleSet(text) {
  return new Set(scanText(text).map(f => f.rule))
}

test('private network addresses are detected, loopback and public/documentation IPs are allowed', () => {
  for (const ip of [
    [10, 1, 2, 3],
    [172, 16, 0, 1],
    [172, 31, 255, 254],
    [192, 168, 10, 20],
    [169, 254, 12, 34],
    [100, 64, 1, 2],
  ].map(parts => parts.join('.'))) {
    const findings = scanText(`endpoint = ${ip}`)
    assert.ok(findings.some(f => f.rule === 'private-ipv4'), `expected private-ipv4 for ${ip}`)
    assert.ok(!JSON.stringify(findings).includes(ip), 'findings must not echo the matched IP')
  }
  const linkLocalV6 = ['fe80', '1234', '5678', '', '1'].join(':')
  const uniqueLocalV6 = ['fd12', '3456', '789a', '', '1'].join(':')
  assert.ok(ruleSet(`uplink ${linkLocalV6} and mesh ${uniqueLocalV6}`).has('private-ipv6'))
  const privateHosts = [
    ['printer', 'lan'].join('.'),
    ['db', 'home', 'arpa'].join('.'),
    ['api', 'internal'].join('.'),
  ]
  assert.ok(ruleSet(`backend at ${privateHosts.join(' or ')}`).has('private-hostname'))

  // Loopback, public IPs, incomplete placeholders and semver strings are not findings.
  for (const safe of ['127.0.0.1:56079', '192.168.*', '192.168.x.x', '8.8.8.8', '1.1.1.1', '10.0.0.999', '0.3.0-rc.4', '0.3.0-rc.4.2026']) {
    assert.deepEqual(scanText(safe), [], `should allow ${safe}`)
  }
})

test('common tokens and API keys are detected without echoing matched values', () => {
  const fixtures = [
    ['openai-or-anthropic-key', ['s', 'k', '-proj-', 'aB3dE5fG7hJ9kL2mN4pQ6rS8'].join('')],
    ['github-token', ['gh', 'p_', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8'].join('')],
    ['github-token', ['github_', 'pat_', 'A1b2C3d4E5f6G7h8I9j0K1l2'].join('')],
    ['slack-token', ['xox', 'b-', '1234567890abcdef'].join('')],
    ['slack-webhook-url', ['https://hooks.slack.com/', 'services/T12345678/B12345678/abcdefghijklmnop'].join('')],
    ['discord-webhook-url', ['https://discord.com/api/', 'webhooks/123456789012345678/abcdefghijklmnopqrstuvwxyz'].join('')],
    ['google-api-key', ['AIz', 'a', '0123456789abcdef0123456789abcdef', 'abc'].join('')],
    ['aws-access-key', ['AK', 'IA', 'ABCDEFGHIJKLMNOP'].join('')],
    ['stripe-key', ['s', 'k', '_', 'live', '_', 'a1B2c3D4e5F6g7H8i9J0k1L2'].join('')],
    ['npm-token', ['np', 'm_', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8'].join('')],
    ['gitlab-token', ['gl', 'pat-', 'a1B2c3D4e5F6g7H8i9J0k1L2'].join('')],
    ['huggingface-token', ['h', 'f_', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6'].join('')],
    ['jwt-token', ['ey', 'J', 'a1B2c3D4e5', '.', 'f6G7h8I9j0', '.', 'K1L2m3N4o5P6'].join('')],
    ['private-key-block', ['-----BEGIN ', 'RSA PRIVATE KEY-----'].join('')],
    ['bearer-hardcoded', ['Bearer ', 'aB3dE5fG7hJ9kL2mN4pQ6rS8'].join('')],
    ['url-embedded-credentials', ['https://', 'user:', 'p4ssw0rd@', 'api.acme-company.com', '/v1'].join('')],
    ['secret-assignment', ['api', '_key = "', 'AbCdEf0123456789', '"'].join('')],
  ]
  for (const [rule, sample] of fixtures) {
    const findings = scanText(sample)
    assert.ok(findings.some(f => f.rule === rule), `expected ${rule}`)
    assert.equal(JSON.stringify(findings).includes(sample), false, 'findings must never echo matched value')
  }
})

test('personal social links and contact handles are detected while public project links are allowed', () => {
  const socials = [
    ['personal-social-bilibili', ['https://space.bilibili.com/', '123456789'].join('')],
    ['personal-social-weibo', ['https://weibo.com/', 'u/1234567890'].join('')],
    ['personal-social-twitter-x', ['https://x.com/', 'demo_creator'].join('')],
    ['personal-social-twitter-x', ['https://twitter.com/', 'demo_creator'].join('')],
    ['personal-social-tiktok-douyin', ['https://www.tiktok.com/', '@demo_creator'].join('')],
    ['personal-social-tiktok-douyin', ['https://www.douyin.com/', 'user/1234567890'].join('')],
    ['personal-social-instagram', ['https://instagram.com/', 'demo_creator'].join('')],
    ['personal-social-telegram', ['https://t.me/', 'demo_channel'].join('')],
    ['personal-social-reddit', ['https://reddit.com/', 'user/demo_user'].join('')],
    ['personal-social-zhihu', ['https://zhihu.com/', 'people/demo_user'].join('')],
    ['personal-social-juejin', ['https://juejin.cn/', 'user/1234567890'].join('')],
    ['personal-social-linkedin', ['https://linkedin.com/', 'in/demo-user'].join('')],
    ['personal-email', ['alice.doe', '@', 'acme-company.com'].join('')],
    ['personal-qq-group', ['QQ群：', '123456789'].join('')],
    ['personal-wechat-id', ['微信号：', 'demo_wechat_1'].join('')],
  ]
  for (const [rule, sample] of socials) {
    const findings = scanText(sample)
    assert.ok(findings.some(f => f.rule === rule), `expected ${rule}`)
    assert.equal(JSON.stringify(findings).includes(sample), false, 'findings must never echo matched value')
  }

  for (const safe of [
    'https://github.com/deepseek-ai/deepseek-harness',
    'https://github.com/iaiFLAW/dsh-model-picker',
    'https://raw.githubusercontent.com/iaiFLAW/dsh-model-picker/v0.1.1/docs/screenshots/app-light-overview.png',
    'https://www.w3.org/2000/svg',
    'contact: you@example.com or <your-email@example.org>',
    'api_key = "<placeholder>"',
    'token: "your-token-placeholder"',
    'C:\\Users\\<name>\\project',
    '/Users/<name>/project',
    '/home/runner/work/project',
    'owner: visitor@users.noreply.github.com',
    'plugin_manager action=install_bundle target=@iaiflaw/dsh-model-picker@0.1.2',
  ]) {
    assert.deepEqual(scanText(safe), [], `should allow ${safe}`)
  }
})

test('PNG metadata chunks are rejected without exposing payload; clean release screenshots pass', () => {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const chunk = (type, data) => {
    const len = Buffer.alloc(4)
    len.writeUInt32BE(data.length, 0)
    return Buffer.concat([len, Buffer.from(type, 'ascii'), data, Buffer.alloc(4)])
  }
  const textPayload = Buffer.from(['Auth', 'or', '\0', 'Alice Example'].join(''))
  const png = Buffer.concat([sig, chunk('IHDR', Buffer.alloc(13)), chunk('tEXt', textPayload), chunk('IEND', Buffer.alloc(0))])
  const findings = scanPngMetadata(png)
  assert.equal(findings.length, 1)
  assert.equal(findings[0].rule, 'png-metadata-chunk')
  assert.equal(findings[0].detail, 'tEXt')
  assert.equal(findings[0].length, textPayload.length)
  assert.equal(JSON.stringify(findings).includes('Alice'), false, 'metadata payload must never be echoed')

  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0xff, 0xd9])
  const jfind = scanJpegMetadata(jpeg)
  assert.equal(jfind.length, 1)
  assert.equal(jfind[0].rule, 'jpeg-metadata-block')

  for (const file of fs.readdirSync(path.join(defaultRoot, 'docs', 'screenshots'))) {
    if (!file.endsWith('.png')) continue
    const buffer = fs.readFileSync(path.join(defaultRoot, 'docs', 'screenshots', file))
    assert.deepEqual(scanPngMetadata(buffer), [], `${file} must not contain metadata chunks`)
  }
})

test('formatFinding and CLI failure output are redacted (no raw secret, path line, or payload)', () => {
  const secret = ['gh', 'p_', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8'].join('')
  const privateIp = ['10', '20', '30', '40'].join('.')
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-model-picker-privacy-'))
  try {
    fs.writeFileSync(path.join(tempRoot, 'README.md'), `GITHUB_TOKEN=${secret}\nendpoint http://${privateIp}:8080/status\n`, 'utf8')
    const result = runPrivacyCheck({ root: tempRoot, history: false })
    assert.ok(result.findings.length >= 2)
    for (const finding of result.findings) {
      const line = formatFinding(finding)
      assert.equal(line.includes(secret), false)
      assert.equal(line.includes(privateIp), false)
      assert.equal(line.includes('A1b2C3d4E5f6'), false, 'even a token prefix must not be printed')
    }
    const rendered = result.findings.map(formatFinding).join('\n')
    assert.match(rendered, /github-token/)
    assert.match(rendered, /private-ipv4/)

    const cli = spawnSync(process.execPath, [scannerPath, `--root=${tempRoot}`, '--no-history'], { encoding: 'utf8' })
    assert.notEqual(cli.status, 0)
    const output = `${cli.stdout}\n${cli.stderr}`
    assert.match(output, /Privacy check FAILED/)
    assert.match(output, /redacted finding/)
    assert.equal(output.includes(secret), false)
    assert.equal(output.includes(privateIp), false)
    assert.equal(output.includes('A1b2C3d4E5f6'), false)
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
})

test('repository working tree, screenshots, and full Git history pass the privacy gate', () => {
  const result = runPrivacyCheck({ root: defaultRoot, history: true })
  assert.deepEqual(result.findings.map(formatFinding), [])
  assert.ok(result.summary.textFiles >= 20)
  assert.ok(result.summary.screenshots >= 12)
  if (fs.existsSync(path.join(defaultRoot, '.git'))) {
    assert.match(result.summary.history, /^full \(/)
  }
})

test('full Git history scan catches secrets removed from HEAD and keeps output redacted', t => {
  if (spawnSync('git', ['--version'], { encoding: 'utf8' }).status !== 0) {
    t.skip('git executable is unavailable')
    return
  }
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-model-picker-history-'))
  const git = args => spawnSync('git', ['-C', tempRoot, ...args], {
    encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' },
  })
  const secret = ['gh', 'p_', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8'].join('')
  try {
    assert.equal(git(['init', '-q']).status, 0)
    git(['config', 'user.name', 'Fixture'])
    git(['config', 'user.email', 'fixture@users.noreply.github.com'])
    fs.writeFileSync(path.join(tempRoot, 'notes.txt'), `removed later ${secret}\n`, 'utf8')
    assert.equal(git(['add', 'notes.txt']).status, 0)
    assert.equal(git(['commit', '-q', '-m', 'add fixture']).status, 0)
    fs.rmSync(path.join(tempRoot, 'notes.txt'))
    fs.writeFileSync(path.join(tempRoot, 'clean.txt'), 'nothing sensitive here\n', 'utf8')
    assert.equal(git(['add', '-A']).status, 0)
    assert.equal(git(['commit', '-q', '-m', 'remove fixture']).status, 0)

    const result = runPrivacyCheck({ root: tempRoot, history: true })
    assert.match(result.summary.history, /^full \(/)
    const rendered = result.findings.map(formatFinding).join('\n')
    assert.match(rendered, /history blob .*notes\.txt.*\[github-token\]/)
    assert.equal(rendered.includes(secret), false)
    assert.equal(rendered.includes('A1b2C3d4E5f6'), false)
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
})
