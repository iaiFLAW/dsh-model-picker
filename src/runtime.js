// React view for dsh-model-picker. Expects `h`, `React`, and logic/locales symbols
// defined above it in the generated client.js bundle.

const h = React.createElement

/** Timings matching the CSS keyframes in scripts/build-client.mjs. */
const MODAL_EXIT_MS = 170
const EFFORT_EXIT_MS = 140
/** Raised effort rail sits this close above the unified capsule. */
const EFFORT_POP_GAP = 4

/** Stable empty snapshot for safe degradation when directory state is unavailable. */
const EMPTY_DIRECTORY_SNAPSHOT = Object.freeze({
  status: 'error',
  current: null,
  routable: false,
  groups: [],
  failures: [],
  pending: null,
  error: null,
})

const ICON_PATHS = {
  star: 'm12 2.5 2.95 5.98 6.6.96-4.78 4.65 1.13 6.58L12 17.58l-5.9 3.09 1.13-6.58L2.45 9.44l6.6-.96L12 2.5z',
}

function svgIcon(props, ...children) {
  return h('svg', {
    width: props.size || 14,
    height: props.size || 14,
    viewBox: '0 0 24 24',
    fill: props.fill || 'none',
    stroke: props.stroke || 'currentColor',
    strokeWidth: props.strokeWidth || 1.9,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    style: { flex: 'none', display: 'block' },
  }, ...children)
}

