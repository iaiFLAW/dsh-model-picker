import test from 'node:test'
import assert from 'node:assert/strict'

import {
  STORAGE_KEY,
  MAX_RECENTS,
  defaultPrefs,
  modelKey,
  parseModelKey,
  sanitizePrefs,
  loadPrefs,
  savePrefs,
  toggleFavorite,
  hideProvider,
  restoreProvider,
  recordRecent,
  effortShortLabel,
  offeredEfforts,
  defaultEffortFor,
  buildIndex,
  computeVisible,
  railCounts,
} from '../src/logic.mjs'

const GROUPS = [
  {
    id: 'deepseek-official',
    name: 'DeepSeek',
    models: [
      { id: 'deepseek-chat', name: 'DeepSeek V3.2', reasoning: { defaultEffort: 'high', efforts: [{ id: 'off' }, { id: 'high' }, { id: 'max' }] } },
      { id: 'deepseek-reasoner', name: 'DeepSeek Reasoner', reasoning: { defaultEffort: 'high', efforts: [{ id: 'high' }] } },
    ],
  },
  {
    id: 'kimi',
    name: 'Kimi (Moonshot)',
    models: [
      { id: 'kimi-k3', name: 'Kimi K3', reasoning: { defaultEffort: 'high', efforts: [{ id: 'low' }, { id: 'high' }] } },
      { id: 'kimi-thinking', name: 'Kimi Thinking', reasoning: { defaultEffort: 'medium', efforts: [{ id: 'off' }, { id: 'medium' }, { id: 'high' }] } },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI',
    models: [
      { id: 'gpt-5.4', name: 'GPT-5.4' },
    ],
  },
]

function fakeStorage(initial) {
  const map = new Map(Object.entries(initial || {}))
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    _map: map,
  }
}

test('modelKey / parseModelKey roundtrip', () => {
  const k = modelKey('kimi', 'kimi-k3')
  assert.equal(k, 'kimi::kimi-k3')
  assert.deepEqual(parseModelKey(k), { provider: 'kimi', model: 'kimi-k3' })
  assert.equal(parseModelKey('badkey'), null)
})

test('sanitizePrefs rejects garbage and enforces types', () => {
  assert.deepEqual(sanitizePrefs(null), defaultPrefs())
  assert.deepEqual(sanitizePrefs('nope'), defaultPrefs())
  const s = sanitizePrefs({
    favorites: ['a::b', 'a::b', '', 42, 'c::d'],
    recents: [{ key: 'a::b', effort: 'high' }, { key: 'bad' }, { key: 'a::b' }, null],
    hiddenProviders: ['x', 'x'],
    lastEffortByModel: { 'a::b': 'max', bad: 123 },
  })
  assert.deepEqual(s.favorites, ['a::b', 'c::d'])
  assert.deepEqual(s.recents, [{ key: 'a::b', effort: 'high' }])
  assert.deepEqual(s.hiddenProviders, ['x'])
  assert.deepEqual(s.lastEffortByModel, { 'a::b': 'max' })
})

test('loadPrefs/savePrefs roundtrip and corrupted JSON fallback', () => {
  const st = fakeStorage()
  const p = recordRecent(toggleFavorite(defaultPrefs(), 'kimi::kimi-k3'), 'kimi::kimi-k3', 'high')
  savePrefs(st, p)
  assert.deepEqual(loadPrefs(st), p)
  st.setItem(STORAGE_KEY, '{not valid json')
  assert.deepEqual(loadPrefs(st), defaultPrefs())
  st.setItem = () => { throw new Error('quota exceeded') }
  savePrefs(st, p) // must not throw
})

test('toggleFavorite dedupes and unstars', () => {
  let p = defaultPrefs()
  p = toggleFavorite(p, 'kimi::kimi-k3')
  p = toggleFavorite(p, 'openai::gpt-5.4')
  assert.deepEqual(p.favorites, ['openai::gpt-5.4', 'kimi::kimi-k3'])
  p = toggleFavorite(p, 'kimi::kimi-k3')
  assert.deepEqual(p.favorites, ['openai::gpt-5.4'])
})

