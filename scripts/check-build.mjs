#!/usr/bin/env node
/**
 * Verify that committed generated artifacts (client.js + locale metadata)
 * match what scripts/build-client.mjs produces from the current sources.
 *
 * Writes nothing: safe for CI before `npm test` and for release verification.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildArtifacts } from './build-client.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const expected = buildArtifacts({ write: false })
const stale = []
for (const [rel, content] of Object.entries(expected)) {
  const target = path.join(root, rel)
  if (!fs.existsSync(target)) {
    stale.push(rel)
    continue
  }
  if (fs.readFileSync(target, 'utf8') !== content) stale.push(rel)
}

if (stale.length > 0) {
  console.error(`Generated artifacts are out of date: ${stale.join(', ')}`)
  console.error('Run `npm run build` and commit the regenerated file(s).')
  process.exit(1)
}
console.log(`Generated artifacts are up to date (${Object.keys(expected).length} files).`)
