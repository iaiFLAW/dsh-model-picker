// React view for dsh-model-picker. Expects `h`, `React`, and logic/locales symbols
// defined above it in the generated client.js bundle.

const h = React.createElement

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
function iconChevron(open) {
  return h('span', { className: `mp-trigger-chevron${open ? ' open' : ''}`, 'aria-hidden': 'true' },
    svgIcon({ size: 12, strokeWidth: 2 }, h('path', { key: 'p', d: 'm6 9 6 6 6-6' })))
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

/** Cross-instance preference sync within one browser tab. */
const prefListeners = new Set()
function readSharedPrefs() {
  try { return loadPrefs(window.localStorage) } catch { return defaultPrefs() }
}
function commitSharedPrefs(next) {
  const clean = sanitizePrefs(next)
  try { savePrefs(window.localStorage, clean) } catch { /* ignore */ }
  for (const fn of prefListeners) fn(clean)
}

/** Short global toast on document.body after the panel closes. */
let bodyToastTimer = null
let bodyToastEl = null
function showBodyToast(text) {
  try {
    if (!bodyToastEl || !document.body.contains(bodyToastEl)) {
      bodyToastEl = document.createElement('div')
      bodyToastEl.className = 'mp-body-toast'
      bodyToastEl.setAttribute('role', 'status')
      document.body.appendChild(bodyToastEl)
    }
    bodyToastEl.textContent = text
    bodyToastEl.style.opacity = '1'
    clearTimeout(bodyToastTimer)
    bodyToastTimer = setTimeout(() => {
      if (bodyToastEl) bodyToastEl.style.opacity = '0'
    }, 1800)
  } catch { /* non-DOM environment */ }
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
    fn => directory.subscribe(fn),
    () => directory.getSnapshot(),
  )
  const Portal = typeof useDocumentPortal === 'function' ? useDocumentPortal() : null
  const groups = Array.isArray(state.groups) ? state.groups : []
  const current = state.current
  const busy = state.pending != null

  const [open, setOpen] = React.useState(false)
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
  const [flash, setFlash] = React.useState(null)
  const [toast, setToast] = React.useState(null)

  const triggerRef = React.useRef(null)
  const modalRef = React.useRef(null)
  const searchRef = React.useRef(null)
  const listRef = React.useRef(null)
  const scrollNextRef = React.useRef(false)
  const toastTimerRef = React.useRef(null)
  const flashTimerRef = React.useRef(null)
  const attemptRef = React.useRef(null)

  const isPending = busy || localBusy

  React.useEffect(() => {
    const onPrefs = next => setPrefs(next)
    prefListeners.add(onPrefs)
    return () => { prefListeners.delete(onPrefs) }
  }, [])

  React.useEffect(() => () => {
    clearTimeout(toastTimerRef.current)
    clearTimeout(flashTimerRef.current)
  }, [])

  const loadRef = React.useRef(load)
  loadRef.current = load
  React.useEffect(() => {
    if (!open || !loadRef.current) return
    try { loadRef.current() } catch { /* ignore */ }
  }, [open])

  const showToast = React.useCallback((text) => {
    clearTimeout(toastTimerRef.current)
    setToast(text)
    toastTimerRef.current = setTimeout(() => setToast(null), 1800)
  }, [])

  const closeModal = React.useCallback(() => {
    setOpen(false)
    setHiddenPopOpen(false)
    setErrorMsg(null)
    requestAnimationFrame(() => {
      try { triggerRef.current?.focus() } catch { /* ignore */ }
    })
  }, [])

  const openModal = React.useCallback(() => {
    if (locked || available === false || isPending) return
    setErrorMsg(null)
    setHiddenPopOpen(false)
    setHighlightedKey(null)
    setOpen(true)
    requestAnimationFrame(() => {
      try { searchRef.current?.focus() } catch { /* ignore */ }
    })
  }, [locked, available, isPending])

  const applyPrefs = React.useCallback((next) => {
    commitSharedPrefs(next)
  }, [])

  const isHiddenProvider = React.useCallback(id => prefs.hiddenProviders.includes(id), [prefs.hiddenProviders])

  const doHideProvider = React.useCallback((pid) => {
    applyPrefs(hideProvider(prefs, pid))
    if (scope === `prov:${pid}`) setScope('all')
    setHiddenPopOpen(false)
    showToast(tr('picker.providerHiddenToast'))
  }, [applyPrefs, prefs, scope, showToast, tr])

  const doRestoreProvider = React.useCallback((pid) => {
    applyPrefs(restoreProvider(prefs, pid))
  }, [applyPrefs, prefs])

  const doToggleFav = React.useCallback((key) => {
    applyPrefs(toggleFavorite(prefs, key))
  }, [applyPrefs, prefs])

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

  // Current model trigger label & effort label.
  const currentEntry = current ? index.modelMap.get(modelKey(current.provider, current.model)) : null
  const currentGroupName = currentEntry?.group.name || current?.provider || ''
  const currentModelName = currentEntry
    ? (currentEntry.model.name || currentEntry.model.id)
    : (current?.model || tr('picker.allModels'))

  let triggerEffortLabel = ''
  if (currentEntry?.model.reasoning && Array.isArray(currentEntry.model.reasoning.efforts)) {
    const effId = current.reasoningEffort || currentEntry.model.reasoning.defaultEffort
    const found = effId ? currentEntry.model.reasoning.efforts.find(e => e.id === effId) : null
    if (found) triggerEffortLabel = found.name || effortShortLabel(effId)
    else if (current.reasoningEffort) triggerEffortLabel = current.reasoningEffort
    else if (state.retainedEffort) triggerEffortLabel = state.retainedEffort
  }

  const attemptSelect = React.useCallback((provider, modelId, effortOverride) => {
    if (locked || isPending || available === false || typeof select !== 'function') return
    const key = modelKey(provider, modelId)
    const entry = index.modelMap.get(key)
    const model = entry?.model
    const sameModel = current?.provider === provider && current?.model === modelId
    const offered = offeredEfforts(model, provider)
    let eff = effortOverride
    if (eff !== undefined && !offered.some(e => e.id === eff)) eff = undefined
    if (eff === undefined && !sameModel) {
      eff = defaultEffortFor(model, key, prefs, entry?.recentEffort)
    }
    if (eff === undefined && sameModel && current?.reasoningEffort) {
      eff = current.reasoningEffort
    }

    const selection = { provider, model: modelId }
    if (eff) selection.reasoningEffort = eff

    attemptRef.current = { provider, model: modelId, effort: eff }
    setLocalBusy(true)
    setErrorMsg(null)

    Promise.resolve()
      .then(() => select(selection))
      .then((res) => {
        setLocalBusy(false)
        // directory.select resolves with { ok: false } or undefined on store error in some versions.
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

        applyPrefs(recordRecent(prefs, key, eff))
        const effObj = offered.find(e => e.id === eff)
        if (sameModel) {
          if (eff) {
            setFlash({ key, effort: eff })
            clearTimeout(flashTimerRef.current)
            flashTimerRef.current = setTimeout(() => setFlash(null), 900)
            showToast(tr('picker.effortChangedToast', { effort: effortFullLabel(eff, effObj) }))
          } else {
            closeModal()
          }
          return
        }
        closeModal()
        const label = model ? (model.name || model.id) : modelId
        showBodyToast(tr('picker.modelEnabledToast', { model: label }))
      })
      .catch((err) => {
        setLocalBusy(false)
        const raw = err && err.message ? String(err.message) : String(err || 'select failed')
        const friendly = /writer-held|occupied/i.test(raw) ? tr('picker.errorOccupied') : raw
        setErrorMsg(tr('picker.errorPrefix', { msg: friendly }))
        setShakeSeq(s => s + 1)
      })
  }, [locked, isPending, available, select, index, current, prefs, applyPrefs, closeModal, directory, showToast, tr, effortFullLabel])

  // Scroll highlighted row into view when requested by keyboard navigation.
  React.useEffect(() => {
    if (!open || !scrollNextRef.current || !listRef.current) return
    scrollNextRef.current = false
    const node = listRef.current.querySelector(`[data-key="${CSS.escape(effectiveHighlighted || '')}"]`)
    if (node) node.scrollIntoView({ block: 'nearest' })
  }, [open, effectiveHighlighted, visible.length])

  const onModalKeyDown = React.useCallback((e) => {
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
      attemptSelect(item.group.id, item.model.id, undefined)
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
  }, [hiddenPopOpen, closeModal, visible, effectiveHighlighted, current, attemptSelect, doToggleFav])

  // Lock body scroll while open to prevent background bleed on small viewports.
  React.useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  // Global Escape listener so Esc always closes the dialog directly.
  React.useEffect(() => {
    if (!open) return
    const onKey = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      if (hiddenPopOpen) { setHiddenPopOpen(false); return }
      closeModal()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [open, hiddenPopOpen, closeModal])

  // ---------- Render trigger ----------
  const triggerDisabled = locked || available === false || isPending
  const triggerTitle = !available
    ? tr('picker.unavailable')
    : locked
      ? tr('picker.locked')
      : `${currentGroupName ? currentGroupName + ' / ' : ''}${currentModelName}${triggerEffortLabel ? ' · ' + triggerEffortLabel : ''}`

  const triggerNode = h('div', {
    style: { minWidth: 0, position: 'relative' },
    onMouseDown: (e) => {
      if (e.target.closest('button') == null) e.preventDefault()
    },
  },
    h('style', { 'data-model-picker-sheet': '' }, MODEL_PICKER_CSS),
    h('button', {
      ref: triggerRef,
      type: 'button',
      className: 'mp-trigger',
      'data-model-picker-trigger': '',
      'aria-label': tr('picker.open') + ': ' + triggerTitle,
      'aria-haspopup': 'dialog',
      'aria-expanded': open,
      'aria-busy': isPending ? 'true' : undefined,
      title: triggerTitle,
      disabled: triggerDisabled,
      onClick: () => { if (open) closeModal(); else openModal() },
    },
      h('span', { className: 'mp-trigger-icon', 'aria-hidden': 'true' }, iconSparkleOutline()),
      h('span', { className: 'mp-trigger-label' }, currentModelName),
      triggerEffortLabel
        ? h('span', { className: 'mp-trigger-effort' }, triggerEffortLabel)
        : null,
      isPending
        ? h('span', { className: 'mp-busy-dot', 'aria-hidden': 'true' })
        : null,
      iconChevron(open),
    ),
  )

  if (!open) return triggerNode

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
            onClick: () => applyPrefs({ ...prefs, hiddenProviders: [] }),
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
              if (a) attemptSelect(a.provider, a.model, a.effort)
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

  // ---------- Model rows ----------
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
      const isItemPending = isPending && state.pending?.provider === group.id && state.pending?.model === model.id
      const effId = isCur
        ? (current.reasoningEffort || model.reasoning?.defaultEffort)
        : defaultEffortFor(model, key, prefs, item.recentEffort)
      const offered = offeredEfforts(model, group.id)
      const badgeText = model.badge
        ? (typeof model.badge === 'string' ? model.badge : (resolveText ? resolveText(model.badge.text) : model.badge.text))
        : null

      const effortControl = offered.length > 0
        ? h('div', {
            className: 'mp-efforts',
            role: 'group',
            'aria-label': tr('picker.effortGroup'),
            onClick: e => e.stopPropagation(),
          }, offered.map((e) => {
            const isSel = isCur && effId === e.id
            const isFlash = flash && flash.key === key && flash.effort === e.id
            const fullName = effortFullLabel(e.id, e)
            return h('button', {
              key: e.id,
              type: 'button',
              className: `mp-effort-pill${isSel ? ' current' : ''}${isFlash ? ' just-set' : ''}`,
              title: `${fullName}${isCur ? tr('picker.effortCurrentHint') : tr('picker.effortOtherHint')}`,
              disabled: isPending,
              'data-effort': e.id,
              onClick: (ev) => {
                ev.stopPropagation()
                setHighlightedKey(key)
                attemptSelect(group.id, model.id, e.id)
              },
            }, effortShortLabel(e.id))
          }))
        : h('span', { className: 'mp-no-effort' }, isItemPending || (isPending && state.pending?.model === model.id) ? tr('picker.switching') : '')

      return h('div', {
        key,
        className: `mp-row${isAct ? ' active' : ''}${isCur ? ' current' : ''}`,
        role: 'option',
        'aria-selected': isCur ? 'true' : 'false',
        'data-key': key,
        'data-idx': idx,
        onMouseEnter: () => { if (highlightedKey !== key) setHighlightedKey(key) },
        onClick: () => {
          setHighlightedKey(key)
          if (isCur) { closeModal(); return }
          attemptSelect(group.id, model.id, undefined)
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
        effortControl,
      )
    })
  }

  // Footer current effort full name.
  const curOffered = currentEntry ? offeredEfforts(currentEntry.model, currentEntry.group.id) : []
  const curEffId = currentEntry?.model.reasoning
    ? (current.reasoningEffort || currentEntry.model.reasoning.defaultEffort)
    : null
  const curEffObj = curOffered.find(e => e.id === curEffId)
  const curEffName = curEffId ? effortFullLabel(curEffId, curEffObj) : ''
  const footerCur = tr('picker.footerCurrent', {
    group: currentGroupName || (current?.provider || '—'),
    model: currentModelName,
    effort: curEffName ? ` · ${curEffName}` : '',
  })

  const modal = h('div', {
    className: 'mp-overlay',
    onMouseDown: (e) => { if (e.target === e.currentTarget) closeModal() },
    onKeyDown: onModalKeyDown,
  },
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
      toast ? h('div', { className: 'mp-toast', role: 'status' }, toast) : null,
    ),
  )

  return h(React.Fragment, null,
    triggerNode,
    Portal ? h(Portal, null, modal) : modal,
  )
}

// Body toast styles appended to the sheet string at module init.
MODEL_PICKER_CSS += `
.mp-body-toast {
  position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%);
  z-index: 2000; pointer-events: none; font-size: 12px; padding: 7px 14px;
  border-radius: 9px; background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-base);
  box-shadow: var(--dsw-elevation-prominent); transition: opacity .25s ease;
}
`
