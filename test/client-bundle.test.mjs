/**
 * Bundle smoke & behavior tests without external dependencies.
 * Loads client.js inside node:vm with a controllable React hook harness and
 * deterministic timers.
 *
 * Covers:
 *  - slot registration (priority -1, locale, no children)
 *  - unified "Model · Effort" capsule with two click zones (left model, right effort)
 *  - model modal only switches models (no interactive effort pills inside)
 *  - model modal enter/exit animation states (closing class stays mounted until exit timer)
 *  - effort rail switches inline with open/close animation states and never opens modal
 *  - effort failure renders inline alert, reverts, and never uses removed black toasts
 *  - model switch failure keeps modal open with error banner and shake
 *  - DeepSeek official hides off effort option
 *  - generated CSS: provider hover/focus hide without overlap, combo pill + motion keyframes
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const clientSource = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

function createReactHarness() {
  const instances = new Map()
  let active = null

  function useSlot(init) {
    const i = active.cursor++
    if (!(i in active.slots)) active.slots[i] = { value: typeof init === 'function' ? init() : init }
    return active.slots[i]
  }

  const React = {
    createElement: (type, props, ...children) => ({
      type,
      props: { ...(props || {}), children: children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false) },
    }),
    Fragment: 'Fragment',
    useState(init) {
      const s = useSlot(init)
      return [s.value, next => { s.value = typeof next === 'function' ? next(s.value) : next }]
    },
    useRef(init) {
      const s = useSlot(() => ({ current: init }))
      return s.value
    },
    useMemo(fn, deps) {
      const s = useSlot(() => ({ hasValue: false }))
      const prevDeps = s.deps
      if (!s.value || !deps || (prevDeps && deps.some((d, k) => !Object.is(d, prevDeps[k]))) || prevDeps?.length !== deps?.length) {
        s.value = fn()
      }
      s.deps = deps
      return s.value
    },
    useCallback(fn, deps) {
      return React.useMemo(() => fn, deps)
    },
    useEffect(fn, deps) {
      const s = useSlot(() => ({ ran: false }))
      const prevDeps = s.deps
      const changed = !s.ran || !deps || prevDeps?.length !== deps.length || deps.some((d, k) => !Object.is(d, prevDeps[k]))
      if (changed) {
        s.ran = true
        s.deps = deps
        active.pending.push(() => {
          if (typeof s.cleanup === 'function') s.cleanup()
          const c = fn()
          s.cleanup = typeof c === 'function' ? c : undefined
        })
      }
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      React.useEffect(() => {
        const unsubscribe = subscribe(() => {})
        return typeof unsubscribe === 'function' ? unsubscribe : undefined
      }, [subscribe])
      return getSnapshot()
    },
  }

  function getInstance(key) {
    if (!instances.has(key)) instances.set(key, { key, slots: [], pending: [] })
    return instances.get(key)
  }

  function renderInstance(key, fn) {
    const inst = getInstance(key)
    active = inst
    inst.cursor = 0
    inst.pending = []
    const tree = fn()
    active = null
    return { inst, tree }
  }

  function commit(rendered) {
    for (const { inst } of rendered) {
      const tasks = inst.pending
      inst.pending = []
      for (const task of tasks) task()
    }
  }

  return {
    React,
    render(fn, key = 'default') {
      const rendered = renderInstance(key, fn)
      commit([rendered])
      return rendered.tree
    },
    renderAll(entries) {
      const rendered = entries.map(({ key, fn }) => renderInstance(key, fn))
      commit(rendered)
      return rendered.map(r => r.tree)
    },
    unmount(key = 'default') {
      const inst = instances.get(key)
      if (!inst) return
      for (const s of inst.slots) {
        if (typeof s.cleanup === 'function') s.cleanup()
      }
      instances.delete(key)
    },
  }
}

function walk(node, visit) {
  if (node == null || typeof node !== 'object') return
  visit(node)
  for (const c of node.props?.children || []) walk(c, visit)
}

function findAll(rootNode, pred) {
  const out = []
  walk(rootNode, n => { if (pred(n)) out.push(n) })
  return out
}

function textOf(node) {
  return [].concat(node?.props?.children || []).flat(Infinity).join('')
}

function textContent(node) {
  if (node == null || node === false || node === true) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textContent).join('')
  if (node.props?.children) return textContent(node.props.children)
  return ''
}

function fakeStorage() {
  const map = new Map()
  return { getItem: k => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)) }
}

function setupBundle(options = {}) {
  const harness = createReactHarness()
  const React = harness.React
  const snap = {
    status: 'ready',
    current: options.current ? { ...options.current } : { provider: 'kimi', model: 'kimi-k3', reasoningEffort: 'high' },
    routable: true,
    groups: [
      { id: 'kimi', name: 'Kimi', models: [{ id: 'kimi-k3', name: 'Kimi K3', reasoning: { defaultEffort: 'high', efforts: [{ id: 'low' }, { id: 'high' }, { id: 'max' }] } }] },
      { id: 'openai', name: 'OpenAI', models: [{ id: 'gpt-5.4', name: 'GPT-5.4', reasoning: { defaultEffort: 'high', efforts: [{ id: 'low' }, { id: 'high' }] } }] },
      { id: 'deepseek-official', name: 'DeepSeek', models: [{ id: 'deepseek-chat', name: 'DeepSeek V3.2', reasoning: { defaultEffort: 'high', efforts: [{ id: 'off' }, { id: 'high' }] } }] },
    ],
    pending: null,
    error: null,
    failures: [],
  }
  const selectCalls = []
  let failNext = false
  let selectImpl = (sel) => {
    if (failNext) {
      failNext = false
      return Promise.resolve({ ok: false, error: { code: 'writer-held', message: 'session/writer-held' } })
    }
    snap.current = { provider: sel.provider, model: sel.model, reasoningEffort: sel.reasoningEffort }
    return Promise.resolve({ ok: true })
  }
  const directorySelect = (sel) => {
    selectCalls.push(sel)
    return selectImpl(sel)
  }
  const defaultDirectory = {
    store: { subscribe: () => () => {}, getSnapshot: () => snap },
    load: () => Promise.resolve(snap),
    select: (sel) => directorySelect(sel),
  }
  const customDirectory = options.directory
  let directoryFactory = options.directoryFor
  if (!directoryFactory) directoryFactory = () => customDirectory || defaultDirectory
  const defaultModelDirectories = { directoryFor: directoryFactory }
  const modelDirectories = options.modelDirectories !== undefined ? options.modelDirectories : defaultModelDirectories

  let sessions = options.sessions
  if (sessions === undefined) {
    sessions = { subagentAddress: options.subagentAddress || (() => options.address ?? undefined) }
  }

  let component = null
  let slotOptions = null
  let registerCount = 0
  const dicts = []
  const storage = fakeStorage()
  const windowListeners = new Map()
  const windowObject = {
    __ModuleLoader__: { load: mod => { sandbox.__mod = mod } },
    localStorage: storage,
    innerWidth: options.innerWidth ?? 1440,
    addEventListener(type, fn) {
      if (!windowListeners.has(type)) windowListeners.set(type, [])
      windowListeners.get(type).push(fn)
    },
    removeEventListener(type, fn) {
      const list = windowListeners.get(type)
      if (list) windowListeners.set(type, list.filter(f => f !== fn))
    },
  }
  const dispatchWindow = (type, event) => {
    for (const fn of [...(windowListeners.get(type) || [])]) fn(event)
  }
  let timerSeq = 0
  const timers = new Map()
  const sandbox = {
    React,
    window: windowObject,
    document: {
      body: { style: {}, appendChild() {}, contains: () => true },
      createElement: () => ({ style: {}, setAttribute() {} }),
      addEventListener() {},
      removeEventListener() {},
    },
    requestAnimationFrame: fn => fn(),
    cancelAnimationFrame: () => {},
    setTimeout: (fn, ms) => { const id = ++timerSeq; timers.set(id, { fn, ms: Number(ms) || 0 }); return id },
    clearTimeout: id => { timers.delete(id) },
    CSS: { escape: s => String(s) },
  }
  vm.runInNewContext(clientSource, sandbox, { filename: 'client.js' })
  assert.equal(sandbox.__mod.id, packageJson.name)

  const locale = {
    register: (ns, d) => { dicts.push({ ns, d }); return () => {} },
    resolveText: options.localeResolveText || (v => String(v || '')),
  }
  const slots = {
    inject: (name, fn) => { assert.equal(name, 'conversation.input.model'); fn() },
    register: (opts, c) => { registerCount++; slotOptions = opts; component = c },
  }
  const provided = { slots, locale, modelDirectories, sessions }
  const injectCalls = []
  const ctx = {
    effect: fn => fn(),
    locale,
    slots: provided.slots,
    sessions: provided.sessions,
    modelDirectories: provided.modelDirectories,
    get: name => (Object.prototype.hasOwnProperty.call(provided, name) ? provided[name] : undefined),
  }
  const installInject = options.inject !== false
  if (installInject) {
    ctx.inject = (deps, cb) => {
      injectCalls.push([...deps])
      if (deps.every(dep => provided[dep] !== null && provided[dep] !== undefined)) return cb(ctx)
      return undefined
    }
  }
  const plugin = sandbox.__mod.factory(() => React)
  plugin.apply(ctx)

  const zh = dicts[0]?.d.zh || {}
  const t = key => zh[key] || key
  let injected = null
  if (slotOptions) injected = slotOptions.inject('session-1')
  const props = injected ? { ...injected, t, useDocumentPortal: null, locked: Boolean(options.locked) } : null

  const flushTimers = () => {
    let ran = 0
    while (timers.size > 0) {
      const next = [...timers.entries()].sort((a, b) => a[1].ms - b[1].ms)[0]
      if (!next) break
      const [id, task] = next
      if (!timers.has(id)) continue
      timers.delete(id)
      task.fn()
      ran++
      if (ran > 100) throw new Error('timer flush loop exceeded')
    }
    return ran
  }

  return {
    harness, React, plugin, component, slotOptions, injected, injectedFor: id => slotOptions?.inject(id), props, snap, selectCalls, storage, sandbox, timers,
    registerCount, injectCalls, provided, windowListeners, dispatchWindow,
    render: () => (slotOptions ? harness.render(() => component(props)) : null),
    renderInstances: entries => (slotOptions
      ? harness.renderAll(entries.map(e => ({
          key: e.key,
          fn: () => component({ ...props, ...(e.props || {}) }),
        })))
      : []),
    unmount: (key = 'default') => harness.unmount(key),
    setFailNext: () => { failNext = true },
    setSelectImpl: fn => { selectImpl = typeof fn === 'function' ? fn : (sel) => {
      snap.current = { provider: sel.provider, model: sel.model, reasoningEffort: sel.reasoningEffort }
      return Promise.resolve({ ok: true })
    } },
    flushTimers,
  }
}

const isModelModal = n => n.props?.['data-model-picker-modal'] !== undefined
const isModalFrame = n => n.props?.['data-model-picker-modal-frame'] !== undefined
const isOverlay = n => n.props?.['data-model-picker-overlay'] !== undefined
const isEffortTrigger = n => n.props?.['data-model-picker-effort-trigger'] !== undefined
const isEffortPopover = n => n.props?.['data-model-picker-effort-pop'] !== undefined
const isModelTrigger = n => n.props?.['data-model-picker-trigger'] !== undefined
const isCombo = n => n.props?.['data-model-picker-combo'] !== undefined
const effortCapsuleText = tree => textOf(findAll(tree, n => n.props?.className === 'mp-combo-effort-label')[0])
const STORAGE_KEY = 'dsh-model-picker:prefs:v1'
const tick = () => new Promise(resolve => setImmediate(resolve))

function storedPrefs(env) {
  const raw = env.storage.getItem(STORAGE_KEY)
  return raw ? JSON.parse(raw) : { favorites: [], recents: [], hiddenProviders: [], lastEffortByModel: {} }
}

function openModelModal(env, key = 'default') {
  const tree = key === 'default' ? env.render() : env.renderInstances([{ key }])[0]
  findAll(tree, isModelTrigger)[0].props.onClick()
  return key === 'default' ? env.render() : env.renderInstances([{ key }])[0]
}

function toggleFavoriteFromModal(env, tree) {
  const overlay = findAll(tree, isOverlay)[0]
  overlay.props.onKeyDown({ key: 'd', ctrlKey: true, preventDefault() {}, stopPropagation() {} })
}

function hideProviderFromModal(tree, labelPart) {
  const button = findAll(tree, n =>
    n.props?.className === 'mp-prov-hide'
    && String(n.props?.['aria-label'] || '').includes(labelPart))[0]
  assert.ok(button, `hide button for ${labelPart} exists`)
  button.props.onClick({ stopPropagation() {} })
}

test('client.js registers priority -1 in conversation.input.model with NS locale and no children', () => {
  const env = setupBundle()
  assert.equal(env.slotOptions.name, 'conversation.input.model')
  assert.equal(env.slotOptions.priority, -1)
  assert.equal(env.slotOptions.locale, 'dsh-model-picker')
  assert.equal(env.slotOptions.children, undefined)
  assert.deepEqual([...env.plugin.inject], ['slots', 'locale', 'sessions'])
  assert.equal(env.injected.available, true)
  assert.equal(typeof env.slotOptions.inject, 'function')
  assert.equal(env.slotOptions.inject.length, 1, 'session-scoped inject(sessionId)')
  assert.deepEqual(Object.keys(env.injected).sort(), ['available', 'directory', 'load', 'resolveText', 'select'])
  assert.equal(typeof env.injected.directory.subscribe, 'function')
  assert.equal(typeof env.injected.directory.getSnapshot, 'function')
  assert.equal(typeof env.injected.load, 'function')
  assert.equal(typeof env.injected.resolveText, 'function')
  assert.equal(typeof env.injected.select, 'function')
  assert.equal(env.storage.getItem('dsh-model-picker:prefs:v1'), null)
})

test('browser bundle registers under package.json.name (DSH ModuleLoader identity), never the legacy unscoped id', () => {
  const ids = [...clientSource.matchAll(/window\.__ModuleLoader__\.load\(\{\s*id:\s*(['"])(.*?)\1/g)].map(match => match[2])
  assert.equal(ids.length, 1, 'exactly one ModuleLoader registration in client.js')
  assert.equal(ids[0], packageJson.name, 'ModuleLoader id must equal the resolved scoped package name')
  assert.equal(ids[0], '@iaiflaw/dsh-model-picker')
  assert.notEqual(ids[0], 'dsh-model-picker', 'legacy v0.1.1 unscoped id would be rejected by DSH client loader')
  // The module identity is distinct from the locale namespace and Host entry name.
  assert.match(clientSource, /const NS = "dsh-model-picker"/)
  // Verify the factory still loads through the same identity the host uses.
  const env = setupBundle()
  assert.equal(env.injected.available, true)
  assert.equal(env.slotOptions.name, 'conversation.input.model')
  assert.equal(env.slotOptions.priority, -1)
})

test('unified capsule: one pill with model and effort zones; model zone opens only model modal', () => {
  const env = setupBundle()
  let tree = env.render()
  const combo = findAll(tree, isCombo)[0]
  const modelBtn = findAll(tree, isModelTrigger)[0]
  const effortBtn = findAll(tree, isEffortTrigger)[0]
  assert.ok(combo && modelBtn && effortBtn, 'single combo contains both controls')
  assert.equal(findAll(tree, isCombo).length, 1)
  assert.deepEqual(combo.props.children.filter(Boolean).map(n => n.props?.className), ['mp-combo-model', 'mp-combo-sep', 'mp-combo-effort'])
  assert.equal(textOf(findAll(tree, n => n.props?.className === 'mp-combo-sep')[0]), '·')
  assert.equal(effortCapsuleText(tree), 'High')
  assert.equal(findAll(modelBtn, n => n.props?.className === 'mp-combo-model-label')[0].props.children.join(''), 'Kimi K3')
  // Model trigger aria label contains only provider/model, never the effort label.
  assert.equal(modelBtn.props['aria-label'].includes('High'), false)
  assert.equal(modelBtn.props['aria-haspopup'], 'dialog')
  assert.equal(effortBtn.props['aria-haspopup'], 'listbox')

  modelBtn.props.onClick()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 1)
  assert.equal(findAll(tree, isModalFrame).length, 1, 'animated modal frame wrapper exists')
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), false)
  assert.equal(findAll(tree, isEffortPopover).length, 0)
  // Model modal rows contain no interactive effort handlers; only static reasoning capability tags.
  assert.equal(findAll(tree, n => n.props?.['data-effort'] !== undefined).length, 0)
  assert.equal(findAll(tree, n => n.props?.className === 'mp-reason-tag').length, 3)
  // Unified capsule rotates its chevron as the single open indicator.
  assert.equal(findAll(tree, isCombo)[0].props.className.includes('open'), true)
})

test('non-continuable subagent session disables both zones of the capsule', () => {
  const env = setupBundle({ address: { mode: 'spawn' } })
  assert.equal(env.injected.available, false)
  const tree = env.render()
  assert.equal(findAll(tree, isModelTrigger)[0].props.disabled, true)
  assert.equal(findAll(tree, isEffortTrigger)[0].props.disabled, true)
  findAll(tree, isModelTrigger)[0].props.onClick()
  findAll(tree, isEffortTrigger)[0].props.onClick()
  const stillClosed = env.render()
  assert.equal(findAll(stillClosed, isModelModal).length, 0)
  assert.equal(findAll(stillClosed, isEffortPopover).length, 0)
})

test('model modal: Ctrl+D favorite, search, switch with closing animation, failure banner', async () => {
  const env = setupBundle()
  let tree = env.render()
  findAll(tree, isModelTrigger)[0].props.onClick()
  tree = env.render()
  assert.ok(findAll(tree, isModelModal)[0])
  assert.ok(findAll(tree, n => n.type === 'input' && n.props?.className === 'mp-search-input')[0])

  // Ctrl+D favorites currently highlighted (first row = current model kimi::kimi-k3)
  const overlay = findAll(tree, isOverlay)[0]
  overlay.props.onKeyDown({ key: 'd', ctrlKey: true, preventDefault() {}, stopPropagation() {} })
  tree = env.render()
  const savedPrefs = JSON.parse(env.storage.getItem('dsh-model-picker:prefs:v1'))
  assert.deepEqual(savedPrefs.favorites, ['kimi::kimi-k3'])

  // Search GPT -> 1 result -> click row switches model; modal enters closing animation state before unmount.
  const input = findAll(tree, n => n.type === 'input' && n.props?.className === 'mp-search-input')[0]
  input.props.onChange({ target: { value: 'gpt' } })
  tree = env.render()
  const rows = findAll(tree, n => typeof n.props?.className === 'string' && n.props.className.startsWith('mp-row'))
  assert.equal(rows.length, 1)
  rows[0].props.onClick()
  await new Promise(r => setImmediate(r))
  assert.equal(env.selectCalls.at(-1).provider, 'openai')
  assert.equal(env.selectCalls.at(-1).model, 'gpt-5.4')
  assert.equal(env.selectCalls.at(-1).reasoningEffort, 'high')
  tree = env.render()
  // Modal is still mounted for its smooth exit transition, with the closing class applied.
  assert.equal(findAll(tree, isModelModal).length, 1)
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), true)
  // Allow exit timer to finish -> modal unmounts; capsule labels updated.
  env.flushTimers()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 0, 'closes modal after switching model')
  assert.equal(env.snap.current.provider, 'openai')
  assert.equal(env.snap.current.model, 'gpt-5.4')
  assert.equal(findAll(tree, isModelTrigger)[0].props['aria-label'].includes('GPT-5.4'), true)
  assert.equal(effortCapsuleText(tree), 'High')
  // Modal query resets on next open.
  findAll(tree, isModelTrigger)[0].props.onClick()
  tree = env.render()
  assert.equal(findAll(tree, n => n.type === 'input' && n.props?.className === 'mp-search-input')[0].props.value, '')
  assert.equal(findAll(tree, n => n.props?.['data-key'] === 'kimi::kimi-k3').length, 1)

  // Switch model failure keeps modal open (not closing) with role=alert banner.
  env.setFailNext()
  findAll(tree, n => n.props?.['data-key'] === 'kimi::kimi-k3')[0].props.onClick()
  await new Promise(r => setImmediate(r))
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 1)
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), false)
  assert.equal(findAll(tree, n => n.props?.role === 'alert').length, 1)
  assert.equal(env.snap.current.provider, 'openai', 'failed switch does not mutate current model')
})

test('effort zone opens floating rail without modal and animates closed after success', async () => {
  const env = setupBundle()
  let tree = env.render()
  const effortBtn = findAll(tree, isEffortTrigger)[0]
  assert.equal(textOf(findAll(tree, n => n.props?.className === 'mp-combo-effort-label')[0]), 'High')
  effortBtn.props.onClick()
  tree = env.render()
  const pop = findAll(tree, isEffortPopover)[0]
  assert.ok(pop, 'inline effort capsule rail opens')
  assert.equal(findAll(tree, isModelModal).length, 0, 'model modal stays closed')
  assert.equal(findAll(tree, isOverlay).length, 0, 'no full-screen backdrop')
  assert.equal(findAll(tree, isCombo)[0].props.className.includes('open'), true)

  const opts = findAll(pop, n => typeof n.props?.['data-effort'] === 'string')
  assert.deepEqual(opts.map(o => o.props['data-effort']), ['low', 'high', 'max'])
  assert.equal(opts.find(o => o.props['data-effort'] === 'high').props['aria-selected'], 'true')
  assert.equal(opts.find(o => o.props['data-effort'] === 'high').props.className.includes('current'), true)

  // Click Low -> selects current model with new effort; rail plays exit animation then unmounts.
  opts.find(o => o.props['data-effort'] === 'low').props.onClick()
  await new Promise(r => setImmediate(r))
  assert.deepEqual(JSON.parse(JSON.stringify(env.selectCalls.at(-1))), { provider: 'kimi', model: 'kimi-k3', reasoningEffort: 'low' })
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 0)
  assert.equal(findAll(tree, isEffortPopover).length, 1, 'rail still mounted during exit animation')
  assert.equal(findAll(tree, isEffortPopover)[0].props.className.includes('mp-effort-pop--closing'), true)
  env.flushTimers()
  tree = env.render()
  assert.equal(findAll(tree, isEffortPopover).length, 0, 'rail unmounted after exit animation')
  assert.equal(effortCapsuleText(tree), 'Low')
  assert.equal(findAll(tree, isCombo)[0].props.className.includes('open'), false)
  assert.equal(findAll(tree, n => n.props?.className === 'mp-combo-chevron')[0].props.className.includes('open'), false)
  const prefs = JSON.parse(env.storage.getItem('dsh-model-picker:prefs:v1'))
  assert.equal(prefs.recents[0].key, 'kimi::kimi-k3')
  assert.equal(prefs.recents[0].effort, 'low')
  assert.equal(prefs.lastEffortByModel['kimi::kimi-k3'], 'low')
})

test('effort failure shows inline alert, reverts, stays modal-free and toast-free; retry succeeds', async () => {
  const env = setupBundle()
  let tree = env.render()
  findAll(tree, isEffortTrigger)[0].props.onClick()
  tree = env.render()
  env.setFailNext()
  let opts = findAll(findAll(tree, isEffortPopover)[0], n => typeof n.props?.['data-effort'] === 'string')
  opts.find(o => o.props['data-effort'] === 'low').props.onClick()
  await new Promise(r => setImmediate(r))
  tree = env.render()
  const pop = findAll(tree, isEffortPopover)[0]
  assert.ok(pop, 'rail stays open to show error')
  assert.equal(pop.props.className.includes('mp-effort-pop--closing'), false)
  assert.equal(findAll(tree, isModelModal).length, 0, 'never opens model modal on effort failure')
  assert.equal(findAll(pop, n => n.props?.role === 'alert').length, 1)
  assert.equal(env.snap.current.reasoningEffort, 'high', 'current effort reverts on failure')
  assert.equal(effortCapsuleText(tree), 'High')
  assert.equal(findAll(tree, n => n.props?.className === 'mp-body-toast' || n.props?.className === 'mp-toast').length, 0)

  // Retry Low succeeds -> closing animation class appears, then timer removes rail.
  opts = findAll(pop, n => typeof n.props?.['data-effort'] === 'string')
  opts.find(o => o.props['data-effort'] === 'low').props.onClick()
  await new Promise(r => setImmediate(r))
  tree = env.render()
  assert.equal(findAll(tree, isEffortPopover)[0].props.className.includes('mp-effort-pop--closing'), true)
  env.flushTimers()
  tree = env.render()
  assert.equal(findAll(tree, isEffortPopover).length, 0)
  assert.equal(effortCapsuleText(tree), 'Low')
})

test('pressing Escape inside the effort rail triggers the same close animation', () => {
  const env = setupBundle()
  let tree = env.render()
  findAll(tree, isEffortTrigger)[0].props.onClick()
  tree = env.render()
  const pop = findAll(tree, isEffortPopover)[0]
  pop.props.onKeyDown({ key: 'Escape', preventDefault() {}, stopPropagation() {} })
  tree = env.render()
  assert.equal(findAll(tree, isEffortPopover)[0].props.className.includes('mp-effort-pop--closing'), true)
  env.flushTimers()
  tree = env.render()
  assert.equal(findAll(tree, isEffortPopover).length, 0)
  assert.equal(findAll(tree, isModelModal).length, 0)
})

test('DeepSeek official hides the off effort option on the effort rail', () => {
  const env = setupBundle({ current: { provider: 'deepseek-official', model: 'deepseek-chat', reasoningEffort: 'high' } })
  let tree = env.render()
  findAll(tree, isEffortTrigger)[0].props.onClick()
  tree = env.render()
  const pop = findAll(tree, isEffortPopover)[0]
  const opts = findAll(pop, n => typeof n.props?.['data-effort'] === 'string')
  assert.deepEqual(opts.map(o => o.props['data-effort']), ['high'])
})

test('models without reasoning efforts hide the effort zone and separator', () => {
  // Models without reasoning.efforts should not render the effort zone or separator.
  const env = setupBundle()
  env.snap.groups.push({ id: 'plain', name: 'Plain', models: [{ id: 'plain-1', name: 'Plain Model' }] })
  env.snap.current = { provider: 'plain', model: 'plain-1' }
  const tree = env.render()
  assert.equal(findAll(tree, isCombo).length, 1)
  assert.equal(findAll(tree, n => n.props?.className === 'mp-combo-model').length, 1)
  assert.equal(findAll(tree, isEffortTrigger).length, 0)
  assert.equal(findAll(tree, n => n.props?.className === 'mp-combo-sep').length, 0)
  assert.equal(findAll(tree, n => n.props?.className === 'mp-combo-chevron').length, 1)
})

test('concurrency: successful model switch merges prefs changed by another session while pending', async () => {
  const env = setupBundle()
  const pending = []
  env.setSelectImpl(sel => new Promise((resolve, reject) => pending.push({ sel, resolve, reject })))
  let [treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])

  findAll(treeA, isModelTrigger)[0].props.onClick()
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  findAll(treeA, n => n.props?.['data-key'] === 'openai::gpt-5.4')[0].props.onClick()
  await tick()
  assert.equal(pending.length, 1)
  assert.equal(pending[0].sel.reasoningEffort, 'high')
  assert.equal(env.snap.current.model, 'kimi-k3', 'selection is still in flight')

  // Session B changes preferences while session A's model select is unresolved.
  findAll(treeB, isModelTrigger)[0].props.onClick()
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  toggleFavoriteFromModal(env, treeB)
  hideProviderFromModal(treeB, 'DeepSeek')
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  let prefs = storedPrefs(env)
  assert.deepEqual(prefs.favorites, ['kimi::kimi-k3'])
  assert.deepEqual(prefs.hiddenProviders, ['deepseek-official'])

  // A's late success callback must apply recordRecent to the latest prefs,
  // not to the stale snapshot captured when the row was clicked.
  const p = pending[0]
  env.snap.current = { provider: p.sel.provider, model: p.sel.model, reasoningEffort: p.sel.reasoningEffort }
  p.resolve({ ok: true })
  await tick()
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  prefs = storedPrefs(env)
  assert.deepEqual(prefs.favorites, ['kimi::kimi-k3'], 'concurrent favorite survives late model success')
  assert.deepEqual(prefs.hiddenProviders, ['deepseek-official'], 'concurrent hidden provider survives late model success')
  assert.deepEqual(prefs.recents[0], { key: 'openai::gpt-5.4', effort: 'high' })
  assert.equal(prefs.lastEffortByModel['openai::gpt-5.4'], 'high')
  env.flushTimers()
  ;[treeA] = env.renderInstances([{ key: 'a' }])
  assert.equal(findAll(treeA, isModelModal).length, 0)
})

test('concurrency: successful effort switch merges prefs changed by another session while pending', async () => {
  const env = setupBundle()
  const pending = []
  env.setSelectImpl(sel => new Promise((resolve, reject) => pending.push({ sel, resolve, reject })))
  let [treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])

  findAll(treeA, isEffortTrigger)[0].props.onClick()
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  findAll(treeA, n => n.props?.['data-effort'] === 'low')[0].props.onClick()
  await tick()
  assert.equal(pending.length, 1)
  assert.equal(pending[0].sel.reasoningEffort, 'low')
  assert.equal(env.snap.current.reasoningEffort, 'high', 'effort is still in flight')

  findAll(treeB, isModelTrigger)[0].props.onClick()
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  toggleFavoriteFromModal(env, treeB)
  hideProviderFromModal(treeB, 'DeepSeek')
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  let prefs = storedPrefs(env)
  assert.deepEqual(prefs.favorites, ['kimi::kimi-k3'])
  assert.deepEqual(prefs.hiddenProviders, ['deepseek-official'])

  const p = pending[0]
  env.snap.current = { provider: p.sel.provider, model: p.sel.model, reasoningEffort: 'low' }
  p.resolve({ ok: true })
  await tick()
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  prefs = storedPrefs(env)
  assert.deepEqual(prefs.favorites, ['kimi::kimi-k3'], 'concurrent favorite survives late effort success')
  assert.deepEqual(prefs.hiddenProviders, ['deepseek-official'], 'concurrent hidden provider survives late effort success')
  assert.deepEqual(prefs.recents[0], { key: 'kimi::kimi-k3', effort: 'low' })
  assert.equal(prefs.lastEffortByModel['kimi::kimi-k3'], 'low')
  env.flushTimers()
  ;[treeA] = env.renderInstances([{ key: 'a' }])
  assert.equal(effortCapsuleText(treeA), 'Low')
  assert.equal(findAll(treeA, isEffortPopover).length, 0)
})

test('concurrency: in-flight lock ignores duplicate model attempt and recovers after rejection', async () => {
  const env = setupBundle()
  const pending = []
  env.setSelectImpl(sel => new Promise((resolve, reject) => pending.push({ sel, resolve, reject })))
  let tree = openModelModal(env)
  const row = findAll(tree, n => n.props?.['data-key'] === 'openai::gpt-5.4')[0]
  row.props.onClick()
  row.props.onClick()
  await tick()
  assert.equal(pending.length, 1, 'duplicate row click before re-render starts only one select')
  assert.equal(env.selectCalls.length, 1)

  pending[0].reject(new Error('network down'))
  await tick()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 1, 'failure keeps modal open for retry')
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), false)
  assert.equal(findAll(tree, isModelTrigger)[0].props['aria-busy'], undefined, 'busy state releases after rejection')
  assert.match(textContent(findAll(tree, n => n.props?.role === 'alert')[0]), /network down/i)
  assert.equal(env.snap.current.model, 'kimi-k3', 'failed switch leaves current model untouched')
  assert.deepEqual(storedPrefs(env).recents, [], 'failed switch writes no recent entry')

  findAll(tree, n => n.props?.className === 'mp-banner-retry')[0].props.onClick()
  await tick()
  assert.equal(pending.length, 2, 'retry starts a fresh selection')
  const retry = pending[1]
  env.snap.current = { provider: retry.sel.provider, model: retry.sel.model, reasoningEffort: retry.sel.reasoningEffort }
  retry.resolve({ ok: true })
  await tick()
  tree = env.render()
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), true)
  env.flushTimers()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 0)
  assert.equal(env.snap.current.model, 'gpt-5.4')
  assert.equal(storedPrefs(env).recents[0].key, 'openai::gpt-5.4')
  assert.equal(findAll(tree, n => n.props?.role === 'alert').length, 0)
})

test('concurrency: duplicate effort attempt before re-render starts only one select', async () => {
  const env = setupBundle()
  const pending = []
  env.setSelectImpl(sel => new Promise((resolve, reject) => pending.push({ sel, resolve, reject })))
  let tree = env.render()
  findAll(tree, isEffortTrigger)[0].props.onClick()
  tree = env.render()
  const low = findAll(tree, n => n.props?.['data-effort'] === 'low')[0]
  low.props.onClick()
  low.props.onClick()
  await tick()
  assert.equal(pending.length, 1)
  assert.equal(env.selectCalls.length, 1)
  const p = pending[0]
  env.snap.current = { provider: p.sel.provider, model: p.sel.model, reasoningEffort: 'low' }
  p.resolve({ ok: true })
  await tick()
  tree = env.render()
  assert.equal(findAll(tree, isEffortPopover)[0].props.className.includes('mp-effort-pop--closing'), true)
  env.flushTimers()
  tree = env.render()
  assert.equal(effortCapsuleText(tree), 'Low')
  assert.equal(findAll(tree, isEffortPopover).length, 0)
  assert.deepEqual(storedPrefs(env).recents, [{ key: 'kimi::kimi-k3', effort: 'low' }])
})

test('model switch resolved failure shows recoverable state and retry succeeds', async () => {
  const env = setupBundle()
  env.setFailNext()
  let tree = openModelModal(env)
  findAll(tree, n => n.props?.['data-key'] === 'openai::gpt-5.4')[0].props.onClick()
  await tick()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 1)
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), false)
  assert.equal(findAll(tree, isModelTrigger)[0].props['aria-busy'], undefined)
  assert.equal(findAll(tree, n => n.props?.role === 'alert').length, 1)
  assert.equal(env.snap.current.model, 'kimi-k3')
  assert.deepEqual(storedPrefs(env).recents, [])

  findAll(tree, n => n.props?.className === 'mp-banner-retry')[0].props.onClick()
  await tick()
  tree = env.render()
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), true)
  env.flushTimers()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 0)
  assert.equal(env.snap.current.model, 'gpt-5.4')
  assert.equal(storedPrefs(env).recents[0].key, 'openai::gpt-5.4')
  assert.equal(findAll(tree, n => n.props?.role === 'alert').length, 0)
})

test('model switch synchronous throw is caught and the attempt can retry cleanly', async () => {
  const env = setupBundle()
  env.setSelectImpl(() => { throw new Error('sync select exploded') })
  let tree = openModelModal(env)
  findAll(tree, n => n.props?.['data-key'] === 'openai::gpt-5.4')[0].props.onClick()
  await tick()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 1)
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), false)
  assert.equal(findAll(tree, isModelTrigger)[0].props['aria-busy'], undefined)
  assert.match(textContent(findAll(tree, n => n.props?.role === 'alert')[0]), /sync select exploded/i)
  assert.equal(env.snap.current.model, 'kimi-k3')

  env.setSelectImpl()
  findAll(tree, n => n.props?.className === 'mp-banner-retry')[0].props.onClick()
  await tick()
  tree = env.render()
  assert.equal(findAll(tree, isOverlay)[0].props.className.includes('mp-overlay--closing'), true)
  env.flushTimers()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 0)
  assert.equal(env.snap.current.model, 'gpt-5.4')
})

test('preferences sync between sessions in one tab and from storage events', () => {
  const env = setupBundle()
  let [treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  findAll(treeA, isModelTrigger)[0].props.onClick()
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  toggleFavoriteFromModal(env, treeA)
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  assert.deepEqual(storedPrefs(env).favorites, ['kimi::kimi-k3'])

  findAll(treeB, isModelTrigger)[0].props.onClick()
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  const bRow = findAll(treeB, n => n.props?.['data-key'] === 'kimi::kimi-k3')[0]
  const bStar = findAll(bRow, n => typeof n.props?.className === 'string' && n.props.className.split(' ').includes('mp-star'))[0]
  assert.equal(bStar.props.className.includes('fav'), true, 'session B sees favorite added by session A')

  bStar.props.onClick({ stopPropagation() {} })
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  assert.deepEqual(storedPrefs(env).favorites, [])
  const aRow = findAll(treeA, n => n.props?.['data-key'] === 'kimi::kimi-k3')[0]
  const aStar = findAll(aRow, n => typeof n.props?.className === 'string' && n.props.className.split(' ').includes('mp-star'))[0]
  assert.equal(aStar.props.className.includes('fav'), false, 'session A sees favorite removed by session B')

  const external = {
    favorites: ['openai::gpt-5.4'],
    recents: [{ key: 'openai::gpt-5.4', effort: 'high' }],
    hiddenProviders: ['deepseek-official'],
    lastEffortByModel: { 'openai::gpt-5.4': 'high' },
  }
  env.dispatchWindow('storage', { key: STORAGE_KEY, newValue: JSON.stringify(external), storageArea: env.storage })
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  const rowKeys = tree => findAll(tree, n => typeof n.props?.className === 'string' && n.props.className.split(' ').includes('mp-row')).map(n => n.props['data-key'])
  assert.deepEqual(rowKeys(treeA), ['kimi::kimi-k3', 'openai::gpt-5.4'])
  assert.deepEqual(rowKeys(treeB), ['kimi::kimi-k3', 'openai::gpt-5.4'])
  assert.deepEqual(storedPrefs(env), { favorites: [], recents: [], hiddenProviders: [], lastEffortByModel: {} }, 'adopting a storage snapshot does not overwrite localStorage')

  // Unrelated storage keys and malformed values must not throw or corrupt valid state.
  env.dispatchWindow('storage', { key: 'unrelated-key', newValue: '{bad', storageArea: env.storage })
  env.dispatchWindow('storage', { key: STORAGE_KEY, newValue: '{bad', storageArea: env.storage })
  ;[treeA, treeB] = env.renderInstances([{ key: 'a' }, { key: 'b' }])
  assert.deepEqual(rowKeys(treeA), ['kimi::kimi-k3', 'openai::gpt-5.4', 'deepseek-official::deepseek-chat'])
})

test('safe degradation: missing modelDirectories skips registration without throwing', () => {
  const env = setupBundle({ modelDirectories: null })
  assert.equal(env.registerCount, 0)
  assert.equal(env.component, null)
  assert.equal(env.slotOptions, null)
  assert.deepEqual([...env.plugin.inject], ['slots', 'locale', 'sessions'])
  assert.deepEqual(env.injectCalls, [['slots', 'modelDirectories', 'sessions']])
  assert.equal(env.render(), null)
})

test('safe degradation: per-session directory/store failures return disabled, side-effect-free injection', async () => {
  const goodState = { status: 'ready', current: { provider: 'kimi', model: 'kimi-k3', reasoningEffort: 'high' }, routable: true, groups: [], failures: [], pending: null, error: null }
  const goodStore = { subscribe: () => () => {}, getSnapshot: () => goodState }
  const cases = [
    ['directoryFor throws', { modelDirectories: { directoryFor() { throw new Error('scope gone') } } }],
    ['directoryFor returns null', { modelDirectories: { directoryFor() { return null } } }],
    ['directory store missing', { directory: { load: () => Promise.resolve(), select: () => Promise.resolve({ ok: true }) } }],
    ['store getSnapshot missing', { directory: { store: { subscribe: () => () => {} }, load: () => Promise.resolve(), select: () => Promise.resolve({ ok: true }) } }],
    ['directory select/load missing', { directory: { store: goodStore } }],
  ]
  for (const [name, opts] of cases) {
    const env = setupBundle(opts)
    assert.equal(env.registerCount, 1, name)
    assert.equal(env.injected.available, false, name)
    const snapshot = env.injected.directory.getSnapshot()
    assert.equal(snapshot.status, 'error', name)
    assert.deepEqual([...snapshot.groups], [], name)
    assert.equal(typeof env.injected.directory.subscribe(() => {}), 'function', name)
    assert.doesNotThrow(() => env.injected.load(), name)
    const result = await env.injected.select({ provider: 'kimi', model: 'kimi-k3', reasoningEffort: 'high' })
    assert.equal(result.ok, false, name)
    assert.equal(result.error.code, 'unavailable', name)
    const tree = env.render()
    const modelBtn = findAll(tree, isModelTrigger)[0]
    assert.equal(modelBtn.props.disabled, true, name)
    assert.equal(modelBtn.props['aria-label'], '选择模型: 当前会话暂不支持切换模型', name)
    assert.equal(findAll(tree, isEffortTrigger).length, 0, name)
    modelBtn.props.onClick()
    assert.equal(findAll(env.render(), isModelModal).length, 0, name)
  }
})

test('safe degradation: missing sessions skips registration; throwing sessions disables capsule; hostile optional verbs never throw', async () => {
  const missing = setupBundle({ sessions: null })
  assert.equal(missing.registerCount, 0)
  assert.equal(missing.slotOptions, null)
  assert.equal(missing.render(), null)

  for (const sessions of [{}, { subagentAddress() { throw new Error('session gone') } }]) {
    const env = setupBundle({ sessions })
    assert.equal(env.registerCount, 1)
    assert.equal(env.injected.available, false)
    const tree = env.render()
    assert.equal(findAll(tree, isModelTrigger)[0].props.disabled, true)
    assert.equal(findAll(tree, isEffortTrigger)[0].props.disabled, true)
  }

  const env = setupBundle({
    localeResolveText() { throw new Error('locale lookup failed') },
    directory: {
      store: {
        subscribe: () => () => {},
        getSnapshot: () => ({ status: 'ready', current: { provider: 'kimi', model: 'kimi-k3', reasoningEffort: 'high' }, routable: true, groups: [{ id: 'kimi', name: 'Kimi', models: [{ id: 'kimi-k3', name: 'Kimi K3', badge: { text: 'NEW' } }] }], failures: [], pending: null, error: null }),
      },
      load: () => Promise.reject(new Error('advisory load failed')),
      select: () => Promise.resolve({ ok: true }),
    },
  })
  assert.equal(env.injected.resolveText('NEW'), 'NEW')
  assert.doesNotThrow(() => env.injected.load())
  await tick()
  let tree = env.render()
  findAll(tree, isModelTrigger)[0].props.onClick()
  await tick()
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 1)
  assert.equal(textOf(findAll(tree, n => n.props?.className === 'mp-badge')[0]), 'NEW')
})

test('CSS: provider hover/focus hide no overlap; unified capsule + motion keyframes present; old CSS removed', () => {
  const match = clientSource.match(/const MODEL_PICKER_CSS = (".*")\n/)
  assert.ok(match, 'MODEL_PICKER_CSS literal found in client.js')
  const css = JSON.parse(match[1])
  // Base provider rules untouched by conflicting overrides.
  assert.match(css, /\.mp-prov-hide\s*\{[^}]*display:\s*none/)
  assert.doesNotMatch(css, /\.mp-prov-hide\s*\{[^}]*display:\s*(flex|grid)/)
  assert.match(css, /\.mp-prov-row:hover \.mp-prov-hide[^{]*\{[^}]*display:\s*grid/)
  assert.match(css, /\.mp-prov-row:hover \.mp-prov-count[^{]*\{[^}]*visibility:\s*hidden/)
  assert.match(css, /\.mp-prov-btn\s*\{[^}]*padding:\s*6px 30px 6px 9px/)
  // Removed obsolete surfaces.
  assert.doesNotMatch(css, /\.mp-effort-pill\b/)
  assert.doesNotMatch(css, /\.mp-toast\b/)
  assert.doesNotMatch(css, /\.mp-body-toast\b/)
  assert.doesNotMatch(css, /\.mp-effort-capsule\b/)
  assert.doesNotMatch(css, /\.mp-trigger\s*\{/)
  // Unified capsule CSS.
  assert.match(css, /\.mp-combo\s*\{[^}]*max-width:\s*min\(360px, 60vw, calc\(100cqw - 48px\)\)/)
  assert.match(css, /\.mp-combo-model\s*\{/)
  assert.match(css, /\.mp-combo-effort\s*\{/)
  assert.match(css, /\.mp-combo-sep\s*\{/)
  assert.match(css, /\.mp-combo\.open \.mp-combo-chevron[^{]*\{[^}]*rotate\(180deg\)/)
  // Modal + effort rail motion symmetry.
  assert.match(css, /\.mp-overlay\s*\{[^}]*animation:\s*mpOverlayIn/)
  assert.match(css, /\.mp-modal-frame\s*\{[^}]*width:\s*min\(780px, calc\(100vw - 32px\)\)[^}]*animation:\s*mpModalIn/)
  assert.match(css, /\.mp-overlay--closing\s*\{[^}]*animation:\s*mpOverlayOut/)
  assert.match(css, /\.mp-overlay--closing \.mp-modal-frame\s*\{[^}]*animation:\s*mpModalOut/)
  assert.match(css, /\.mp-modal\s*\{[^}]*width:\s*100%[^}]*height:\s*100%/)
  assert.match(css, /@keyframes mpModalIn/)
  assert.match(css, /@keyframes mpModalOut/)
  assert.match(css, /@keyframes mpEffortPopIn/)
  assert.match(css, /@keyframes mpEffortPopOut/)
  assert.match(css, /\.mp-effort-pop--closing\s*\{[^}]*animation:\s*mpEffortPopOut/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/)
  // Mobile narrow layout rules: compact modal frame, rail, keys and capsule.
  assert.match(css, /@media \(max-width: 680px\) \{[\s\S]*?\.mp-modal-frame \{ width: calc\(100vw - 16px\); height: min\(78dvh, 620px\); \}[\s\S]*?\.mp-rail \{ width: 132px; \}[\s\S]*?\.mp-prov-btn \{ padding-left: 7px; font-size: 12px; \}[\s\S]*?\.mp-keys span:nth-child\(n\+3\) \{ display: none; \}/)
  assert.match(css, /@media \(max-width: 420px\) \{[\s\S]*?\.mp-effort-rail \{ --mp-cell: 38px; \}[\s\S]*?\.mp-effort-option \{ font-size: 10px; \}[\s\S]*?\.mp-combo \{ max-width: min\(340px, 66vw, calc\(100cqw - 48px\)\); \}/)
})

test('compact-mode fix: model name stays visible even when DSH sets data-model-compact; preview CSS stays in sync', () => {
  const match = clientSource.match(/const MODEL_PICKER_CSS = (".*")\n/)
  assert.ok(match)
  const css = JSON.parse(match[1])
  const previewHtml = fs.readFileSync(path.join(root, 'docs/preview.html'), 'utf8')
  const buildTemplate = fs.readFileSync(path.join(root, 'scripts/build-client.mjs'), 'utf8')
  // The host's compact variables are allowed to turn the official trigger into
  // an icon-only control, but never this pill: its label stays displayed and
  // truncates with ellipsis; its decorative icon stays hidden.
  const labelRule = css.match(/\.mp-combo-model-label \{[^}]*\}/)?.[0]
  const iconRule = css.match(/\.mp-combo-model-icon \{[^}]*\}/)?.[0]
  assert.equal(labelRule, '.mp-combo-model-label { display: inline-block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }')
  assert.equal(iconRule, '.mp-combo-model-icon { display: none; flex: none; }')
  assert.doesNotMatch(css, /--dsh-composer-model-(?:text|icon)-display/)
  assert.doesNotMatch(previewHtml, /--dsh-composer-model-(?:text|icon)-display/)
  assert.doesNotMatch(buildTemplate, /--dsh-composer-model-(?:text|icon)-display/)
  // Plugin-owned container-query tiers: shrink the pill before wrapping, with
  // a readable-name floor; never use the host's compact attribute to hide text.
  const comboRule = css.match(/\.mp-combo \{ display: inline-flex;[^}]*\}/)?.[0]
  assert.ok(comboRule)
  assert.ok(previewHtml.includes(comboRule), 'preview copies the current .mp-combo rule')
  assert.ok(previewHtml.includes(labelRule), 'preview copies the visible-label rule')
  assert.ok(previewHtml.includes(iconRule), 'preview copies the hidden-icon rule')
  assert.match(css, /@container \(min-width: 588px\) \{[\s\S]*?\.mp-combo \{ max-width: min\(360px, 60vw, max\(182px, calc\(100cqw - 330px\)\)\); \}/)
  assert.match(css, /@container \(min-width: 446px\) and \(max-width: 460px\) \{[\s\S]*?\.mp-combo \{ max-width: clamp\(182px, calc\(100cqw - 264px\), 196px\); \}/)
  const extractBands = text => {
    const start = text.indexOf('@container (min-width: 588px)')
    const end = text.indexOf('@media (prefers-reduced-motion', start)
    return start >= 0 && end > start ? text.slice(start, end).trim() : ''
  }
  assert.ok(extractBands(css), 'bundle carries the plugin responsive bands')
  assert.equal(extractBands(previewHtml), extractBands(css), 'preview and bundle use identical responsive bands')
  assert.match(previewHtml, /\.pv-controls \{[^}]*flex-wrap: wrap;[^}]*container-type: inline-size;[^}]*\}/)
  assert.match(previewHtml, /\.pv-right \{[^}]*flex: none;[^}]*margin-left: auto;[^}]*\}/)
  // The icon remains in the DOM as an aria-hidden decoration only; CSS owns its display.
  const env = setupBundle({ locked: true })
  const tree = env.render()
  const trigger = findAll(tree, isModelTrigger)[0]
  const label = findAll(tree, n => n.props?.className === 'mp-combo-model-label')[0]
  const icon = findAll(tree, n => n.props?.className === 'mp-combo-model-icon')[0]
  assert.ok(trigger && label && icon)
  assert.equal(textOf(label), 'Kimi K3')
  assert.equal(icon.props['aria-hidden'], 'true')
  assert.equal(trigger.props.disabled, true, 'locked/generating state disables controls without removing the model name')
  assert.equal(textOf(label), 'Kimi K3')
  // Long model names are still rendered in full in the DOM; CSS ellipsis and
  // title/aria-label keep them identifiable in a narrow container.
  const longName = 'Very Long Provider Model Name With Reasoning 2026 Preview (latest)'
  const longEnv = setupBundle()
  longEnv.snap.groups = longEnv.snap.groups.map((g, gi) => (gi === 0
    ? { ...g, models: g.models.map((mModel, mi) => (mi === 0 ? { ...mModel, name: longName } : mModel)) }
    : g))
  const longTree = longEnv.render()
  const longTrigger = findAll(longTree, isModelTrigger)[0]
  const longLabel = findAll(longTree, n => n.props?.className === 'mp-combo-model-label')[0]
  assert.equal(textOf(longLabel), longName)
  assert.ok(String(longTrigger.props.title).includes(longName))
  assert.ok(String(longTrigger.props['aria-label']).includes(longName))
})

test('DSH 0.4 compatibility: engine range admits 0.4.0-rc.1 and wide capsule headroom matches the 0.4 row', () => {
  assert.equal(packageJson.version, '0.1.5')
  assert.equal(packageJson.engines?.node, '>=22')
  assert.equal(packageJson.engines?.dsh, '>=0.4.0-rc.1 <0.5.0-0')
  const match = clientSource.match(/const MODEL_PICKER_CSS = (".*")\n/)
  assert.ok(match)
  const css = JSON.parse(match[1])
  // DSH 0.4 measured the non-pill row content (left tools + send button + gap)
  // at 244px. Reserving 330px leaves 86px headroom and lets the 255.33px
  // "DeepSeek V4.1 Flash (latest)" pill fit fully from the 588px wide band up.
  const wideRule = css.match(/@container \(min-width: 588px\) \{[\s\S]*?\.mp-combo \{ max-width: ([^;]+); \}/)?.[1]
  assert.equal(wideRule, 'min(360px, 60vw, max(182px, calc(100cqw - 330px)))')
  assert.equal(588 - 330, 258, 'minimum wide-band cap clears the 255.33px 0.4 model pill')
  assert.equal(654 - 330, 324, 'widest 0.4 row still leaves room for extra long labels')
  assert.ok(324 < 360, 'the 360px host cap still bounds very wide hosts')
})
