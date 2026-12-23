/**
 * Pure filtering, ranking, and preference helpers for dsh-model-picker.
 *
 * Kept free of DOM, React, and Host dependencies so the same source runs in
 * `node:test` and is inlined verbatim into the browser bundle `client.js`.
 */

export const STORAGE_KEY = 'dsh-model-picker:prefs:v1'
export const MAX_RECENTS = 10
export const OFF_HIDDEN_PROVIDERS = new Set(['deepseek-account', 'deepseek-official'])

export function defaultPrefs() {
  return {
    favorites: [],
    recents: [],
    hiddenProviders: [],
    lastEffortByModel: {},
  }
}

export function modelKey(provider, modelId) {
  return `${String(provider)}::${String(modelId)}`
}

export function parseModelKey(key) {
  const s = String(key || '')
  const at = s.indexOf('::')
  if (at < 0) return null
  return { provider: s.slice(0, at), model: s.slice(at + 2) }
}

function uniqueStrings(list, limit = Infinity) {
  if (!Array.isArray(list)) return []
  const seen = new Set()
  const out = []
  for (const item of list) {
    if (typeof item !== 'string' || !item) continue
    if (seen.has(item)) continue
    seen.add(item)
    out.push(item)
    if (out.length >= limit) break
  }
  return out
}

/** Validate untrusted persisted JSON and coerce it into a complete prefs shape. */
export function sanitizePrefs(raw) {
  const base = defaultPrefs()
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base
  const favorites = uniqueStrings(raw.favorites)
  const hiddenProviders = uniqueStrings(raw.hiddenProviders)
  const recents = []
  if (Array.isArray(raw.recents)) {
    const seen = new Set()
    for (const item of raw.recents) {
      if (!item || typeof item !== 'object') continue
      const key = typeof item.key === 'string' ? item.key : ''
      if (!key || !parseModelKey(key) || seen.has(key)) continue
      seen.add(key)
      const entry = { key }
      if (typeof item.effort === 'string' && item.effort) entry.effort = item.effort
      recents.push(entry)
      if (recents.length >= MAX_RECENTS) break
    }
  }
  const lastEffortByModel = {}
  if (raw.lastEffortByModel && typeof raw.lastEffortByModel === 'object' && !Array.isArray(raw.lastEffortByModel)) {
    for (const [k, v] of Object.entries(raw.lastEffortByModel)) {
      if (typeof v === 'string' && v && k.length < 512) lastEffortByModel[k] = v
    }
  }
  return { favorites, recents, hiddenProviders, lastEffortByModel }
}

export function loadPrefs(storage, storageKey = STORAGE_KEY) {
  try {
    const raw = storage?.getItem(storageKey)
    if (!raw) return defaultPrefs()
    return sanitizePrefs(JSON.parse(raw))
  } catch {
    return defaultPrefs()
  }
}

export function savePrefs(storage, prefs, storageKey = STORAGE_KEY) {
  try {
    storage?.setItem(storageKey, JSON.stringify(sanitizePrefs(prefs)))
  } catch {
    // Quota exceeded or private mode — in-memory state still works.
  }
}

/** Toggle a favorite key; new favorites go to the front. */
export function toggleFavorite(prefs, key) {
  const exists = prefs.favorites.includes(key)
  return {
    ...prefs,
    favorites: exists ? prefs.favorites.filter(k => k !== key) : [key, ...prefs.favorites],
  }
}

export function hideProvider(prefs, providerId) {
  if (prefs.hiddenProviders.includes(providerId)) return prefs
  return { ...prefs, hiddenProviders: [...prefs.hiddenProviders, providerId] }
}

export function restoreProvider(prefs, providerId) {
  return { ...prefs, hiddenProviders: prefs.hiddenProviders.filter(id => id !== providerId) }
}

/** Record a successful switch (dedupe + cap at MAX_RECENTS + remember effort). */
export function recordRecent(prefs, key, effort) {
  const entry = { key }
  if (effort) entry.effort = effort
  const lastEffortByModel = { ...prefs.lastEffortByModel }
  if (effort) lastEffortByModel[key] = effort
  return {
    ...prefs,
    recents: [entry, ...prefs.recents.filter(r => r.key !== key)].slice(0, MAX_RECENTS),
    lastEffortByModel,
  }
}

export function effortShortLabel(id) {
  const map = {
    off: 'Off',
    none: 'Off',
    minimal: 'Min',
    low: 'Low',
    medium: 'Med',
    high: 'High',
    xhigh: 'XHigh',
    max: 'Max',
  }
  const s = String(id || '')
  return map[s] || (s.length > 6 ? s.slice(0, 6) : s)
}

/**
 * Reasoning effort list to offer for a model, applying the official rule that
 * `off` is hidden on DeepSeek official/account channels unless it is the default.
 */
export function offeredEfforts(model, providerId) {
  const reasoning = model?.reasoning
  if (!reasoning || !Array.isArray(reasoning.efforts) || reasoning.efforts.length === 0) return []
  const hideOff = OFF_HIDDEN_PROVIDERS.has(providerId)
  return reasoning.efforts.filter(e =>
    e && typeof e.id === 'string' && (!hideOff || e.id !== 'off' || e.id === reasoning.defaultEffort))
}

/** Effort id to use by default for a model (last chosen for that model > provider default). */
export function defaultEffortFor(model, key, prefs, override) {
  const offered = offeredEfforts(model, parseModelKey(key)?.provider || '')
  if (offered.length === 0) return undefined
  const candidate = override || prefs.lastEffortByModel[key]
  if (candidate && offered.some(e => e.id === candidate)) return candidate
  if (model.reasoning.defaultEffort && offered.some(e => e.id === model.reasoning.defaultEffort)) {
    return model.reasoning.defaultEffort
  }
  return undefined
}

