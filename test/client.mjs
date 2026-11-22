// Guards the Client half against the failure that must never recur: a factory body
// that throws during module evaluation takes the whole web boot down with it
// ("1 entry did not activate"). The real module table only resolves known seeds,
// so this harness resolves exactly what a plain-JS plugin is allowed to require.
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const CLIENT = path.join(here, '..', 'client.js')
const source = await fs.readFile(CLIENT, 'utf8')

const results = []
const check = (label, ok, detail = '') => {
  results.push({ label, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  — ${detail}` : ''}`)
}

// ---- minimal React (only what the component actually calls) ----------------
// `stateQueue` lets the test render the loaded branch by feeding the hook values
// in call order, without a real reconciler.
let stateQueue = []
function makeReact() {
  const React = {
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children }
    },
    useState(initial) {
      if (stateQueue.length) return [stateQueue.shift(), () => {}]
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect() {},
    useCallback(fn) {
      return fn
    },
    Fragment: 'Fragment',
  }
  return React
}

// ---- capture the module definition ----------------------------------------
const loaded = []
globalThis.window = {
  __ModuleLoader__: {
    load(definition) {
      loaded.push(definition)
    },
  },
}

const requiredNames = []
const moduleTable = {
  react: makeReact(),
}

const requireStub = (name) => {
  requiredNames.push(name)
  if (!(name in moduleTable)) {
    // Mirrors the real error shape so a regression fails this test loudly.
    throw new Error(
      `require("${name}") missed the module table — not a platform seed word, not a materialized module, and no registered package factory`,
    )
  }
  return moduleTable[name]
}

// ---- run it -----------------------------------------------------------------
await import(pathToFileURL(CLIENT).href)

check('registers exactly one module definition', loaded.length === 1, `${loaded.length}`)
const definition = loaded[0]
check('module id matches the package name', definition?.id === 'dsh-mini-sync', definition?.id)

let plugin
let factoryError
try {
  plugin = definition.factory(requireStub)
} catch (error) {
  factoryError = error
}
check('factory body does not throw at boot', !factoryError, factoryError ? factoryError.message : '')
check('only require("react") is used', requiredNames.every((n) => n === 'react'), `required: ${requiredNames.join(', ') || '(none)'}`)

check('exports apply()', typeof plugin?.apply === 'function')
check('injects slots', Array.isArray(plugin?.inject) && plugin.inject.includes('slots'))

// ---- apply against a fake client context ------------------------------------
const registrations = []
const slots = {
  inject(key, callback) {
    registrations.push({ kind: 'inject', key })
    const dispose = callback()
    return typeof dispose === 'function' ? dispose : () => {}
  },
  register(options, component) {
    registrations.push({ kind: 'register', options, component })
    return () => {}
  },
}

const ctx = {
  get: (name) => (name === 'slots' ? slots : undefined),
  effect(fn) {
    const d = fn()
    return typeof d === 'function' ? d : () => {}
  },
  on: () => () => {},
}

let applyError
try {
  plugin.apply(ctx)
} catch (error) {
  applyError = error
}
check('apply() does not throw', !applyError, applyError ? applyError.message : '')

const registered = registrations.find((r) => r.kind === 'register')
check('registers into settings.section', registered?.options?.name === 'settings.section', registered?.options?.name)
check('uses its own section id', registered?.options?.id === 'dsh-mini-sync')
check('has a localized label', registered?.options?.label === '轻量同步', registered?.options?.label)
check('has an order', typeof registered?.options?.order === 'number')

// ---- the component must be renderable without a DOM -------------------------
const Component = registered?.component
check('component is a function', typeof Component === 'function')

let renderError
let tree
try {
  tree = Component({})
} catch (error) {
  renderError = error
}
check('renders in its loading state without throwing', !renderError, renderError ? renderError.message : '')
check('loading state is a React element', Boolean(tree && tree.type))

