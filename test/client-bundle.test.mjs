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

function createReactHarness() {
  const slots = []
  let cursor = 0
  let pending = []
  let committed = []

  function useSlot(init) {
    const i = cursor++
    if (!(i in slots)) slots[i] = { value: typeof init === 'function' ? init() : init }
    return slots[i]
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
        pending.push(() => {
          if (typeof s.cleanup === 'function') s.cleanup()
          const c = fn()
          s.cleanup = typeof c === 'function' ? c : undefined
        })
      }
    },
    useSyncExternalStore(subscribe, getSnapshot) {
      React.useEffect(() => subscribe(() => {}), [subscribe])
      return getSnapshot()
    },
  }

  return {
    React,
    render(fn) {
      cursor = 0
      pending = []
      const tree = fn()
      const run = pending
      pending = []
      for (const task of run) task()
      committed = run
      void committed
      return tree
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
  const modelDirectories = {
    directoryFor: () => ({
      store: { subscribe: () => () => {}, getSnapshot: () => snap },
      load: () => Promise.resolve(),
      select: (sel) => {
        selectCalls.push(sel)
        if (failNext) {
          failNext = false
          return Promise.resolve({ ok: false, error: { code: 'writer-held', message: 'session/writer-held' } })
        }
        snap.current = { provider: sel.provider, model: sel.model, reasoningEffort: sel.reasoningEffort }
        return Promise.resolve({ ok: true })
      },
    }),
  }

  let component = null
  let slotOptions = null
  const dicts = []
  const storage = fakeStorage()
  let timerSeq = 0
  const timers = new Map()
  const sandbox = {
    React,
    window: {
      __ModuleLoader__: { load: mod => { sandbox.__mod = mod } },
      localStorage: storage,
      innerWidth: 1440,
      addEventListener() {},
      removeEventListener() {},
    },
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
  assert.equal(sandbox.__mod.id, 'dsh-model-picker')

  const ctx = {
    effect: fn => fn(),
    locale: {
      register: (ns, d) => { dicts.push({ ns, d }); return () => {} },
      resolveText: v => String(v || ''),
    },
    get: name => (name === 'modelDirectories' ? modelDirectories : undefined),
    sessions: { subagentAddress: () => options.address ?? undefined },
    slots: {
      inject: (name, fn) => { assert.equal(name, 'conversation.input.model'); fn() },
      register: (opts, c) => { slotOptions = opts; component = c },
    },
  }
  sandbox.__mod.factory(() => React).apply(ctx)

  const injected = slotOptions.inject('session-1')
  const zh = dicts[0].d.zh
  const t = key => zh[key] || key
  const props = { ...injected, t, useDocumentPortal: null, locked: Boolean(options.locked) }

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
    harness, React, component, slotOptions, injected, props, snap, selectCalls, storage, sandbox, timers,
    render: () => harness.render(() => component(props)),
    setFailNext: () => { failNext = true },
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

test('client.js registers priority -1 in conversation.input.model with NS locale and no children', () => {
  const env = setupBundle()
  assert.equal(env.slotOptions.name, 'conversation.input.model')
  assert.equal(env.slotOptions.priority, -1)
  assert.equal(env.slotOptions.locale, 'dsh-model-picker')
  assert.equal(env.slotOptions.children, undefined)
  assert.equal(env.injected.available, true)
  assert.equal(env.storage.getItem('dsh-model-picker:prefs:v1'), null)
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
  assert.match(css, /\.mp-combo\s*\{[^}]*max-width:\s*min\(360px, 60vw\)/)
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
})