/** Index a directory `groups` array for O(1) lookups. */
export function buildIndex(groups) {
  const groupMap = new Map()
  const modelMap = new Map()
  let order = 0
  for (const group of Array.isArray(groups) ? groups : []) {
    if (!group || typeof group.id !== 'string') continue
    const models = Array.isArray(group.models) ? group.models : []
    const entry = { group, models, order: groupMap.size }
    groupMap.set(group.id, entry)
    for (const model of models) {
      if (!model || typeof model.id !== 'string') continue
      const key = modelKey(group.id, model.id)
      if (!modelMap.has(key)) modelMap.set(key, { group, model, key, order: order++ })
    }
  }
  return { groupMap, modelMap }
}

export function queryTokens(query) {
  return String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean)
}

/**
 * Compute the ordered visible model rows.
 *
 * Scope values: `'all'`, `'fav'`, `'recent'`, or `'prov:<providerId>'`.
 * Non-empty `query` searches globally across all non-hidden providers unless
 * `searchInCurrentProvider` is true and `scope` is a provider scope.
 */
export function computeVisible(input) {
  const {
    groups = [],
    prefs,
    current = null,
    scope = 'all',
    query = '',
    searchInCurrentProvider = false,
  } = input
  const safePrefs = prefs || defaultPrefs()
  const hidden = new Set(safePrefs.hiddenProviders)
  const { groupMap, modelMap } = buildIndex(groups)
  const tokens = queryTokens(query)
  const hasQuery = tokens.length > 0

  let restrictProvider = null
  if (scope.startsWith('prov:')) {
    const pid = scope.slice(5)
    if (!hasQuery || searchInCurrentProvider) restrictProvider = pid
  }

  const pool = []
  if (!hasQuery && scope === 'fav') {
    for (const key of safePrefs.favorites) {
      const entry = modelMap.get(key)
      if (!entry || hidden.has(entry.group.id)) continue
      pool.push(entry)
    }
  } else if (!hasQuery && scope === 'recent') {
    for (const r of safePrefs.recents) {
      const entry = modelMap.get(r.key)
      if (!entry || hidden.has(entry.group.id)) continue
      pool.push({ ...entry, recentEffort: r.effort })
    }
  } else {
    for (const group of Array.isArray(groups) ? groups : []) {
      if (!group || hidden.has(group.id)) continue
      if (restrictProvider && group.id !== restrictProvider) continue
      for (const model of group.models || []) {
        const key = modelKey(group.id, model.id)
        const indexed = modelMap.get(key)
        if (indexed) pool.push(indexed)
      }
    }
  }

  const scored = []
  for (const item of pool) {
    const { group, model, key } = item
    const isCurrent = current != null && current.provider === group.id && current.model === model.id
    const favIdx = safePrefs.favorites.indexOf(key)
    const fav = favIdx >= 0
    const recIdx = safePrefs.recents.findIndex(r => r.key === key)

    if (!hasQuery) {
      let rank = 0
      if (isCurrent) rank = -1000
      else if (fav) rank = -500 + favIdx
      else if (recIdx >= 0) rank = -100 + recIdx
      scored.push({ group, model, key, rank, order: item.order, recentEffort: item.recentEffort })
      continue
    }

    const nameL = String(model.name || model.id).toLowerCase()
    const idL = model.id.toLowerCase()
    const gNL = String(group.name || group.id).toLowerCase()
    const gIL = group.id.toLowerCase()
    const haystack = `${nameL} ${idL} ${gNL} ${gIL}`
    if (!tokens.every(t => haystack.includes(t))) continue

    let s = 0
    if (tokens.every(t => nameL.startsWith(t))) s += 300
    else if (tokens.every(t => nameL.includes(t))) s += 200
    else if (tokens.every(t => idL.includes(t))) s += 120
    if (gNL.includes(tokens[0]) || gIL.includes(tokens[0])) s += 15
    if (recIdx >= 0) s += Math.max(0, 60 - recIdx * 6)
    if (isCurrent) s += 50
    if (fav) s += 20 + Math.max(0, 9 - Math.min(favIdx, 9))
    scored.push({ group, model, key, rank: -s, order: item.order, recentEffort: item.recentEffort })
  }

  scored.sort((a, b) => (a.rank - b.rank) || (a.order - b.order))
  return scored
}

/** Visible favorite count and visible model total for the left rail badges. */
export function railCounts(groups, prefs) {
  const hidden = new Set(prefs.hiddenProviders)
  const visibleGroups = (groups || []).filter(g => g && !hidden.has(g.id))
  const hiddenGroups = (groups || []).filter(g => g && hidden.has(g.id))
  const { modelMap } = buildIndex(groups)
  const favCount = prefs.favorites.filter(k => {
    const e = modelMap.get(k)
    return e && !hidden.has(e.group.id)
  }).length
  return {
    visibleGroups,
    hiddenGroups,
    modelCount: visibleGroups.reduce((n, g) => n + (g.models?.length || 0), 0),
    favCount,
  }
}

/** Human-readable label for an entry in `state.failures` (shape varies by adapter). */
export function describeFailure(failure, groups) {
  if (typeof failure === 'string') return failure
  if (!failure || typeof failure !== 'object') return String(failure || '')
  const pid = failure.provider || failure.providerId || failure.id || failure.name || ''
  const group = (groups || []).find(g => g.id === pid)
  const label = group?.name || failure.name || pid
  const detail = failure.message || failure.error || failure.reason || ''
  return detail ? `${label || 'Provider'}: ${detail}` : String(label || JSON.stringify(failure).slice(0, 120))
}