test('recordRecent dedupes, caps at MAX_RECENTS, remembers effort per model', () => {
  let p = defaultPrefs()
  for (let i = 0; i < 15; i++) p = recordRecent(p, `prov::m${i}`, i % 2 ? 'high' : 'low')
  assert.equal(p.recents.length, MAX_RECENTS)
  assert.equal(p.recents[0].key, 'prov::m14')
  p = recordRecent(p, 'prov::m10', 'max')
  assert.equal(p.recents.length, MAX_RECENTS)
  assert.equal(p.recents[0].key, 'prov::m10')
  assert.equal(p.recents.filter(r => r.key === 'prov::m10').length, 1)
  assert.equal(p.lastEffortByModel['prov::m10'], 'max')
})

test('offeredEfforts hides off on DeepSeek official unless default', () => {
  const offGroup = GROUPS[0]
  assert.deepEqual(offeredEfforts(offGroup.models[0], 'deepseek-official').map(e => e.id), ['high', 'max'])
  assert.deepEqual(offeredEfforts(GROUPS[1].models[1], 'kimi').map(e => e.id), ['off', 'medium', 'high'])
  assert.deepEqual(offeredEfforts({ id: 'plain' }, 'openai'), [])
})

test('defaultEffortFor prefers remembered effort then provider default', () => {
  const m = GROUPS[1].models[1]
  assert.equal(defaultEffortFor(m, 'kimi::kimi-thinking', defaultPrefs(), undefined), 'medium')
  const p = { ...defaultPrefs(), lastEffortByModel: { 'kimi::kimi-thinking': 'off' } }
  assert.equal(defaultEffortFor(m, 'kimi::kimi-thinking', p, undefined), 'off')
  assert.equal(defaultEffortFor(m, 'kimi::kimi-thinking', p, 'high'), 'high')
})

test('effortShortLabel', () => {
  assert.equal(effortShortLabel('medium'), 'Med')
  assert.equal(effortShortLabel('xhigh'), 'XHigh')
  assert.equal(effortShortLabel('max'), 'Max')
  assert.equal(effortShortLabel('off'), 'Off')
})

test('computeVisible: scopes, hidden providers, search & ranking', () => {
  const current = { provider: 'kimi', model: 'kimi-k3' }
  let prefs = defaultPrefs()
  prefs = toggleFavorite(prefs, 'openai::gpt-5.4')
  prefs = recordRecent(prefs, 'deepseek-official::deepseek-chat', 'max')

  const all = computeVisible({ groups: GROUPS, prefs, current, scope: 'all', query: '' })
  assert.equal(all[0].key, 'kimi::kimi-k3') // current pinned first
  assert.equal(all[1].key, 'openai::gpt-5.4') // favorite next
  assert.equal(all[2].key, 'deepseek-official::deepseek-chat') // recent next

  const fav = computeVisible({ groups: GROUPS, prefs, current, scope: 'fav', query: '' })
  assert.deepEqual(fav.map(i => i.key), ['openai::gpt-5.4'])

  const recent = computeVisible({ groups: GROUPS, prefs, current, scope: 'recent', query: '' })
  assert.deepEqual(recent.map(i => i.key), ['deepseek-official::deepseek-chat'])

  const prov = computeVisible({ groups: GROUPS, prefs, current, scope: 'prov:kimi', query: '' })
  assert.deepEqual(prov.map(i => i.key).sort(), ['kimi::kimi-k3', 'kimi::kimi-thinking'])

  // Multi-keyword search matches name + id + provider
  const search = computeVisible({ groups: GROUPS, prefs, current, scope: 'all', query: 'kimi thinking' })
  assert.deepEqual(search.map(i => i.key), ['kimi::kimi-thinking'])

  // Search inside a provider scope defaults to global unless searchInCurrentProvider=true
  const globalFromProv = computeVisible({ groups: GROUPS, prefs, current, scope: 'prov:kimi', query: 'gpt' })
  assert.deepEqual(globalFromProv.map(i => i.key), ['openai::gpt-5.4'])
  const localOnly = computeVisible({ groups: GROUPS, prefs, current, scope: 'prov:kimi', query: 'gpt', searchInCurrentProvider: true })
  assert.deepEqual(localOnly, [])

  // Hidden provider excluded from every scope except restore list (railCounts exposes hiddenGroups)
  prefs = hideProvider(prefs, 'openai')
  assert.ok(!computeVisible({ groups: GROUPS, prefs, current, scope: 'all', query: '' }).some(i => i.group.id === 'openai'))
  assert.ok(!computeVisible({ groups: GROUPS, prefs, current, scope: 'fav', query: '' }).some(i => i.group.id === 'openai'))
  assert.deepEqual(railCounts(GROUPS, prefs).hiddenGroups.map(g => g.id), ['openai'])
  prefs = restoreProvider(prefs, 'openai')
  assert.deepEqual(prefs.hiddenProviders, [])
})

