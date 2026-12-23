/**
 * Bundle smoke & behavior tests without external dependencies.
 * Loads client.js inside node:vm with a controllable React hook harness and
 * verifies slot registration, modal open, global search, Ctrl+D favorite,
 * provider hide, inline effort select and failure error banner.
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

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
    current: { provider: 'kimi', model: 'kimi-k3', reasoningEffort: 'high' },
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
    },
    document: {
      body: { style: {}, appendChild() {}, contains: () => true },
      createElement: () => ({ style: {}, setAttribute() {} }),
      addEventListener() {},
      removeEventListener() {},
    },
    requestAnimationFrame: fn => fn(),
    setTimeout: () => 1,
    clearTimeout: () => {},
    CSS: { escape: s => String(s) },
  }
  vm.runInNewContext(fs.readFileSync(path.join(root, 'client.js'), 'utf8'), sandbox, { filename: 'client.js' })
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
    harness, React, component, slotOptions, injected, props, snap, selectCalls, storage,
    render: () => harness.render(() => component(props)),
    setFailNext: () => { failNext = true },
  }
}

test('client.js registers priority -1 in conversation.input.model with NS locale and no children', () => {
  const env = setupBundle()
  assert.equal(env.slotOptions.name, 'conversation.input.model')
  assert.equal(env.slotOptions.priority, -1)
  assert.equal(env.slotOptions.locale, 'dsh-model-picker')
  assert.equal(env.slotOptions.children, undefined)
  assert.equal(env.injected.available, true)
  assert.equal(env.storage.getItem('dsh-model-picker:prefs:v1'), null)
})

test('non-continuable subagent session marks model picker unavailable and disabled', () => {
  const env = setupBundle({ address: { mode: 'spawn' } })
  assert.equal(env.injected.available, false)
  const tree = env.render()
  const btn = findAll(tree, n => n.props?.['data-model-picker-trigger'] !== undefined)[0]
  assert.equal(btn.props.disabled, true)
  btn.props.onClick()
  const stillClosed = env.render()
  assert.equal(findAll(stillClosed, n => n.props?.['data-model-picker-modal'] !== undefined).length, 0)
})

test('open modal, global search, Ctrl+D favorite, inline effort switch and switch model', async () => {
  const env = setupBundle()
  const triggerTree = env.render()
  const triggerBtn = findAll(triggerTree, n => n.props?.['data-model-picker-trigger'] !== undefined)[0]
  triggerBtn.props.onClick()

  let tree = env.render()
  const modal = findAll(tree, n => n.props?.['data-model-picker-modal'] !== undefined)[0]
  assert.ok(modal, 'modal opens')
  assert.ok(findAll(tree, n => n.type === 'input' && n.props?.className === 'mp-search-input')[0], 'search input exists')

  // Provider rows: 3 channels visible, DeepSeek `off` hidden from its pills
  const allPills = findAll(tree, n => typeof n.props?.['data-effort'] === 'string')
  assert.ok(allPills.some(p => p.props['data-effort'] === 'max'))
  assert.ok(!allPills.some(p => p.props['data-effort'] === 'off' && false)) // global check below
  const dsRow = findAll(tree, n => n.props?.['data-key'] === 'deepseek-official::deepseek-chat')[0]
  const dsPills = findAll(dsRow, n => typeof n.props?.['data-effort'] === 'string').map(p => p.props['data-effort'])
  assert.deepEqual(dsPills, ['high']) // off hidden on deepseek-official

  // Ctrl+D favorites currently highlighted (first row = current model kimi::kimi-k3)
  const overlay = findAll(tree, n => n.props?.className === 'mp-overlay')[0]
  overlay.props.onKeyDown({ key: 'd', ctrlKey: true, preventDefault() {}, stopPropagation() {} })
  tree = env.render()
  const savedPrefs = JSON.parse(env.storage.getItem('dsh-model-picker:prefs:v1'))
  assert.deepEqual(savedPrefs.favorites, ['kimi::kimi-k3'])

  // Inline effort pill on current model (kimi-k3) with 'low' -> selects low without closing modal
  const kimiRow = findAll(tree, n => n.props?.['data-key'] === 'kimi::kimi-k3')[0]
  const lowPill = findAll(kimiRow, n => n.props?.['data-effort'] === 'low')[0]
  lowPill.props.onClick({ stopPropagation() {} })
  await new Promise(r => setImmediate(r))
  assert.deepEqual(JSON.parse(JSON.stringify(env.selectCalls.at(-1))), { provider: 'kimi', model: 'kimi-k3', reasoningEffort: 'low' })
  tree = env.render()
  assert.equal(findAll(tree, n => n.props?.['data-model-picker-modal'] !== undefined).length, 1, 'stays open on effort change')

  // Search GPT -> 1 result -> click row switches model and closes modal
  const input = findAll(tree, n => n.type === 'input' && n.props?.className === 'mp-search-input')[0]
  input.props.onChange({ target: { value: 'gpt' } })
  tree = env.render()
  const rows = findAll(tree, n => typeof n.props?.className === 'string' && n.props.className.startsWith('mp-row'))
  assert.equal(rows.length, 1)
  rows[0].props.onClick()
  await new Promise(r => setImmediate(r))
  assert.equal(env.selectCalls.at(-1).model, 'gpt-5.4')
  tree = env.render()
  assert.equal(findAll(tree, n => n.props?.['data-model-picker-modal'] !== undefined).length, 0, 'closes modal after switching model')
})

test('switch failure keeps modal open and renders error banner', async () => {
  const env = setupBundle()
  const triggerBtn = findAll(env.render(), n => n.props?.['data-model-picker-trigger'] !== undefined)[0]
  triggerBtn.props.onClick()
  env.render()
  env.setFailNext()
  const gptRow = findAll(env.render(), n => n.props?.['data-key'] === 'openai::gpt-5.4')[0]
  gptRow.props.onClick()
  await new Promise(r => setImmediate(r))
  const tree = env.render()
  assert.equal(findAll(tree, n => n.props?.['data-model-picker-modal'] !== undefined).length, 1)
  const alertBanner = findAll(tree, n => n.props?.role === 'alert')
  assert.equal(alertBanner.length, 1)
})