// ---- the loaded branch (state non-null) must render too ---------------------
const loadedState = {
  url: 'https://dav.example.com/me',
  username: 'me',
  remoteDir: 'dsh-mini-sync',
  folderUrl: 'https://dav.example.com/me/dsh-mini-sync',
  fileUrl: 'https://dav.example.com/me/dsh-mini-sync/config.json',
  intervalMinutes: 15,
  keepVersions: 0,
  includeCredentials: true,
  includeSkills: true,
  pullOnStart: false,
  encrypt: true,
  encryptEffective: true,
  installPlugins: false,
  canInstallPlugins: true,
  plugins: [
    { name: 'dsh-mini-sync', version: '0.2.0', spec: 'github:ToddModica/dsh-mini-sync', localOnly: false },
    { name: 'demo-private', version: '1.0.0', localOnly: true },
  ],
  syncAllProviders: true,
  syncProviders: [],
  rewriteBaseURL: [],
  passwordSet: true,
  passphraseSet: true,
  lastPushAt: null,
  lastPullAt: null,
  files: ['profile/package.json', 'settings.yaml', 'skills/demo/SKILL.md', 'codex-skills/README.md'],
  skipped: [],
  providers: [{ id: 'test', baseURL: 'http://127.0.0.1:10100/v1', loopback: true, models: ['m1'] }],
}
const loadedDraft = {
  url: loadedState.url,
  username: 'me',
  remoteDir: 'dsh-mini-sync',
  intervalMinutes: 15,
  keepVersions: 0,
  includeCredentials: true,
  includeSkills: true,
  pullOnStart: false,
  encrypt: true,
  installPlugins: true,
  syncAllProviders: true,
  syncProviders: [],
  rewriteBaseURL: [],
  password: '',
  passphrase: '',
}
stateQueue = [loadedState, loadedDraft, null, null, null, null, null, null, null]
let loadedTree
let loadedError
try {
  loadedTree = Component({})
} catch (error) {
  loadedError = error
}
stateQueue = []
check('renders the loaded settings page without throwing', !loadedError, loadedError ? loadedError.message : '')

// ---- the remote file rows must render too ----------------------------------
stateQueue = [loadedState, loadedDraft, null, null, null, {
  folderUrl: 'https://dav.example.com/me/dsh-mini-sync',
  files: [
    { name: 'config.json', path: 'config.json', kind: 'payload', size: 1258, modified: 'Sat, 07 Nov 2026 13:39:51 GMT' },
    { name: 'v-2026-11-07T13-39-51-883Z.json', path: 'history/v-2026-11-07T13-39-51-883Z.json', kind: 'history', size: 1258, modified: 'Sat, 07 Nov 2026 13:39:51 GMT' },
  ],
}, null, null, null]
let filesTree
let filesError
try {
  filesTree = Component({})
} catch (error) {
  filesError = error
}
stateQueue = []
check('renders the remote file list without throwing', !filesError, filesError ? filesError.message : '')
const filesText = JSON.stringify(filesTree ?? {})
check('remote rows show the payload and history', filesText.includes('config.json') && filesText.includes('history/v-2026-11-07'))
check('remote rows show size and kind', filesText.includes('1.2 KB') && filesText.includes('历史版本'))
const loadedText = JSON.stringify(loadedTree ?? {})
check('loaded page shows the optional passphrase control', loadedText.includes('加密上传') && loadedText.includes('可选。填写后'))
check('loaded page shows the plugin inventory', loadedText.includes('本机插件') && loadedText.includes('demo-private'))
check('loaded page offers plugin install on pull', loadedText.includes('拉取时安装缺失插件'))
check('apply button reflects the plugin install setting', loadedText.includes('拉取、应用并装插件'))
check('apply sends the live plugin install choice', source.includes('installPlugins: Boolean(draft.installPlugins)'))
check('loaded page flags loopback providers', loadedText.includes('本机地址'))
check('loaded page has the remote file browser', loadedText.includes('远端文件') && loadedText.includes('查看远端文件'))
check('loaded page offers the explicit provider modes', loadedText.includes('全部供应商') && loadedText.includes('都不选'))
check('all mode says every provider synced', loadedText.includes('同步全部供应商'))

// ---- deselecting every provider must be reachable ---------------------------
// The regression this guards: an empty whitelist meant "everything", so the
// boxes could never be cleared all the way — the page fell back to full sync.
const noneState = { ...loadedState, syncAllProviders: false, syncProviders: [] }
const noneDraft = { ...loadedDraft, syncAllProviders: false, syncProviders: [] }
stateQueue = [noneState, noneDraft, null, null, null, null, null, null, null]
let noneTree
let noneError
try {
  noneTree = Component({})
} catch (error) {
  noneError = error
}
stateQueue = []
check('renders the deselect-all provider state', !noneError, noneError ? noneError.message : '')
const noneText = JSON.stringify(noneTree ?? {})
check('deselect-all state says no provider syncs', noneText.includes('不同步任何供应商'))
check('deselect-all keeps the provider checkboxes off', noneText.includes('"checked":false'))
check('saving a deselect-all writes syncAllProviders false', source.includes('syncAllProviders: false') && source.includes("patch('syncAllProviders', true)"))

// ---- a push/pull answer must read as a verdict, not an English dump ---------
// It used to print the host's whole summary in English. Now: did it work, and
// if not why — with the raw answer folded away for when it is actually needed.
const okOutput = {
  ok: true,
  title: '推送成功',
  lines: ['已把 3 个文件（1.2 KB）上传到网盘', '供应商白名单：mine'],
  detail: 'Pushed 3 file(s), 1258 bytes to\n  https://dav.example.com/me/dsh-mini-sync',
}
stateQueue = [loadedState, loadedDraft, null, okOutput, null, null, null, null, null]
let okTree
let okError
try {
  okTree = Component({})
} catch (error) {
  okError = error
}
stateQueue = []
check('renders a success answer without throwing', !okError, okError ? okError.message : '')
const okText = JSON.stringify(okTree ?? {})
check('success box leads with the verdict', okText.includes('推送成功') && okText.includes('上传到网盘'))
check('success box is styled as a success', okText.includes('mmsx-result-ok'))
check('raw English is carried as collapsed detail', okText.includes('Pushed 3 file(s)'))
check('the details labels are the Chinese ones', source.includes("'原始输出'") && source.includes("'原始信息'"))