test('buildIndex deduplicates keys', () => {
  const idx = buildIndex(GROUPS)
  assert.equal(idx.groupMap.size, 3)
  assert.equal(idx.modelMap.size, 5)
})

test('computeVisible: favorites and recents keep newest-first order in all and scoped views', () => {
  let prefs = defaultPrefs()
  // Recents: newest entry is focused first.
  prefs = recordRecent(prefs, 'kimi::kimi-thinking', 'high')
  prefs = recordRecent(prefs, 'deepseek-official::deepseek-reasoner', 'off')
  // Favorites: newest first means the most recently toggled favorite ranks first.
  prefs = toggleFavorite(prefs, 'kimi::kimi-k3')
  prefs = toggleFavorite(prefs, 'openai::gpt-5.4')
  const current = { provider: 'deepseek-official', model: 'deepseek-chat' }

  const all = computeVisible({ groups: GROUPS, prefs, current, scope: 'all', query: '' })
  assert.deepEqual(all.map(i => i.key), [
    'deepseek-official::deepseek-chat', // current pinned first
    'openai::gpt-5.4', // favorite added most recently
    'kimi::kimi-k3', // older favorite
    'deepseek-official::deepseek-reasoner', // most recent
    'kimi::kimi-thinking', // older recent
  ])

  const fav = computeVisible({ groups: GROUPS, prefs, current, scope: 'fav', query: '' })
  assert.deepEqual(fav.map(i => i.key), ['openai::gpt-5.4', 'kimi::kimi-k3'])
  const recent = computeVisible({ groups: GROUPS, prefs, current, scope: 'recent', query: '' })
  assert.deepEqual(recent.map(i => i.key), ['deepseek-official::deepseek-reasoner', 'kimi::kimi-thinking'])

  // Re-starring Kimi after removing it moves it to the front of Favorites.
  prefs = toggleFavorite(prefs, 'kimi::kimi-k3')
  assert.deepEqual(prefs.favorites, ['openai::gpt-5.4'])
  prefs = toggleFavorite(prefs, 'kimi::kimi-k3')
  assert.deepEqual(prefs.favorites, ['kimi::kimi-k3', 'openai::gpt-5.4'])
  const reordered = computeVisible({ groups: GROUPS, prefs, current, scope: 'fav', query: '' })
  assert.deepEqual(reordered.map(i => i.key), ['kimi::kimi-k3', 'openai::gpt-5.4'])

  // Search results honor favorite recency as a tie-breaker without losing current/recency boosts.
  const search = computeVisible({ groups: GROUPS, prefs, current, scope: 'all', query: 'gpt' })
  assert.deepEqual(search.map(i => i.key), ['openai::gpt-5.4'])

  // With recents empty, search ties between two favorites respect favorite recency.
  let searchPrefs = defaultPrefs()
  searchPrefs = toggleFavorite(searchPrefs, 'kimi::kimi-k3')
  searchPrefs = toggleFavorite(searchPrefs, 'kimi::kimi-thinking')
  const favoriteSearch = computeVisible({ groups: GROUPS, prefs: searchPrefs, current: null, scope: 'all', query: 'kimi' })
  assert.deepEqual(favoriteSearch.map(i => i.key), ['kimi::kimi-thinking', 'kimi::kimi-k3'])
})