function iconSearch() {
  return svgIcon({ size: 18, strokeWidth: 2 },
    h('circle', { key: 'c', cx: 11, cy: 11, r: 8 }),
    h('path', { key: 'p', d: 'm21 21-4.3-4.3' }))
}
function iconStar(filled, size = 15) {
  return svgIcon({ size, fill: filled ? 'currentColor' : 'none', strokeWidth: 1.8 },
    h('path', { key: 'p', d: ICON_PATHS.star }))
}
function iconCheck() {
  return svgIcon({ size: 14, strokeWidth: 2.6 }, h('path', { key: 'p', d: 'M20 6 9 17l-5-5' }))
}
function iconEyeOff(size = 13) {
  return svgIcon({ size, strokeWidth: 2 },
    h('path', { key: 'a', d: 'M9.88 9.88a3 3 0 1 0 4.24 4.24' }),
    h('path', { key: 'b', d: 'M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68' }),
    h('path', { key: 'c', d: 'M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61' }),
    h('line', { key: 'd', x1: 2, y1: 2, x2: 22, y2: 22 }))
}
function iconEye(size = 13) {
  return svgIcon({ size, strokeWidth: 2 },
    h('path', { key: 'a', d: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z' }),
    h('circle', { key: 'b', cx: 12, cy: 12, r: 3 }))
}
function iconGrid() {
  return svgIcon({ size: 14, strokeWidth: 2 },
    h('rect', { key: '1', x: 3, y: 3, width: 7, height: 7, rx: 1.5 }),
    h('rect', { key: '2', x: 14, y: 3, width: 7, height: 7, rx: 1.5 }),
    h('rect', { key: '3', x: 3, y: 14, width: 7, height: 7, rx: 1.5 }),
    h('rect', { key: '4', x: 14, y: 14, width: 7, height: 7, rx: 1.5 }))
}
function iconClock() {
  return svgIcon({ size: 14, strokeWidth: 2 },
    h('circle', { key: 'a', cx: 12, cy: 12, r: 9 }),
    h('path', { key: 'b', d: 'M12 7v5l3 2' }))
}
function iconComboChevron(open) {
  return h('span', { className: `mp-combo-chevron${open ? ' open' : ''}`, 'aria-hidden': 'true' },
    svgIcon({ size: 11, strokeWidth: 2.2 }, h('path', { key: 'p', d: 'm6 9 6 6 6-6' })))
}
function iconEffortBar(size = 12) {
  return h('span', { className: 'mp-effort-glyph', 'aria-hidden': 'true' },
    svgIcon({ size, strokeWidth: 2.2 },
      h('path', { key: 'a', d: 'M5 18v-4' }),
      h('path', { key: 'b', d: 'M12 18V9' }),
      h('path', { key: 'c', d: 'M19 18V4' })))
}
function iconClose(size = 15) {
  return svgIcon({ size, strokeWidth: 2 }, h('path', { key: 'p', d: 'M18 6 6 18M6 6l12 12' }))
}
function iconClear() {
  return svgIcon({ size: 13, strokeWidth: 2.2 },
    h('circle', { key: 'c', cx: 12, cy: 12, r: 9, fill: 'currentColor', 'fill-opacity': '.14' }),
    h('path', { key: 'p', d: 'M15 9l-6 6M9 9l6 6' }))
}
function iconSparkleOutline() {
  return svgIcon({ size: 16, strokeWidth: 1.8 },
    h('path', { key: 'p', d: 'M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9L12 3z' }))
}

/** Cross-instance preference sync within one browser tab, plus storage events across tabs. */
const prefListeners = new Set()
let sharedPrefsCache = null

function readSharedPrefs() {
  if (sharedPrefsCache !== null) return sharedPrefsCache
  try {
    sharedPrefsCache = loadPrefs(window.localStorage)
  } catch {
    sharedPrefsCache = defaultPrefs()
  }
  return sharedPrefsCache
}

function notifyPrefs(next) {
  sharedPrefsCache = next
  for (const fn of prefListeners) {
    try { fn(next) } catch { /* one bad listener must not block other sessions */ }
  }
}

/**
 * Apply an update to the freshest shared preferences, never a stale render snapshot.
 * `update` may be a complete next value or a functional updater.
 */
function commitSharedPrefs(update) {
  const current = readSharedPrefs()
  const next = typeof update === 'function' ? update(current) : update
  const clean = sanitizePrefs(next)
  sharedPrefsCache = clean
  try { savePrefs(window.localStorage, clean) } catch { /* ignore */ }
  for (const fn of prefListeners) {
    try { fn(clean) } catch { /* one bad listener must not block other sessions */ }
  }
  return clean
}

function adoptStoragePrefs(rawValue) {
  let next = defaultPrefs()
  if (rawValue != null) {
    try { next = sanitizePrefs(JSON.parse(rawValue)) } catch { next = defaultPrefs() }
  }
  let previous = null
  try { previous = JSON.stringify(readSharedPrefs()) } catch { previous = null }
  let serialized = null
  try { serialized = JSON.stringify(next) } catch { serialized = null }
  if (previous !== null && serialized !== null && previous === serialized) return
  notifyPrefs(next)
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  try {
    window.addEventListener('storage', (event) => {
      if (!event || event.key !== STORAGE_KEY) return
      try {
        if (event.storageArea && event.storageArea !== window.localStorage) return
      } catch { /* ignore storageArea access issues */ }
      adoptStoragePrefs(event.newValue)
    })
  } catch { /* storage events are optional */ }
}

function extractErrorMessage(res, fallback) {
  if (res && typeof res === 'object') {
    if (res.error && typeof res.error === 'object' && res.error.message) return String(res.error.message)
    if (typeof res.error === 'string') return res.error
    if (typeof res.message === 'string') return res.message
  }
  return String(fallback || 'unknown error')
}

function ModelPicker(props) {
  const {
    locked = false,
    available = true,
    directory,
    load,
    select,
    resolveText,
    t,
    useDocumentPortal,
  } = props

  // Safe fallback translator in case locale namespace binding lags behind.
  const tr = React.useCallback((key, vars) => {
    let text
    try { text = t ? t(key, vars) : undefined } catch { text = undefined }
    if (text === undefined || text === null || text === key) {
      text = zh[key] || en[key] || key
    }
    if (vars) {
      for (const [k, v] of Object.entries(vars)) text = text.replaceAll(`{${k}}`, String(v))
    }
    return text
  }, [t])

  const state = React.useSyncExternalStore(
    fn => {
      try {
        const unsubscribe = directory.subscribe(fn)
        return typeof unsubscribe === 'function' ? unsubscribe : () => {}
      } catch {
        return () => {}
      }
    },
    () => {
      try {
        const snapshot = directory.getSnapshot()
        return snapshot && typeof snapshot === 'object' ? snapshot : EMPTY_DIRECTORY_SNAPSHOT
      } catch {
        return EMPTY_DIRECTORY_SNAPSHOT
      }
    },
  )
  const Portal = typeof useDocumentPortal === 'function' ? useDocumentPortal() : null
  const groups = Array.isArray(state.groups) ? state.groups : []
  const current = state.current
  const busy = state.pending != null

  // Model-picker modal state (only opened for switching models; has enter/exit animation).
  const [open, setOpen] = React.useState(false)
  const [modalClosing, setModalClosing] = React.useState(false)
  const [prefs, setPrefs] = React.useState(readSharedPrefs)
  const [scope, setScope] = React.useState('all')
  const [query, setQuery] = React.useState('')
  const [searchInCurrentProvider, setSearchInCurrentProvider] = React.useState(false)
  const [highlightedKey, setHighlightedKey] = React.useState(null)
  const [hiddenPopOpen, setHiddenPopOpen] = React.useState(false)
  const [failuresOpen, setFailuresOpen] = React.useState(false)
  const [localBusy, setLocalBusy] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState(null)
  const [shakeSeq, setShakeSeq] = React.useState(0)

  // Inline reasoning-effort rail state (compact floating capsule, never opens the model modal).
  const [effortOpen, setEffortOpen] = React.useState(false)
  const [effortClosing, setEffortClosing] = React.useState(false)
  const [effortPos, setEffortPos] = React.useState({ left: 0, top: 0 })
  const [effortBusy, setEffortBusy] = React.useState(false)
  const [pendingEffort, setPendingEffort] = React.useState(null)
  const [effortError, setEffortError] = React.useState(null)
  const [effortPulsing, setEffortPulsing] = React.useState(false)

  const triggerRef = React.useRef(null)
  const modalRef = React.useRef(null)
  const searchRef = React.useRef(null)
  const listRef = React.useRef(null)
  const effortTriggerRef = React.useRef(null)
  const effortPopRef = React.useRef(null)
  const scrollNextRef = React.useRef(false)
  const attemptRef = React.useRef(null)
  const effortPulseTimerRef = React.useRef(null)
  const modalCloseTimerRef = React.useRef(null)
  const effortCloseTimerRef = React.useRef(null)
  const selectionLockRef = React.useRef(false)

  const isPending = busy || localBusy || effortBusy
  const modelSwitching = localBusy || (busy && !effortBusy)

  React.useEffect(() => {
    const onPrefs = next => setPrefs(next)
    prefListeners.add(onPrefs)
    return () => { prefListeners.delete(onPrefs) }
  }, [])

  React.useEffect(() => () => {
    clearTimeout(effortPulseTimerRef.current)
    clearTimeout(modalCloseTimerRef.current)
    clearTimeout(effortCloseTimerRef.current)
  }, [])

  const loadRef = React.useRef(load)
  loadRef.current = load
  React.useEffect(() => {
    if (!open || !loadRef.current) return
    try { loadRef.current() } catch { /* ignore */ }
  }, [open])

  const closeModal = React.useCallback(() => {
    if (!open || modalClosing) return
    setHiddenPopOpen(false)
    setErrorMsg(null)
    clearTimeout(modalCloseTimerRef.current)
    setModalClosing(true)
    modalCloseTimerRef.current = setTimeout(() => {
      setOpen(false)
      setModalClosing(false)
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          try { triggerRef.current?.focus() } catch { /* ignore */ }
        })
      }
    }, MODAL_EXIT_MS)
  }, [open, modalClosing])

  const closeEffortPopup = React.useCallback((focusBack = false) => {
    if (!effortOpen) {
      setEffortError(null)
      return
    }
    if (effortClosing) return
    setEffortError(null)
    clearTimeout(effortCloseTimerRef.current)
    setEffortClosing(true)
    effortCloseTimerRef.current = setTimeout(() => {
      setEffortOpen(false)
      setEffortClosing(false)
      if (focusBack && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => {
          try { effortTriggerRef.current?.focus() } catch { /* ignore */ }
        })
      }
    }, EFFORT_EXIT_MS)
  }, [effortOpen, effortClosing])

  const openModal = React.useCallback(() => {
    if (locked || available === false || isPending) return
    clearTimeout(modalCloseTimerRef.current)
    clearTimeout(effortCloseTimerRef.current)
    setEffortOpen(false)
    setEffortClosing(false)
    setEffortError(null)
    setModalClosing(false)
    setErrorMsg(null)
    setHiddenPopOpen(false)
    setHighlightedKey(null)
    setQuery('')
    setScope('all')
    setSearchInCurrentProvider(false)
    setOpen(true)
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        try { searchRef.current?.focus() } catch { /* ignore */ }
      })
    }
  }, [locked, available, isPending])

  // Global Escape handling: dismiss whichever surface is open.
  React.useEffect(() => {
    if (!open && !effortOpen) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      if (open) {
        if (modalClosing) return
        if (hiddenPopOpen) { setHiddenPopOpen(false); return }
        closeModal()
      } else if (effortOpen) {
        if (effortClosing) return
        closeEffortPopup(true)
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, modalClosing, effortOpen, effortClosing, hiddenPopOpen, closeModal, closeEffortPopup])

  // Close the effort rail when clicking outside it and the unified capsule.
  React.useEffect(() => {
    if (!effortOpen || effortClosing) return
    const onPointerDown = (e) => {
      const trg = effortTriggerRef.current
      const pop = effortPopRef.current
      if (trg && trg.contains && trg.contains(e.target)) return
      if (pop && pop.contains && pop.contains(e.target)) return
      closeEffortPopup(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [effortOpen, effortClosing, closeEffortPopup])

  const applyPrefs = React.useCallback((next) => {
    return commitSharedPrefs(next)
  }, [])

  const isHiddenProvider = React.useCallback(id => prefs.hiddenProviders.includes(id), [prefs.hiddenProviders])

  const doHideProvider = React.useCallback((pid) => {
    applyPrefs(current => hideProvider(current, pid))
    if (scope === `prov:${pid}`) setScope('all')
    setHiddenPopOpen(false)
  }, [applyPrefs, scope])

  const doRestoreProvider = React.useCallback((pid) => {
    applyPrefs(current => restoreProvider(current, pid))
  }, [applyPrefs])

  const doToggleFav = React.useCallback((key) => {
    applyPrefs(current => toggleFavorite(current, key))
  }, [applyPrefs])

  const index = React.useMemo(() => buildIndex(groups), [groups])
  const visible = React.useMemo(() => computeVisible({
    groups,
    prefs,
    current,
    scope,
    query,
    searchInCurrentProvider,
  }), [groups, prefs, current, scope, query, searchInCurrentProvider])
  const counts = React.useMemo(() => railCounts(groups, prefs), [groups, prefs])

  // Keep highlightedKey valid whenever the visible list changes.
  const effectiveHighlighted = visible.some(i => i.key === highlightedKey)
    ? highlightedKey
    : (visible[0]?.key || null)

  const effortFullLabel = React.useCallback((effId, effortObj) => {
    if (effortObj && effortObj.name) return effortObj.name
    const key = `picker.effort.${effId}`
    const localized = tr(key)
    return localized !== key ? localized : String(effId || '')
  }, [tr])

  // Current model information.
  const currentEntry = current ? index.modelMap.get(modelKey(current.provider, current.model)) : null
  const currentGroupName = currentEntry?.group.name || current?.provider || ''
  const currentModelName = currentEntry
    ? (currentEntry.model.name || currentEntry.model.id)
    : (current?.model || (available === false ? tr('picker.unavailable') : tr('picker.allModels')))

  const currentModel = currentEntry?.model || null
  const curOffered = React.useMemo(
    () => (currentEntry ? offeredEfforts(currentEntry.model, currentEntry.group.id) : []),
    [currentEntry],
  )
  const hasEffort = Boolean(currentEntry && curOffered.length > 0)
  const curDefaultEffId = hasEffort
    ? (current.reasoningEffort || currentModel.reasoning?.defaultEffort || curOffered[0]?.id || null)
    : null
  const activeEffortId = effortBusy && pendingEffort ? pendingEffort : curDefaultEffId
  const activeEffortObj = curOffered.find(e => e.id === activeEffortId)
  const activeEffortFull = activeEffortId ? effortFullLabel(activeEffortId, activeEffortObj) : ''
  const activeEffortShort = activeEffortId ? effortShortLabel(activeEffortId) : ''
  const activeEffortIdx = Math.max(0, curOffered.findIndex(e => e.id === activeEffortId))

  // Close the effort rail immediately if the current model stops exposing reasoning efforts.
  React.useEffect(() => {
    if (!hasEffort && effortOpen) {
      clearTimeout(effortCloseTimerRef.current)
      setEffortOpen(false)
      setEffortClosing(false)
      setEffortError(null)
    }
  }, [hasEffort, effortOpen])

  // Keep the floating effort rail close to the unified capsule and above the composer.
  React.useEffect(() => {
    if (!effortOpen || effortClosing) return
    const measure = () => {
      const el = effortTriggerRef.current
      if (!el || typeof el.getBoundingClientRect !== 'function') return
      const rect = el.getBoundingClientRect()
      const pop = effortPopRef.current
      const popW = pop && pop.offsetWidth ? pop.offsetWidth : (curOffered.length * 46 + 10)
      const margin = 8
      let left = rect.left + rect.width / 2 - popW / 2
      if (typeof window !== 'undefined' && Number.isFinite(window.innerWidth)) {
        left = Math.max(margin, Math.min(left, window.innerWidth - popW - margin))
      }
      setEffortPos({ left, top: Math.max(margin, rect.top - EFFORT_POP_GAP) })
    }
    measure()
    let raf = null
    if (typeof requestAnimationFrame === 'function') {
      raf = requestAnimationFrame(() => {
        measure()
        try {
          const selected = effortPopRef.current?.querySelector('.mp-effort-option.current') || effortPopRef.current?.querySelector('.mp-effort-option')
          if (selected && !effortPopRef.current.contains(document.activeElement)) selected.focus({ preventScroll: true })
        } catch { /* ignore */ }
      })
    }
    window.addEventListener?.('resize', measure)
    window.addEventListener?.('scroll', measure, true)
    return () => {
      if (raf != null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf)
      window.removeEventListener?.('resize', measure)
      window.removeEventListener?.('scroll', measure, true)
    }
  }, [effortOpen, effortClosing, curOffered.length])

  const openEffortPopup = React.useCallback(() => {
    if (locked || available === false || isPending || !hasEffort) return
    clearTimeout(effortCloseTimerRef.current)
    setEffortError(null)
    setEffortClosing(false)
    const el = effortTriggerRef.current
    if (el && typeof el.getBoundingClientRect === 'function') {
      const rect = el.getBoundingClientRect()
      const popW = curOffered.length * 46 + 10
      const margin = 8
      let left = rect.left + rect.width / 2 - popW / 2
      if (typeof window !== 'undefined' && Number.isFinite(window.innerWidth)) {
        left = Math.max(margin, Math.min(left, window.innerWidth - popW - margin))
      }
      setEffortPos({ left, top: Math.max(margin, rect.top - EFFORT_POP_GAP) })
    }
    setEffortOpen(true)
  }, [locked, available, isPending, hasEffort, curOffered.length])

  const onEffortPopKeyDown = React.useCallback((e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      closeEffortPopup(true)
      return
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      e.stopPropagation()
      const pop = effortPopRef.current
      if (!pop) return
      const options = Array.from(pop.querySelectorAll('.mp-effort-option:not(:disabled)'))
      if (!options.length) return
      const idx = options.indexOf(document.activeElement)
      const next = idx < 0 ? 0 : (idx + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length
      options[next].focus()
    }
  }, [closeEffortPopup])

  const pulseEffortCapsule = React.useCallback(() => {
    clearTimeout(effortPulseTimerRef.current)
    setEffortPulsing(true)
    effortPulseTimerRef.current = setTimeout(() => setEffortPulsing(false), 560)
  }, [])

  // Switch model only: triggered from the model-picker modal rows.
  const attemptModelSelect = React.useCallback((provider, modelId) => {
    if (locked || isPending || selectionLockRef.current || available === false || typeof select !== 'function') return
    const key = modelKey(provider, modelId)
    const entry = index.modelMap.get(key)
    const model = entry?.model
    // Resolve the target effort from the freshest shared prefs at click time; the
    // success callback still applies recordRecent to the latest prefs on resolution.
    const eff = defaultEffortFor(model, key, readSharedPrefs(), entry?.recentEffort)

    const selection = { provider, model: modelId }
    if (eff) selection.reasoningEffort = eff

    attemptRef.current = { provider, model: modelId }
    selectionLockRef.current = true
    setLocalBusy(true)
    setErrorMsg(null)

    Promise.resolve()
      .then(() => select(selection))
      .then((res) => {
        selectionLockRef.current = false
        setLocalBusy(false)
        // directory.select resolves with { ok: false, error } on failure.
        const snapshot = directory.getSnapshot?.() || {}
        const ok = res ? res.ok !== false : snapshot.status !== 'error'
        if (!ok) {
          const raw = extractErrorMessage(res, snapshot.error || 'select failed')
          const friendly = /writer-held|session\/writer-held|occupied/i.test(raw)
            ? tr('picker.errorOccupied')
            : raw
          setErrorMsg(tr('picker.errorPrefix', { msg: friendly }))
          setShakeSeq(s => s + 1)
          return
        }
        applyPrefs(current => recordRecent(current, key, eff))
        closeModal()
      })
      .catch((err) => {
        selectionLockRef.current = false
        setLocalBusy(false)
        const raw = err && err.message ? String(err.message) : String(err || 'select failed')
        const friendly = /writer-held|occupied/i.test(raw) ? tr('picker.errorOccupied') : raw
        setErrorMsg(tr('picker.errorPrefix', { msg: friendly }))
        setShakeSeq(s => s + 1)
      })
  }, [locked, isPending, available, select, index, applyPrefs, closeModal, directory, tr])

  // Switch reasoning effort inline via the right half of the unified capsule.
  const switchEffort = React.useCallback((effortId) => {
    if (!current || !currentEntry || locked || available === false || typeof select !== 'function') return
    if (isPending || effortClosing || selectionLockRef.current) return
    if (!curOffered.some(e => e.id === effortId)) return
    if (effortId === curDefaultEffId) {
      closeEffortPopup(true)
      return
    }
    const key = modelKey(current.provider, current.model)
    const selection = { provider: current.provider, model: current.model, reasoningEffort: effortId }
    selectionLockRef.current = true
    setEffortBusy(true)
    setPendingEffort(effortId)
    setEffortError(null)

    Promise.resolve()
      .then(() => select(selection))
      .then((res) => {
        selectionLockRef.current = false
        setEffortBusy(false)
        const snapshot = directory.getSnapshot?.() || {}
        const ok = res ? res.ok !== false : snapshot.status !== 'error'
        if (!ok) {
          const raw = extractErrorMessage(res, snapshot.error || 'select failed')
          const friendly = /writer-held|session\/writer-held|occupied/i.test(raw)
            ? tr('picker.errorOccupied')
            : raw
          setPendingEffort(null)
          setEffortError(tr('picker.errorPrefix', { msg: friendly }))
          return
        }
        applyPrefs(latest => recordRecent(latest, key, effortId))
        setPendingEffort(null)
        closeEffortPopup(true)
        pulseEffortCapsule()
      })
      .catch((err) => {
        selectionLockRef.current = false
        setEffortBusy(false)
        setPendingEffort(null)
        const raw = err && err.message ? String(err.message) : String(err || 'select failed')
        const friendly = /writer-held|occupied/i.test(raw) ? tr('picker.errorOccupied') : raw
        setEffortError(tr('picker.errorPrefix', { msg: friendly }))
      })
  }, [current, currentEntry, locked, available, select, isPending, curOffered, curDefaultEffId, effortClosing, closeEffortPopup, applyPrefs, directory, tr, pulseEffortCapsule])

  // Scroll highlighted row into view when requested by keyboard navigation.
  React.useEffect(() => {
    if (!open || modalClosing || !scrollNextRef.current || !listRef.current) return
    scrollNextRef.current = false
    const node = listRef.current.querySelector(`[data-key="${CSS.escape(effectiveHighlighted || '')}"]`)
    if (node) node.scrollIntoView({ block: 'nearest' })
  }, [open, modalClosing, effectiveHighlighted, visible.length])

  const onModalKeyDown = React.useCallback((e) => {
    if (modalClosing) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      if (hiddenPopOpen) { setHiddenPopOpen(false); return }
      closeModal()
      return
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      e.stopPropagation()
      if (!visible.length) return
      let idx = visible.findIndex(i => i.key === effectiveHighlighted)
      if (idx < 0) idx = 0
      else idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length
      setHighlightedKey(visible[idx].key)
      scrollNextRef.current = true
      return
    }
    if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
      e.preventDefault()
      e.stopPropagation()
      const item = visible.find(i => i.key === effectiveHighlighted) || visible[0]
      if (!item) return
      const isCur = current?.provider === item.group.id && current?.model === item.model.id
      if (isCur) { closeModal(); return }
      attemptModelSelect(item.group.id, item.model.id)
      return
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'd' || e.key === 'D')) {
      e.preventDefault()
      e.stopPropagation()
      const item = visible.find(i => i.key === effectiveHighlighted) || visible[0]
      if (item) doToggleFav(item.key)
      return
    }
    if (e.key === 'Tab' && modalRef.current) {
      const focusables = Array.from(modalRef.current.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])',
      )).filter(el => el.offsetParent !== null)
      if (!focusables.length) return
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
  }, [modalClosing, hiddenPopOpen, closeModal, visible, effectiveHighlighted, current, attemptModelSelect, doToggleFav])

  // Lock body scroll only while the full model modal is mounted.
  React.useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  // ---------- Unified「模型 · 档位」capsule in the composer toolbar ----------
  const triggerDisabled = locked || available === false || isPending
  const triggerTitle = !available
    ? tr('picker.unavailable')
    : locked
      ? tr('picker.locked')
      : `${currentGroupName ? currentGroupName + ' / ' : ''}${currentModelName}`
  const comboOpen = open || effortOpen

  const triggerNode = h('div', {
    className: 'mp-toolbar',
    style: { minWidth: 0, position: 'relative' },
    onMouseDown: (e) => {
      if (e.target.closest('button') == null) e.preventDefault()
    },
  },
    h('style', { 'data-model-picker-sheet': '' }, MODEL_PICKER_CSS),
    h('div', {
      className: `mp-combo${comboOpen ? ' open' : ''}${effortPulsing ? ' just-changed' : ''}`,
      'data-model-picker-combo': '',
      role: 'group',
      'aria-label': tr('picker.comboLabel'),
    },
      h('button', {
        ref: triggerRef,
        type: 'button',
        className: `mp-combo-model${open ? ' open' : ''}`,
        'data-model-picker-trigger': '',
        'aria-label': tr('picker.open') + ': ' + triggerTitle,
        'aria-haspopup': 'dialog',
        'aria-expanded': open,
        'aria-busy': modelSwitching ? 'true' : undefined,
        title: triggerTitle,
        disabled: triggerDisabled,
        onClick: () => {
          if (open && !modalClosing) closeModal()
          else openModal()
        },
      },
        h('span', { className: 'mp-combo-model-icon', 'aria-hidden': 'true' }, iconSparkleOutline()),
        h('span', { className: 'mp-combo-model-label' }, currentModelName),
        modelSwitching
          ? h('span', { className: 'mp-combo-busy', 'aria-hidden': 'true' })
          : (!hasEffort ? iconComboChevron(open) : null),
      ),
      hasEffort
        ? h('span', { className: 'mp-combo-sep', 'aria-hidden': 'true' }, '·')
        : null,
      hasEffort
        ? h('button', {
            ref: effortTriggerRef,
            type: 'button',
            className: `mp-combo-effort${effortOpen ? ' open' : ''}`,
            'data-model-picker-effort-trigger': '',
            'aria-label': `${tr('picker.effortGroup')}: ${activeEffortFull}`,
            'aria-haspopup': 'listbox',
            'aria-expanded': effortOpen,
            'aria-busy': effortBusy ? 'true' : undefined,
            title: `${tr('picker.effortGroup')} · ${activeEffortFull}`,
            disabled: triggerDisabled,
            onClick: () => {
              if (effortOpen && !effortClosing) closeEffortPopup(true)
              else openEffortPopup()
            },
          },
            effortBusy
              ? h('span', { className: 'mp-combo-busy', 'aria-hidden': 'true' })
              : iconEffortBar(11),
            h('span', { className: 'mp-combo-effort-label' }, activeEffortShort),
            iconComboChevron(effortOpen),
          )
        : null,
    ),
  )

  // Standalone effort capsule rail (floating, compact, close to the unified capsule).
  const effortPopover = effortOpen && hasEffort
    ? h('div', {
        ref: effortPopRef,
        className: `mp-effort-pop${effortClosing ? ' mp-effort-pop--closing' : ''}`,
        style: { left: `${effortPos.left}px`, top: `${effortPos.top}px` },
        'data-model-picker-effort-pop': '',
        role: 'presentation',
        onMouseDown: (e) => e.stopPropagation(),
        onKeyDown: onEffortPopKeyDown,
      },
        effortError
          ? h('div', { className: 'mp-effort-error', role: 'alert' }, effortError)
          : null,
        h('div', { className: 'mp-effort-rail', role: 'listbox', 'aria-label': tr('picker.effortGroup') },
          h('span', {
            className: 'mp-effort-glider',
            'aria-hidden': 'true',
            style: { '--mp-idx': activeEffortIdx },
          }),
          ...curOffered.map((effort) => {
            const selected = effort.id === activeEffortId
            return h('button', {
              key: effort.id,
              type: 'button',
              role: 'option',
              'aria-selected': selected ? 'true' : 'false',
              className: `mp-effort-option${selected ? ' current' : ''}`,
              title: effortFullLabel(effort.id, effort),
              'data-effort': effort.id,
              disabled: isPending || effortClosing,
              onClick: () => switchEffort(effort.id),
            }, effortShortLabel(effort.id))
          }),
        ),
      )
    : null

  if (!open) {
    return h(React.Fragment, null,
      triggerNode,
      Portal && effortPopover ? h(Portal, null, effortPopover) : (Portal ? null : effortPopover),
    )
  }

  // ---------- Left rail ----------
  const railNavItem = (id, icon, label, count) => h('button', {
    key: id,
    type: 'button',
    className: `mp-nav-item${scope === id ? ' active' : ''}`,
    'data-scope': id,
    onClick: () => { setScope(id); setHighlightedKey(null); setErrorMsg(null); scrollNextRef.current = true },
  },
    h('span', { className: 'mp-nav-icon' }, icon),
    h('span', { className: 'mp-nav-label' }, label),
    h('span', { className: 'mp-count' }, count),
  )

  const railNodes = [
    railNavItem('all', iconGrid(), tr('picker.allModels'), counts.modelCount),
    railNavItem('fav', iconStar(false), tr('picker.favorites'), counts.favCount),
    railNavItem('recent', iconClock(), tr('picker.recents'), prefs.recents.length),
    h('div', { key: 'sec-ch', className: 'mp-rail-section' },
      h('span', null, tr('picker.channels')),
      h('span', null, counts.visibleGroups.length)),
    ...counts.visibleGroups.map((g) => {
      const active = scope === `prov:${g.id}`
      const hasCurrent = current?.provider === g.id
      return h('div', { key: `g-${g.id}`, className: 'mp-prov-row' },
        h('button', {
          type: 'button',
          className: `mp-prov-btn${active ? ' active' : ''}`,
          'data-scope': `prov:${g.id}`,
          title: `${g.name} (${g.id})`,
          onClick: () => {
            setScope(active ? 'all' : `prov:${g.id}`)
            setHighlightedKey(null)
            setErrorMsg(null)
            scrollNextRef.current = true
          },
        },
          hasCurrent ? h('span', { className: 'mp-prov-dot', title: tr('picker.currentChannel') }) : null,
          h('span', { className: 'mp-nav-label' }, g.name || g.id),
          h('span', { className: 'mp-prov-count' }, g.models?.length || 0),
        ),
        h('button', {
          type: 'button',
          className: 'mp-prov-hide',
          title: tr('picker.hideProvider'),
          'aria-label': tr('picker.hideProvider') + ' ' + (g.name || g.id),
          onClick: (e) => { e.stopPropagation(); doHideProvider(g.id) },
        }, iconEyeOff(13)),
      )
    }),
  ]

  const hiddenPop = hiddenPopOpen && counts.hiddenGroups.length > 0
    ? h('div', { className: 'mp-hidden-pop', onClick: e => e.stopPropagation() },
        h('div', { className: 'mp-hidden-pop-head' },
          h('span', null, tr('picker.restoreHint')),
          h('button', {
            type: 'button',
            className: 'mp-link-btn',
            onClick: () => applyPrefs(current => ({ ...current, hiddenProviders: [] })),
          }, tr('picker.restoreAll')),
        ),
        counts.hiddenGroups.map(g => h('button', {
          key: `restore-${g.id}`,
          type: 'button',
          className: 'mp-hidden-item',
          title: `${tr('picker.restoreProvider')} · ${g.name}`,
          onClick: () => doRestoreProvider(g.id),
        },
          h('span', null, g.name || g.id),
          h('span', { style: { display: 'flex', color: 'var(--dsw-alias-label-caption)' } }, iconEye(13)),
        )),
      )
    : null

  // ---------- Subbar ----------
  const trimmedQuery = query.trim()
  let subTitle = ''
  let subInfo = ''
  if (trimmedQuery) {
    subTitle = tr('picker.searching', { q: trimmedQuery })
    subInfo = tr('picker.matchCount', { n: visible.length })
  } else if (scope === 'all') {
    subTitle = tr('picker.allModels')
    subInfo = tr('picker.modelAndChannelCount', { n: visible.length, c: counts.visibleGroups.length })
  } else if (scope === 'fav') {
    subTitle = tr('picker.favorites')
    subInfo = tr('picker.modelCount', { n: visible.length })
  } else if (scope === 'recent') {
    subTitle = tr('picker.recents')
    subInfo = tr('picker.recentSubtitle', { n: MAX_RECENTS })
  } else {
    const g = index.groupMap.get(scope.slice(5))
    subTitle = g ? (g.group.name || g.group.id) : scope.slice(5)
    subInfo = tr('picker.modelCount', { n: visible.length })
  }

  // ---------- Banners ----------
  const banners = []
  if (errorMsg) {
    banners.push(h('div', { key: 'err', className: 'mp-banner mp-banner--error', role: 'alert' },
      h('span', { style: { minWidth: 0, wordBreak: 'break-word' } }, errorMsg),
      attemptRef.current
        ? h('button', {
            type: 'button',
            className: 'mp-banner-retry',
            onClick: () => {
              const a = attemptRef.current
              if (a) attemptModelSelect(a.provider, a.model)
            },
          }, tr('picker.retry'))
        : null,
    ))
  }
  const curHidden = current?.provider && isHiddenProvider(current.provider)
  if (curHidden) {
    banners.push(h('div', { key: 'hidden', className: 'mp-banner mp-banner--warn' },
      h('span', { style: { minWidth: 0 } }, tr('picker.hiddenCurrentWarn', { name: currentGroupName })),
      h('button', { type: 'button', className: 'mp-banner-retry', onClick: () => doRestoreProvider(current.provider) },
        tr('picker.restoreProvider')),
    ))
  } else if (current && state.routable === false) {
    banners.push(h('div', { key: 'route', className: 'mp-banner mp-banner--warn' },
      h('span', { style: { minWidth: 0 } }, tr('picker.routableWarn', { name: currentGroupName }))))
  }
  const failures = Array.isArray(state.failures) ? state.failures : []
  if (failures.length > 0) {
    banners.push(h('div', { key: 'failures', className: 'mp-failures' },
      h('div', { className: 'mp-failures-head' },
        h('button', {
          type: 'button',
          className: 'mp-failures-toggle',
          onClick: () => setFailuresOpen(o => !o),
          'aria-expanded': failuresOpen ? 'true' : 'false',
        }, `${failuresOpen ? '▾' : '▸'} ${tr('picker.partialFailures', { n: failures.length })}`),
        load ? h('button', {
          type: 'button',
          className: 'mp-retry-mini',
          onClick: () => { try { load() } catch { /* ignore */ } },
        }, tr('picker.retry')) : null,
      ),
      failuresOpen
        ? h('div', { className: 'mp-failures-list' },
            failures.slice(0, 20).map((f, i) => h('div', { key: i, className: 'mp-failures-item' }, describeFailure(f, groups))))
        : null,
    ))
  }

  // ---------- Model rows (model selection only) ----------
  const isCrossChannelView = trimmedQuery.length > 0 || scope === 'all' || scope === 'fav' || scope === 'recent'
  let listContent
  if (visible.length === 0) {
    const emptyText = scope === 'fav' && !trimmedQuery
      ? tr('picker.emptyFavorites')
      : scope === 'recent' && !trimmedQuery
        ? tr('picker.emptyRecents')
        : trimmedQuery
          ? tr('picker.emptySearch')
          : state.status === 'loading'
            ? tr('picker.loading')
            : scope.startsWith('prov:') ? tr('picker.emptyGroup') : tr('picker.emptySearch')
    listContent = h('div', { className: 'mp-empty' },
      emptyText.split('\n').map((line, i) => h('div', { key: i }, line)))
  } else {
    listContent = visible.map((item, idx) => {
      const { group, model, key } = item
      const fav = prefs.favorites.includes(key)
      const isCur = current?.provider === group.id && current?.model === model.id
      const isAct = key === effectiveHighlighted
      const supportsReasoning = Boolean(model.reasoning?.efforts?.length)
      const badgeText = model.badge
        ? (typeof model.badge === 'string' ? model.badge : (resolveText ? resolveText(model.badge.text) : model.badge.text))
        : null

      return h('div', {
        key,
        className: `mp-row${isAct ? ' active' : ''}${isCur ? ' current' : ''}`,
        role: 'option',
        'aria-selected': isCur ? 'true' : 'false',
        'data-key': key,
        'data-idx': idx,
        onMouseEnter: () => { if (highlightedKey !== key) setHighlightedKey(key) },
        onClick: () => {
          if (modalClosing) return
          setHighlightedKey(key)
          if (isCur) { closeModal(); return }
          attemptModelSelect(group.id, model.id)
        },
      },
        h('button', {
          type: 'button',
          className: `mp-star${fav ? ' fav' : ''}`,
          title: `${fav ? tr('picker.unstar') : tr('picker.star')} (Ctrl+D)`,
          'aria-label': fav ? tr('picker.unstar') : tr('picker.star'),
          'aria-pressed': fav ? 'true' : 'false',
          onClick: (ev) => { ev.stopPropagation(); setHighlightedKey(key); doToggleFav(key) },
        }, iconStar(fav, 15)),
        h('div', { className: 'mp-copy' },
          h('div', { className: 'mp-name-line' },
            h('span', { className: 'mp-name' }, model.name || model.id),
            isCur ? h('span', { className: 'mp-check', title: tr('picker.currentTitle') }, iconCheck()) : null,
            isCur ? h('span', { className: 'mp-current-tag' }, tr('picker.current')) : null,
            badgeText ? h('span', { className: 'mp-badge' }, badgeText) : null,
          ),
          h('div', { className: 'mp-sub-line' },
            isCrossChannelView
              ? [h('span', { key: 'p', className: 'mp-sub-prov' }, group.name || group.id), ' · ']
              : null,
            model.id,
          ),
        ),
        supportsReasoning
          ? h('span', { className: 'mp-reason-tag', title: tr('picker.reasoning') },
              iconEffortBar(10),
              tr('picker.reasoning'),
            )
          : null,
      )
    })
  }

  const footerCur = tr('picker.footerCurrent', {
    group: currentGroupName || (current?.provider || '—'),
    model: currentModelName,
  })

  const modal = h('div', {
    className: `mp-overlay${modalClosing ? ' mp-overlay--closing' : ''}`,
    'data-model-picker-overlay': '',
    onMouseDown: (e) => { if (e.target === e.currentTarget) closeModal() },
    onKeyDown: onModalKeyDown,
  },
    h('div', { className: 'mp-modal-frame', 'data-model-picker-modal-frame': '' },
      h('div', {
        ref: modalRef,
        className: `mp-modal${shakeSeq > 0 ? ' mp-modal--shake' : ''}`,
        onAnimationEnd: (e) => { if (e.animationName === 'mpShake') setShakeSeq(0) },
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': tr('picker.dialogTitle'),
        'data-model-picker-modal': '',
      },
        // Search header
        h('div', { className: 'mp-header' },
          h('span', { className: 'mp-search-icon' }, iconSearch()),
          h('input', {
            ref: searchRef,
            className: 'mp-search-input',
            type: 'text',
            value: query,
            placeholder: tr('picker.searchPlaceholder'),
            'aria-label': tr('picker.searchPlaceholder'),
            autoComplete: 'off',
            spellCheck: false,
            onChange: (e) => { setQuery(e.target.value); setHighlightedKey(null); setErrorMsg(null); scrollNextRef.current = true },
          }),
          query
            ? h('button', {
                type: 'button',
                className: 'mp-icon-btn',
                title: tr('picker.clearSearch'),
                'aria-label': tr('picker.clearSearch'),
                style: { width: 24, height: 24, opacity: 0.8 },
                onClick: () => { setQuery(''); setHighlightedKey(null); searchRef.current?.focus() },
              }, iconClear())
            : h('kbd', { className: 'mp-kbd-esc' }, 'Esc'),
          h('button', {
            type: 'button',
            className: 'mp-icon-btn',
            title: tr('picker.close'),
            'aria-label': tr('picker.close'),
            onClick: closeModal,
          }, iconClose(15)),
        ),
        // Body
        h('div', { className: 'mp-body' },
          h('aside', {
            className: 'mp-rail',
            onClick: (e) => {
              if (hiddenPopOpen && !e.target.closest('.mp-rail-footer')) setHiddenPopOpen(false)
            },
          },
            h('div', { className: 'mp-rail-scroll' }, railNodes),
            h('div', { className: 'mp-rail-footer' },
              hiddenPop,
              h('button', {
                type: 'button',
                className: 'mp-hidden-toggle',
                'aria-expanded': hiddenPopOpen ? 'true' : 'false',
                onClick: () => setHiddenPopOpen(o => !o),
              },
                h('span', { style: { display: 'flex' } }, iconEyeOff(13)),
                h('span', { className: 'mp-nav-label' }, tr('picker.hiddenProviders')),
                h('span', { className: 'mp-count' }, counts.hiddenGroups.length),
              ),
            ),
          ),
          h('section', { className: 'mp-main' },
            h('div', { className: 'mp-subbar' },
              h('div', { className: 'mp-scope-title' },
                h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, subTitle),
                h('span', { className: 'mp-scope-sub' }, subInfo),
              ),
              h('div', { className: 'mp-subbar-right' },
                trimmedQuery && scope.startsWith('prov:')
                  ? h('label', { className: 'mp-scope-check' },
                      h('input', {
                        type: 'checkbox',
                        checked: searchInCurrentProvider,
                        onChange: (e) => { setSearchInCurrentProvider(e.target.checked); setHighlightedKey(null) },
                      }),
                      tr('picker.onlyCurrentProvider'),
                    )
                  : null,
              ),
            ),
            ...banners,
            h('div', { ref: listRef, className: 'mp-list', role: 'listbox', 'aria-label': tr('picker.dialogTitle') }, listContent),
          ),
        ),
        // Footer
        h('div', { className: 'mp-footer' },
          h('span', { className: 'mp-footer-cur' }, footerCur),
          h('span', { className: 'mp-keys' },
            h('span', null, h('kbd', null, '↑↓'), tr('picker.keyMove')),
            h('span', null, h('kbd', null, '↵'), tr('picker.keySelect')),
            h('span', null, h('kbd', null, 'Ctrl'), '+', h('kbd', null, 'D'), tr('picker.keyStar')),
            h('span', null, h('kbd', null, 'Esc'), tr('picker.keyClose')),
          ),
        ),
      ),
    ),
  )

  return h(React.Fragment, null,
    triggerNode,
    Portal ? h(Portal, null, modal) : modal,
  )
}