const failMessage = 'getaddrinfo ENOTFOUND dav.example.com'
stateQueue = [loadedState, loadedDraft, null, null, failMessage, null, null, null, null]
let failTree
let failError
try {
  failTree = Component({})
} catch (error) {
  failError = error
}
stateQueue = []
check('renders a failure answer without throwing', !failError, failError ? failError.message : '')
const failText = JSON.stringify(failTree ?? {})
check('failure box explains the reason in Chinese', failText.includes('域名解析不出来'))
check('failure box keeps the raw message one click away', failText.includes('ENOTFOUND') && failText.includes('原始信息'))
check('failure box is styled as a failure', failText.includes('mmsx-result-fail'))
check('the page no longer dumps the host summary', !source.includes('setOutput({ text: result.summary })') && source.includes('describePush(') && source.includes('describePull('))

// ---- the file list folds instead of running for hundreds of lines ----------
// codex-skills alone can be hundreds of paths; as pills that made the page
// unusable. Collapsed by default: one button with the count plus per-group
// totals. Expanded: groups, each in its own scroll box.
check('file list starts collapsed', loadedText.includes('展开全部 4 个文件'))
check('collapsed list still shows the group counts', loadedText.includes('配置 1 · 技能 1 · Codex 技能 1 · 根目录文件 1'))
check('collapsed list renders no file paths', !loadedText.includes('codex-skills/README.md'))

const openDraft = { ...loadedDraft }
stateQueue = [loadedState, openDraft, null, null, null, null, null, null, null, true]
let openTree
let openError
try {
  openTree = Component({})
} catch (error) {
  openError = error
}
stateQueue = []
check('renders the expanded file list without throwing', !openError, openError ? openError.message : '')
const openText = JSON.stringify(openTree ?? {})
check('expanded list offers the collapse control', openText.includes('收起清单'))
check('expanded list carries the grouped paths', openText.includes('codex-skills/README.md') && openText.includes('Codex 技能') && openText.includes('根目录文件'))

// The stylesheet must ship as a component-local <style> element, not a global
// install — that is what keeps unload clean and avoids the removed styles API.
const collect = (node, out) => {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node.children)) node.children.forEach((child) => collect(child, out))
  if (node.type === 'style') out.push(node)
  return out
}
const styleNodes = tree ? collect(tree, []) : []
check('ships styles as a component-local <style> element', styleNodes.length === 1, `${styleNodes.length} found`)
const stylesheet = String(styleNodes[0]?.children?.[0] ?? '')
check('stylesheet references theme tokens', stylesheet.includes('--dsw-alias-'))

// Regression: these aliases do not exist in Harness. Using them made every colour
// fall through to a light-theme literal, so dark mode rendered dark-on-dark inputs.
for (const token of [
  '--dsw-alias-label-primary',
  '--dsw-alias-label-secondary',
  '--dsw-alias-label-tertiary',
  '--dsw-alias-settings-card-fill',
  '--dsw-alias-bg-base',
  '--dsw-alias-border-l2',
  '--dsw-alias-state-business-primary',
]) {
  check(`stylesheet uses the real token ${token}`, stylesheet.includes(token))
}
for (const stale of [
  '--dsw-alias-text-primary',
  '--dsw-alias-text-secondary',
  '--dsw-alias-text-tertiary',
  '--dsw-alias-bg-elevated',
  '--dsw-alias-border-subtle',
  '--dsw-alias-accent-primary',
  '--dsw-alias-bg-muted',
]) {
  check(`stylesheet dropped the nonexistent token ${stale}`, !stylesheet.includes(stale))
}

// The encryption passphrase is optional, and plugins can be restored on pull.
check('offers an explicit encryption toggle', source.includes("label: '加密上传'"))
check('passphrase field says it is optional', source.includes('留空则不加密'))
check('offers plugin install on pull', source.includes('拉取时安装缺失插件'))
check('shows the local plugin inventory', source.includes('本机插件'))
check('has an inline delete confirmation', source.includes('确认删除'))
check('reads the remote file list through the page API', source.includes("call('files')"))
check('deletes a remote file through the page API', source.includes("call('delete', { name: file.path })"))

// ---- the shipped file must not reach for absent globals ---------------------
check('does not touch document.body', !source.includes('document.body'))
check('does not require a Harness Client package', !source.includes("@deepseek-ai/dsh-client-ui-primitives"))

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length) process.exitCode = 1