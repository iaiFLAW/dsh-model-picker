/**
 * Bundle smoke & behavior tests without external dependencies.
 * Loads client.js inside node:vm with a controllable React hook harness.
 *
 * Covers:
 *  - slot registration (priority -1, locale, no children)
 *  - the model modal is only for switching models (no interactive effort pills inside)
 *  - the standalone reasoning-effort capsule switches effort inline without opening the modal
 *  - effort errors render an inline alert and revert; no black toast surfaces remain
 *  - model switch failure keeps the modal open with the error banner
 *  - provider rail CSS: hide button only appears on hover/focus and never overlaps the count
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
    setTimeout: () => 1,
    clearTimeout: () => {},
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

  return {
    harness, React, component, slotOptions, injected, props, snap, selectCalls, storage, sandbox,
    render: () => harness.render(() => component(props)),
    setFailNext: () => { failNext = true },
  }
}

const isModelModal = n => n.props?.['data-model-picker-modal'] !== undefined
const isEffortTrigger = n => n.props?.['data-model-picker-effort-trigger'] !== undefined
const isEffortPopover = n => n.props?.['data-model-picker-effort-pop'] !== undefined
const isModelTrigger = n => n.props?.['data-model-picker-trigger'] !== undefined
const textOf = (node) => [].concat(node?.props?.children || []).flat(Infinity).join('')
const effortCapsuleText = (tree) => textOf(findAll(tree, n => n.props?.className === 'mp-effort-capsule-label')[0])

test('client.js registers priority -1 in conversation.input.model with NS locale and no children', () => {
  const env = setupBundle()
  assert.equal(env.slotOptions.name, 'conversation.input.model')
  assert.equal(env.slotOptions.priority, -1)
  assert.equal(env.slotOptions.locale, 'dsh-model-picker')
  assert.equal(env.slotOptions.children, undefined)
  assert.equal(env.injected.available, true)
  assert.equal(env.storage.getItem('dsh-model-picker:prefs:v1'), null)
})

test('non-continuable subagent session marks both capsules unavailable and disabled', () => {
  const env = setupBundle({ address: { mode: 'spawn' } })
  assert.equal(env.injected.available, false)
  const tree = env.render()
  const modelBtn = findAll(tree, isModelTrigger)[0]
  const effortBtn = findAll(tree, isEffortTrigger)[0]
  assert.equal(modelBtn.props.disabled, true)
  assert.equal(effortBtn.props.disabled, true)
  modelBtn.props.onClick()
  effortBtn.props.onClick()
  const stillClosed = env.render()
  assert.equal(findAll(stillClosed, isModelModal).length, 0)
  assert.equal(findAll(stillClosed, isEffortPopover).length, 0)
})

test('model capsule opens the picker modal; rows contain no interactive effort pills', () => {
  const env = setupBundle()
  const tree = env.render()
  const trigger = findAll(tree, isModelTrigger)[0]
  const capsule = findAll(tree, isEffortTrigger)[0]
  assert.ok(trigger && capsule)
  assert.equal(effortCapsuleText(tree), 'High')
  trigger.props.onClick()
  const openTree = env.render()
  assert.equal(findAll(openTree, isModelModal).length, 1)
  // The effort popover is NOT opened by opening the model modal.
  assert.equal(findAll(openTree, isEffortPopover).length, 0)
  // Nothing inside the modal has data-effort handlers.
  const insideModalInteractiveEffort = findAll(openTree, n => n.props?.['data-effort'] !== undefined)
  assert.equal(insideModalInteractiveEffort.length, 0)
  // Reasoning capability is shown as a plain static tag, not a button.
  const reasonTags = findAll(openTree, n => typeof n.props?.className === 'string' && n.props.className === 'mp-reason-tag')
  assert.equal(reasonTags.length, 3) // every mock model declares reasoning efforts
  // No toast surfaces exist in the DOM tree.
  assert.equal(findAll(openTree, n => n.props?.className === 'mp-toast' || n.props?.className === 'mp-body-toast').length, 0)
})

test('model modal search, Ctrl+D favorite, model switch and error banner', async () => {
  const env = setupBundle()
  let tree = env.render()
  findAll(tree, isModelTrigger)[0].props.onClick()
  tree = env.render()
  const modal = findAll(tree, isModelModal)[0]
  assert.ok(modal)
  assert.ok(findAll(tree, n => n.type === 'input' && n.props?.className === 'mp-search-input')[0])

  // Ctrl+D favorites currently highlighted (first row = current model kimi::kimi-k3)
  const overlay = findAll(tree, n => n.props?.className === 'mp-overlay')[0]
  overlay.props.onKeyDown({ key: 'd', ctrlKey: true, preventDefault() {}, stopPropagation() {} })
  tree = env.render()
  const savedPrefs = JSON.parse(env.storage.getItem('dsh-model-picker:prefs:v1'))
  assert.deepEqual(savedPrefs.favorites, ['kimi::kimi-k3'])

  // Search GPT -> 1 result -> click row switches model and closes modal
  const input = findAll(tree, n => n.type === 'input' && n.props?.className === 'mp-search-input')[0]
  input.props.onChange({ target: { value: 'gpt' } })
  tree = env.render()
  const rows = findAll(tree, n => typeof n.props?.className === 'string' && n.props.className.startsWith('mp-row'))
  assert.equal(rows.length, 1)
  rows[0].props.onClick()
  await new Promise(r => setImmediate(r))
  assert.equal(env.selectCalls.at(-1).provider, 'openai')
  assert.equal(env.selectCalls.at(-1).model, 'gpt-5.4')
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 0, 'closes modal after switching model')
  assert.equal(env.snap.current.provider, 'openai')
  assert.equal(env.snap.current.model, 'gpt-5.4')
  // model capsule label updated to GPT-5.4; effort capsule remains present with default effort High
  assert.equal(findAll(tree, isModelTrigger)[0].props['aria-label'].includes('GPT-5.4'), true)
  assert.equal(env.selectCalls.at(-1).reasoningEffort, 'high')

  // Switch model failure keeps modal open with role=alert banner
  env.setFailNext()
  findAll(tree, isModelTrigger)[0].props.onClick()
  tree = env.render()
  findAll(tree, n => n.props?.['data-key'] === 'kimi::kimi-k3')[0].props.onClick()
  await new Promise(r => setImmediate(r))
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 1)
  assert.equal(findAll(tree, n => n.props?.role === 'alert').length, 1)
  assert.equal(env.snap.current.provider, 'openai', 'failed switch does not mutate current model')
})

test('effort capsule switches reasoning effort inline without opening the model modal', async () => {
  const env = setupBundle()
  let tree = env.render()
  const capsule = findAll(tree, isEffortTrigger)[0]
  assert.equal(effortCapsuleText(tree), 'High')
  capsule.props.onClick()
  tree = env.render()

  const pop = findAll(tree, isEffortPopover)[0]
  assert.ok(pop, 'inline effort capsule rail opens')
  assert.equal(findAll(tree, isModelModal).length, 0, 'model modal stays closed')
  assert.equal(findAll(tree, n => n.props?.className === 'mp-overlay').length, 0, 'no full-screen backdrop')

  const opts = findAll(pop, n => typeof n.props?.['data-effort'] === 'string')
  assert.deepEqual(opts.map(o => o.props['data-effort']), ['low', 'high', 'max'])
  assert.equal(opts.find(o => o.props['data-effort'] === 'high').props['aria-selected'], 'true')
  assert.equal(opts.find(o => o.props['data-effort'] === 'high').props.className.includes('current'), true)

  // Click Low -> selects current model with the new effort, closes the small capsule rail, keeps model modal closed
  opts.find(o => o.props['data-effort'] === 'low').props.onClick()
  await new Promise(r => setImmediate(r))
  const last = JSON.parse(JSON.stringify(env.selectCalls.at(-1)))
  assert.deepEqual(last, { provider: 'kimi', model: 'kimi-k3', reasoningEffort: 'low' })
  tree = env.render()
  assert.equal(findAll(tree, isModelModal).length, 0)
  assert.equal(findAll(tree, isEffortPopover).length, 0, 'small capsule rail closes after success')
  assert.equal(effortCapsuleText(tree), 'Low')
  const prefs = JSON.parse(env.storage.getItem('dsh-model-picker:prefs:v1'))
  assert.equal(prefs.recents[0].key, 'kimi::kimi-k3')
  assert.equal(prefs.recents[0].effort, 'low')
  assert.equal(prefs.lastEffortByModel['kimi::kimi-k3'], 'low')
})

test('effort switch failure shows inline alert inside capsule rail and reverts without dark toast', async () => {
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
  assert.equal(findAll(tree, isModelModal).length, 0, 'never opens model modal on effort failure')
  const alert = findAll(pop, n => n.props?.role === 'alert')
  assert.equal(alert.length, 1)
  assert.equal(env.snap.current.reasoningEffort, 'high', 'current effort reverts on failure')
  assert.equal(effortCapsuleText(tree), 'High')
  assert.equal(findAll(tree, n => n.props?.className === 'mp-body-toast' || n.props?.className === 'mp-toast').length, 0)

  // Retry Low succeeds and closes the rail.
  opts = findAll(pop, n => typeof n.props?.['data-effort'] === 'string')
  opts.find(o => o.props['data-effort'] === 'low').props.onClick()
  await new Promise(r => setImmediate(r))
  tree = env.render()
  assert.equal(findAll(tree, isEffortPopover).length, 0)
  assert.equal(effortCapsuleText(tree), 'Low')
})

test('DeepSeek official hides the off effort option on the capsule rail', () => {
  const env = setupBundle({ current: { provider: 'deepseek-official', model: 'deepseek-chat', reasoningEffort: 'high' } })
  let tree = env.render()
  findAll(tree, isEffortTrigger)[0].props.onClick()
  tree = env.render()
  const pop = findAll(tree, isEffortPopover)[0]
  const opts = findAll(pop, n => typeof n.props?.['data-effort'] === 'string')
  assert.deepEqual(opts.map(o => o.props['data-effort']), ['high'])
})

test('CSS: provider hide button is hover/focus-only and does not overlap the count; no obsolete toast/pill CSS', () => {
  const match = clientSource.match(/const MODEL_PICKER_CSS = (".*")\n/)
  assert.ok(match, 'MODEL_PICKER_CSS literal found in client.js')
  const css = JSON.parse(match[1])
  // Base rule keeps the hide button hidden until hover/focus.
  assert.match(css, /\.mp-prov-hide\s*\{[^}]*display:\s*none/)
  assert.doesNotMatch(css, /\.mp-prov-hide\s*\{[^}]*display:\s*(flex|grid)/)
  assert.match(css, /\.mp-prov-row:hover \.mp-prov-hide[^{]*\{[^}]*display:\s*grid/)
  assert.match(css, /\.mp-prov-row:hover \.mp-prov-count[^{]*\{[^}]*visibility:\s*hidden/)
  // Provider button has padding-right for the hover-revealed hide action.
  assert.match(css, /\.mp-prov-btn\s*\{[^}]*padding:\s*6px 30px 6px 9px/)
  // No old modal effort pills or black toast surfaces.
  assert.doesNotMatch(css, /\.mp-effort-pill\b/)
  assert.doesNotMatch(css, /\.mp-toast\b/)
  assert.doesNotMatch(css, /\.mp-body-toast\b/)
  // New capsule styles exist.
  assert.match(css, /\.mp-effort-capsule\s*\{/)
  assert.match(css, /\.mp-effort-pop\s*\{/)
  assert.match(css, /\.mp-effort-rail\s*\{/)
  assert.match(css, /\.mp-effort-glider\s*\{/)
  assert.match(css, /@keyframes mpEffortPopIn/)
})
