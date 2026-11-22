/// <reference path="./types.d.ts" />
/**
 * dsh-mini-sync settings page.
 *
 * Renders one settings section. All reads and writes go through this package's own
 * same-origin route (`/dsh-mini-sync/api`), so the page never imports a Harness Client
 * package and never touches another plugin's DOM.
 */
window.__ModuleLoader__.load({
  id: 'dsh-mini-sync',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useCallback } = React

    // The desktop renderer is served from a custom scheme, so a page-relative path
    // does not always reach the Host. Try the shared /api channel first (the one the
    // app itself uses), then a direct route on the host origin.
    const ENDPOINTS = ['/api/dsh-mini-sync', '/dsh-mini-sync/api']
    let endpoint = null

    async function callAt(url, action, payload) {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...(payload ?? {}) }),
      })
      const text = await response.text()
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} @ ${url}${text ? `: ${text.slice(0, 120)}` : ''}`)
      }
      let body
      try {
        body = JSON.parse(text)
      } catch {
        throw new Error(`非 JSON 响应 @ ${url}（${text.length} 字节）`)
      }
      if (!body.ok) throw new Error(body.error ?? 'request failed')
      return body.value
    }

    async function call(action, payload) {
      if (endpoint) return callAt(endpoint, action, payload)
      const failures = []
      for (const candidate of ENDPOINTS) {
        try {
          const value = await callAt(candidate, action, payload)
          endpoint = candidate
          return value
        } catch (error) {
          failures.push(error instanceof Error ? error.message : String(error))
        }
      }
      throw new Error(failures.join(' ／ '))
    }

    // ---- styles -------------------------------------------------------
    // Real DSH theme aliases only. The previous names (--dsw-alias-text-primary,
    // --dsw-alias-bg-elevated, …) do not exist in Harness, so every colour fell
    // through to a light-theme literal: in dark mode the inputs turned near-black
    // while their text stayed dark. These aliases are the ones the app itself
    // redefines under body[data-ds-dark-theme], so the page follows the theme.
    const CSS = `
.mmsx-root { display:flex; flex-direction:column; gap:18px; padding:4px 0 32px; color:var(--dsw-alias-label-primary,#1f2328); font-size:13px; }
.mmsx-card { border:1px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l1,#e3e6ea)); border-radius:10px; padding:16px;
  background:var(--dsw-alias-settings-card-fill,var(--dsw-alias-bg-layer-2,#fff)); }
.mmsx-card h3 { margin:0 0 12px; font-size:13px; font-weight:600; letter-spacing:.01em; color:var(--dsw-alias-label-primary,#1f2328); }
.mmsx-row { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:7px 0; }
.mmsx-row + .mmsx-row { border-top:1px solid var(--dsw-alias-border-l1,#f0f2f4); }
.mmsx-label { flex:0 0 190px; color:var(--dsw-alias-label-secondary,#5b6470); }
.mmsx-grow { flex:1 1 auto; min-width:0; }
.mmsx-input { width:100%; box-sizing:border-box; padding:6px 9px; font:inherit; color:var(--dsw-alias-label-primary,#1f2328);
  background:var(--dsw-alias-bg-base,#fff); border:1px solid var(--dsw-alias-border-l2,#d5dae0); border-radius:7px; }
.mmsx-input::placeholder { color:var(--dsw-alias-label-tertiary,#8a929c); opacity:1; }
.mmsx-input:focus { outline:2px solid var(--dsw-alias-state-business-primary,#3b82f6); outline-offset:-1px; }
.mmsx-hint { color:var(--dsw-alias-label-tertiary,#8a929c); font-size:12px; margin-top:4px; line-height:1.5; }
.mmsx-btn { display:inline-flex; align-items:center; gap:6px; padding:6px 13px; font:inherit; font-weight:500; cursor:pointer;
  color:var(--dsw-alias-label-primary,#1f2328); background:var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-base,#fff));
  border:1px solid var(--dsw-alias-border-l2,#d5dae0); border-radius:7px; }
.mmsx-btn:hover:not(:disabled) { background:var(--dsw-alias-interactive-bg-hover,#f4f6f8); }
.mmsx-btn:disabled { opacity:.5; cursor:not-allowed; }
.mmsx-btn-primary { color:var(--dsw-alias-label-primary-foreground,#fff); background:var(--dsw-alias-state-business-primary,#3b82f6); border-color:transparent; }
.mmsx-btn-primary:hover:not(:disabled) { background:var(--dsw-alias-state-business-primary,#3b82f6); filter:brightness(.93); }
.mmsx-btn-danger { color:var(--dsw-alias-state-error-primary,#c0392b); }
.mmsx-actions { display:flex; flex-wrap:wrap; gap:8px; }
.mmsx-pill { display:inline-block; padding:1px 8px; border-radius:999px; font-size:11px; font-weight:500;
  background:var(--dsw-alias-bg-layer-3,#eef1f4); color:var(--dsw-alias-label-secondary,#5b6470); }
.mmsx-pill-warn { background:var(--dsw-alias-state-warn-tertiary,#fff4e0); color:var(--dsw-alias-label-primary,#1f2328); }
.mmsx-pill-ok { background:var(--dsw-alias-state-success-tertiary,#e8f6ee); color:var(--dsw-alias-label-primary,#1f2328); }
.mmsx-model { display:flex; align-items:center; gap:8px; padding:3px 0 3px 22px; font-size:12px;
  color:var(--dsw-alias-label-secondary,#5b6470); }
.mmsx-prov { display:flex; align-items:center; gap:10px; padding:8px 0; }
.mmsx-prov + .mmsx-prov { border-top:1px solid var(--dsw-alias-border-l1,#f0f2f4); }
.mmsx-check { width:15px; height:15px; accent-color:var(--dsw-alias-state-business-primary,#3b82f6); cursor:pointer; flex:0 0 auto; }
.mmsx-code { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:11.5px;
  color:var(--dsw-alias-label-tertiary,#8a929c); }
.mmsx-groups { display:flex; flex-direction:column; gap:10px; margin-top:10px; max-height:320px; overflow:auto; padding:2px; }
.mmsx-group-head { font-size:11.5px; color:var(--dsw-alias-label-tertiary,#8a929c); margin-bottom:4px; }
.mmsx-filelist { display:flex; flex-wrap:wrap; gap:6px; }
.mmsx-file-row { display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:8px;
  background:var(--dsw-alias-bg-layer-3,#f7f9fb); border:1px solid var(--dsw-alias-border-l1,#e3e6ea); }
.mmsx-file-row + .mmsx-file-row { margin-top:8px; }
.mmsx-file-main { flex:1 1 auto; min-width:0; }
.mmsx-file-name { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; font-size:12px;
  color:var(--dsw-alias-label-primary,#1f2328); overflow-wrap:anywhere; }
.mmsx-file-meta { display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-top:3px;
  font-size:11px; color:var(--dsw-alias-label-tertiary,#8a929c); }
.mmsx-file-actions { display:flex; align-items:center; gap:6px; flex:0 0 auto; }
.mmsx-btn-icon { width:30px; height:30px; padding:0; justify-content:center; border-radius:999px; }
.mmsx-btn-trash { color:var(--dsw-alias-state-error-primary,#c0392b);
  background:color-mix(in srgb, var(--dsw-alias-state-error-primary,#c0392b) 14%, transparent);
  border-color:transparent; }
.mmsx-btn-trash:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-state-error-primary,#c0392b) 24%, transparent); }
.mmsx-out { margin:0; padding:10px 12px; white-space:pre-wrap; word-break:break-word; font-family:ui-monospace,SFMono-Regular,Menlo,monospace;
  font-size:11.5px; line-height:1.55; color:var(--dsw-alias-label-primary,#1f2328); background:var(--dsw-alias-bg-base,#f7f9fb);
  border:1px solid var(--dsw-alias-border-l1,#e3e6ea); border-radius:8px; max-height:280px; overflow:auto; }
.mmsx-out-error { color:var(--dsw-alias-state-error-primary,#a3271b);
  background:color-mix(in srgb, var(--dsw-alias-state-error-primary,#c0392b) 10%, transparent);
  border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary,#c0392b) 35%, transparent); }
.mmsx-muted { color:var(--dsw-alias-label-tertiary,#8a929c); }
.mmsx-toggle { display:flex; align-items:center; gap:8px; cursor:pointer; user-select:none; }
.mmsx-empty { padding:12px; color:var(--dsw-alias-label-tertiary,#8a929c); text-align:center; }
.mmsx-result { margin-top:12px; padding:12px 14px; border-radius:9px; border:1px solid var(--dsw-alias-border-l1,#e3e6ea);
  background:var(--dsw-alias-bg-layer-2,#fbfcfd); }
.mmsx-result-ok { border-color:color-mix(in srgb, var(--dsw-alias-state-success-primary,#1a7f37) 30%, transparent);
  background:color-mix(in srgb, var(--dsw-alias-state-success-primary,#1a7f37) 8%, transparent); }
.mmsx-result-fail { border-color:color-mix(in srgb, var(--dsw-alias-state-error-primary,#c0392b) 35%, transparent);
  background:color-mix(in srgb, var(--dsw-alias-state-error-primary,#c0392b) 8%, transparent); }
.mmsx-result-head { font-weight:600; font-size:13px; margin-bottom:5px; }
.mmsx-result-line { font-size:12.5px; line-height:1.65; color:var(--dsw-alias-label-secondary,#5b6470); }
.mmsx-details { margin-top:8px; }
.mmsx-details summary { cursor:pointer; font-size:11.5px; color:var(--dsw-alias-label-tertiary,#8a929c); }
.mmsx-details .mmsx-out { margin-top:6px; }
`

    // ---- small controls ------------------------------------------------
    function Row({ label, hint, children }) {
      return h('div', { className: 'mmsx-row' },
        h('div', { className: 'mmsx-label' }, label),
        h('div', { className: 'mmsx-grow' },
          children,
          hint ? h('div', { className: 'mmsx-hint' }, hint) : null))
    }

    function Field({ label, hint, value, onChange, type, placeholder, ...rest }) {
      return h(Row, { label, hint },
        h('input', {
          className: 'mmsx-input',
          type: type ?? 'text',
          value: value ?? '',
          placeholder,
          onChange: (e) => onChange(e.target.value),
          ...rest,
        }))
    }

    function Toggle({ label, hint, checked, onChange }) {
      return h(Row, { label, hint },
        h('label', { className: 'mmsx-toggle' },
          h('input', {
            className: 'mmsx-check', type: 'checkbox',
            checked: Boolean(checked),
            onChange: (e) => onChange(e.target.checked),
          }),
          h('span', null, checked ? '已开启' : '已关闭')))
    }

    /** The one place a push/pull answer is shown: a verdict, a few lines, raw on demand. */
    function ResultBox({ kind, title, lines, detail, detailLabel }) {
      return h('div', { className: `mmsx-result mmsx-result-${kind}` },
        h('div', { className: 'mmsx-result-head' }, title),
        ...(lines ?? []).map((line, index) => h('div', { key: index, className: 'mmsx-result-line' }, line)),
        detail
          ? h('details', { className: 'mmsx-details' },
            h('summary', null, detailLabel ?? '原始输出'),
            h('pre', { className: 'mmsx-out' }, detail))
          : null)
    }

    /** The file list, grouped by where a file comes from; scrolls inside its card. */
    function FileGroups({ groups }) {
      return h('div', { className: 'mmsx-groups' },
        ...groups.map(([label, items]) => h('div', { key: label },
          h('div', { className: 'mmsx-group-head' }, label + ' · ' + items.length + ' 个'),
          h('div', { className: 'mmsx-filelist' },
            ...items.map((file) => h('span', { key: file, className: 'mmsx-pill' }, file))))))
    }

    function TrashIcon() {
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round',
        strokeLinejoin: 'round', 'aria-hidden': 'true',
      },
      h('path', { d: 'M3 6h18' }),
      h('path', { d: 'M8 6V4h8v2' }),
      h('path', { d: 'M19 6l-1 14H6L5 6' }),
      h('path', { d: 'M10 11v6M14 11v6' }))
    }

    const formatBytes = (size) => {
      if (typeof size !== 'number' || !Number.isFinite(size)) return ''
      if (size < 1024) return `${size} B`
      if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
      return `${(size / (1024 * 1024)).toFixed(1)} MB`
    }

    const formatTime = (value) => {
      if (!value) return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      return date.toLocaleString('zh-CN', { hour12: false })
    }

    // ---- result text ---------------------------------------------------
    // The host answers in English and lists every field it knows. The page only
    // has to answer two questions: did it work, and if not, why. The full answer
    // is one click away under 原始输出, so nothing is lost by keeping it short.
    const ERROR_HINTS = [
      [/WebDAV URL is not configured/i, '还没有填 WebDAV 地址，先在「连接」里填好'],
      [/WebDAV password is missing/i, '还没有填网盘密码'],
      [/Could not decrypt the remote payload/i, '口令不对，解不开远端那份文件'],
      [/Remote payload is encrypted but no passphrase is configured/i, '远端文件是加密的，本机还没填口令'],
      [/No remote payload|no payload at/i, '远端还没有同步文件，先在另一台机器上推送一次'],
      [/not valid JSON/i, '远端文件内容坏了，不是有效的配置'],
      [/is not a dsh-mini-sync payload/i, '远端那个文件不是这个插件写的'],
      [/\b401\b|Unauthorized/i, '网盘拒绝登录：用户名或密码不对'],
      [/\b403\b|Forbidden/i, '网盘拒绝访问：这个账号没有该目录的权限'],
      [/\b404\b|Not Found/i, '网盘上找不到这个目录，检查地址里的路径'],
      [/ENOTFOUND|getaddrinfo|EAI_AGAIN/i, '域名解析不出来：地址可能写错，或当前网络/代理不可用'],
      [/ECONNREFUSED/i, '对方拒绝连接：地址或端口不对'],
      [/ETIMEDOUT|timed out|timeout/i, '连接超时：网络或代理不通'],
      [/certificate|self[- ]signed|CERT_/i, '证书校验失败，可能是自建服务器用了自签名证书'],
      [/EACCES|EPERM|permission denied/i, '没有写入权限，文件被占用或被系统保护'],
      [/ENOSPC/i, '磁盘空间不够'],
    ]

    /** One Chinese sentence for the failure; the raw message stays under 原始信息. */
    const explainError = (message) => {
      const text = String(message ?? '').trim()
      if (!text) return '没有返回具体原因'
      for (const [pattern, hint] of ERROR_HINTS) if (pattern.test(text)) return hint
      return text.length > 160 ? `${text.slice(0, 160)}…` : text
    }

    // The host's notes are English diagnostics; only the ones with a plain
    // meaning get a line of their own. The rest stay in 原始输出.
    const NOTE_HINTS = [
      [/^Provider whitelist kept: (.*)$/i, (m) => `供应商白名单：${m[1]}`],
      [/^Not synced \(not in syncProviders\): (.*)$/i, (m) => `未同步（不在白名单里）：${m[1]}`],
      [/^Nothing else in providers was excluded\.$/i, () => '其余供应商都已包含'],
      [/^syncProviders is empty and syncAllProviders is off.*$/i, () => '已选「都不选」，这次不携带任何供应商配置'],
      [/^Warning: syncProviders matched no provider.*$/i, () => '提醒：白名单没有匹配到任何供应商'],
      [/^Base URLs rewritten: (.*)$/i, (m) => `供应商地址已改写：${m[1]}`],
      [/^Warning: these base URLs point at a loopback address/i, () => '提醒：有供应商地址是本机回环地址，换机器后连不上'],
      [/^A loopback address only works on the machine that wrote it.*$/i, () => '回环地址只在本机有效，可在「地址改写」里换成其他机器能访问的地址'],
      [/^Skipped: (.*)$/i, (m) => `跳过：${m[1]}`],
      [/^merged \d+ whitelisted provider/i, () => '已合并白名单供应商，其余本机供应商保持不变'],
      [/no whitelisted provider present locally/i, () => '白名单供应商本机没有，本机供应商保持不变'],
      [/^applied synced preference\(s\): (.*)$/i, (m) => `已应用同步来的偏好：${m[1]}`],
      [/^kept (\d+) machine-local plugin link\(s\)/i, (m) => `保留 ${m[1]} 个仅本机的插件链接`],
      [/^dropped bundle selection\(s\)/i, () => '清掉了本机无法解析的插件选择'],
    ]

    const translateNote = (note) => {
      const text = String(note ?? '')
      for (const [pattern, make] of NOTE_HINTS) {
        const matched = text.match(pattern)
        if (matched) return make(matched)
      }
      return null
    }

    // Hundreds of skill files would turn into hundreds of pills. Bucket them so
    // the page shows counts first and the paths only when asked for.
    const SYNC_FILE_GROUPS = [
      [/^profile\//, '配置'],
      [/^skills\//, '技能'],
      [/^codex-skills\//, 'Codex 技能'],
      [/^dsh-mini-sync\//, '同步设置'],
    ]

    const groupSyncFiles = (files) => {
      const buckets = new Map()
      for (const file of files ?? []) {
        const hit = SYNC_FILE_GROUPS.find(([pattern]) => pattern.test(file))
        const label = hit ? hit[1] : '根目录文件'
        if (!buckets.has(label)) buckets.set(label, [])
        buckets.get(label).push(file)
      }
      const order = [...SYNC_FILE_GROUPS.map(([, label]) => label), '根目录文件']
      return order.filter((label) => buckets.has(label)).map((label) => [label, buckets.get(label)])
    }

    const PULL_ACTIONS = {
      created: '新增', 'would-create': '新增',
      updated: '更新', 'would-update': '更新',
      adopted: '首次采用', 'would-adopt': '首次采用',
      identical: '无需改动',
      forced: '已强制覆盖', 'would-force': '将强制覆盖',
      conflict: '本机改过，已跳过',
    }

    const describePush = (result) => {
      const plugins = result?.plugins ?? {}
      const lines = []
      if (typeof result?.pushed === 'number') {
        const size = formatBytes(result.bytes)
        lines.push(`已把 ${result.pushed} 个文件${size ? `（${size}）` : ''}上传到网盘`)
      }
      if (result?.encrypted === false) lines.push('这次是明文上传，远端文件里能直接看到 API Key')
      const localOnly = plugins.localOnly?.length ?? 0
      if (typeof plugins.total === 'number') {
        lines.push(`插件清单 ${plugins.total} 个，其中 ${plugins.portable ?? 0} 个换机器也能装${localOnly ? `，${localOnly} 个仅本机可用` : ''}`)
      }
      if (result?.pruned) lines.push(`顺手清掉了 ${result.pruned} 个更早的远端版本`)
      for (const note of result?.notes ?? []) {
        const line = translateNote(note)
        if (line) lines.push(line)
      }
      return { ok: true, title: '推送成功', lines, detail: result?.summary }
    }

    const describePull = (result, preview) => {
      if (result?.missing) {
        return {
          ok: true,
          title: '远端还没有配置',
          lines: ['先在已经配好的机器上点「立即推送」，这台机器再拉取。'],
        }
      }
      const changes = result?.changes ?? []
      const counts = new Map()
      for (const change of changes) {
        const label = PULL_ACTIONS[change.action] ?? change.action
        counts.set(label, (counts.get(label) ?? 0) + 1)
      }
      const lines = [`来自 ${result?.device || '另一台机器'} · ${formatTime(result?.createdAt) || '时间未知'} · 共 ${changes.length} 个文件`]
      if (preview) lines.push('只做了对照，没有写任何文件')
      else lines.push(`已写入 ${result?.written?.length ?? 0} 个文件，被替换的旧文件都留了 .bak 备份`)
      const countsLine = [...counts].map(([label, n]) => `${label} ${n}`).join(' · ')
      if (countsLine) lines.push(countsLine)
      if (counts.has('本机改过，已跳过')) lines.push('这些文件本机改过，没有覆盖；确实要用远端版本，需要在工具里带 force 拉取')
      const plugins = result?.plugins
      if (plugins?.declared) {
        const bits = [`已装 ${plugins.present?.length ?? 0}`, `缺失 ${plugins.missing?.length ?? 0}`]
        if (plugins.localOnly?.length) bits.push(`仅本机可用 ${plugins.localOnly.length}`)
        lines.push(`插件：${bits.join(' · ')}`)
        for (const entry of plugins.missing ?? []) lines.push(`  缺失 ${entry.name}`)
        if (plugins.install?.installed?.length) {
          const restart = plugins.install.installed.filter((entry) => entry.application === 'restart-required').length
          lines.push(`已安装 ${plugins.install.installed.length} 个插件${restart ? '，重启 DSH 后生效' : ''}`)
        }
        for (const entry of plugins.install?.failed ?? []) lines.push(`  安装失败 ${entry.name}：${entry.error}`)
      }
      for (const note of result?.merged ?? []) {
        const line = translateNote(note)
        if (line) lines.push(line)
      }
      return { ok: true, title: preview ? '预览完成' : '拉取成功', lines, detail: result?.summary }
    }

    const FILE_KIND_LABEL = { payload: '配置', history: '历史版本', file: '其他' }

    // ---- page ----------------------------------------------------------
    function MiniSyncSettings() {
      const [state, setState] = useState(null)
      const [draft, setDraft] = useState({})
      const [busy, setBusy] = useState(null)
      const [output, setOutput] = useState(null)
      const [error, setError] = useState(null)
      const [remote, setRemote] = useState(null)
      const [remoteBusy, setRemoteBusy] = useState(null)
      const [remoteError, setRemoteError] = useState(null)
      const [confirmDelete, setConfirmDelete] = useState(null)
      const [filesOpen, setFilesOpen] = useState(false)

      const load = useCallback(async () => {
        setError(null)
        try {
          const value = await call('inspect')
          setState(value)
          setDraft({
            url: value.url,
            username: value.username,
            remoteDir: value.remoteDir,
            intervalMinutes: value.intervalMinutes,
            keepVersions: value.keepVersions,
            includeCredentials: value.includeCredentials,
            includeSkills: value.includeSkills,
            includeCodexSkills: value.includeCodexSkills,
            pullOnStart: value.pullOnStart,
            encrypt: value.encrypt,
            installPlugins: value.installPlugins,
            syncAllProviders: value.syncAllProviders === true,
            syncProviders: value.syncProviders,
            rewriteBaseURL: value.rewriteBaseURL,
            password: '',
            passphrase: '',
          })
        } catch (e) {
          setError(e.message)
        }
      }, [])

      useEffect(() => { load() }, [load])

      const patch = (key, value) => setDraft((d) => ({ ...d, [key]: value }))

      const loadRemote = async () => {
        setRemoteBusy('list')
        setRemoteError(null)
        try {
          setRemote(await call('files'))
          setConfirmDelete(null)
        } catch (e) {
          setRemoteError(e.message)
        } finally {
          setRemoteBusy(null)
        }
      }

      const removeRemote = async (file) => {
        setRemoteBusy(`delete:${file.path}`)
        setRemoteError(null)
        try {
          await call('delete', { name: file.path })
          setConfirmDelete(null)
          await loadRemote()
        } catch (e) {
          setRemoteError(e.message)
        } finally {
          setRemoteBusy(null)
        }
      }

      const run = async (label, fn) => {
        setBusy(label)
        setError(null)
        setOutput(null)
        try {
          const result = await fn()
          setOutput(result ?? { ok: true, title: '完成', lines: [] })
          await load()
          if (remote !== null) await loadRemote()
        } catch (e) {
          setError(e?.message ? String(e.message) : String(e))
        } finally {
          setBusy(null)
        }
      }

      const save = () => run('save', async () => {
        const payload = { ...draft }
        if (!payload.password) delete payload.password
        if (!payload.passphrase) delete payload.passphrase
        const result = await call('save', { settings: payload })
        return { ok: true, title: '设置已保存', lines: [`配置文件：${result.settingsPath}`] }
      })

      // Provider whitelist helpers. `syncAllProviders` is a setting of its own
      // because an empty list also has to be able to mean "none": when it only
      // meant "everything", clearing the last checkbox brought the full list
      // back, so the providers could never all be turned off.
      const selected = new Set(draft.syncProviders ?? [])
      const isAll = draft.syncAllProviders === true
      const setProviders = (next) => setDraft((d) => ({
        ...d,
        syncProviders: next,
        syncAllProviders: false,
      }))

      const toggleProvider = (id) => {
        if (isAll) {
          // Every provider is checked in "all" mode, so unchecking one leaves
          // the explicit remainder — the only shape a whitelist can take.
          setProviders((state.providers ?? []).map((provider) => provider.id).filter((pid) => pid !== id))
          return
        }
        const next = new Set(selected)
        if (next.has(id)) {
          next.delete(id)
          // Dropping the provider should also drop its per-model entries.
          for (const entry of [...next]) {
            if (typeof entry === 'string' && entry.startsWith(`${id}/`)) next.delete(entry)
          }
        } else {
          // A provider-level entry supersedes its per-model entries.
          for (const entry of [...next]) {
            if (typeof entry === 'string' && entry.startsWith(`${id}/`)) next.delete(entry)
          }
          next.add(id)
        }
        setProviders([...next])
      }

      const toggleModel = (providerId, modelId, providerChecked) => {
        const key = `${providerId}/${modelId}`
        const next = new Set(selected)
        if (next.has(key)) {
          next.delete(key)
          setProviders([...next])
          return
        }
        // Selecting one model of a wholly-included provider = switch to per-model.
        next.delete(providerId)
        next.add(key)
        setProviders([...next])
        void providerChecked
      }

      if (error && !state) {
        return h('div', { className: 'mmsx-root' },
          h('style', { key: 'mmsx-styles' }, CSS),
          h(ResultBox, {
            kind: 'fail',
            title: '读取状态失败',
            lines: [explainError(error)],
            detail: error,
            detailLabel: '原始信息',
          }),
          h('div', { className: 'mmsx-actions', style: { marginTop: 12 } },
            h('button', { className: 'mmsx-btn', onClick: load }, '重试')))
      }
      if (!state) {
        return h('div', { className: 'mmsx-root mmsx-muted' },
          h('style', { key: 'mmsx-styles' }, CSS), '正在读取…')
      }

      const secretHint = (set) => (set ? '已保存在凭据库（留空则不修改）' : '尚未设置')
      const fileGroups = groupSyncFiles(state.files)
      const fileGroupSummary = fileGroups.map(([label, items]) => `${label} ${items.length}`).join(' · ')

      // Mirrors the Host's resolution so the address previews before saving.
      const targetPreview = (() => {
        const base = String(draft.url ?? '').trim().replace(/\/+$/, '')
        if (!base) return ''
        const dir = String(draft.remoteDir ?? '').replace(/^\/+|\/+$/g, '') || 'dsh-mini-sync'
        const folder = base.toLowerCase().endsWith(`/${dir.toLowerCase()}`) ? base : `${base}/${dir}`
        return `${folder}/config.json`
      })()

      return h('div', { className: 'mmsx-root' },
        // Component-local stylesheet: unmounting this element removes it, so no
        // global stylesheet is installed and nothing leaks between slots.
        h('style', { key: 'mmsx-styles' }, CSS),

        // ---- connection ----
        h('div', { className: 'mmsx-card' },
          h('h3', null, '连接'),
          h(Field, {
            label: 'WebDAV 地址', value: draft.url,
            onChange: (v) => patch('url', v),
            placeholder: 'https://dav.example.com/remote.php/dav/files/me/',
            hint: '直接粘你的 WebDAV 目录地址即可，末尾斜杠可有可无。',
          }),
          h(Field, {
            label: '用户名', value: draft.username,
            onChange: (v) => patch('username', v),
            placeholder: '留空表示匿名访问',
          }),
          h(Field, {
            label: '密码', type: 'password', value: draft.password,
            onChange: (v) => patch('password', v),
            placeholder: secretHint(state.passwordSet),
            hint: '只写入 DSH 凭据库，不会进入任何配置文件。',
          }),
          h(Field, {
            label: '加密口令', type: 'password', value: draft.passphrase,
            onChange: (v) => patch('passphrase', v),
            placeholder: state.passphraseSet ? secretHint(true) : '可选——留空则不加密',
            hint: '可选。填写后 API Key 以 AES-256-GCM 加密才上传，换机时输入同一口令即可解密；留空则远端为明文。',
          }),
          h(Toggle, {
            label: '加密上传', checked: draft.encrypt,
            onChange: (v) => patch('encrypt', v),
            hint: !draft.encrypt
              ? '已关闭。远端文件是明文，拿到文件的人可以直接看到 API Key。'
              : (draft.passphrase || state.passphraseSet)
                ? '使用上面的口令加密；换到另一台机器时输入同一口令才能解密。'
                : '还没有口令，将以明文上传。填写口令后自动改为加密。',
          }),
          h(Row, {
            label: '存放位置',
            hint: '子文件夹自动创建，你不用建也不用填。',
          }, h('div', {
            className: 'mmsx-code',
            style: { wordBreak: 'break-all', lineHeight: 1.5 },
          }, targetPreview || '（填入地址后显示）')))

        // ---- schedule & retention ----
        , h('div', { className: 'mmsx-card' },
          h('h3', null, '同步节奏'),
          h(Row, {
            label: '自动同步间隔',
            hint: draft.intervalMinutes > 0
              ? `每 ${draft.intervalMinutes} 分钟自动推送一次`
              : '0 = 只在手动点击时同步',
          }, h('div', { className: 'mmsx-actions' },
            ...[0, 15, 30, 60, 180].map((m) => h('button', {
              key: m,
              className: `mmsx-btn${draft.intervalMinutes === m ? ' mmsx-btn-primary' : ''}`,
              onClick: () => patch('intervalMinutes', m),
            }, m === 0 ? '关闭' : `${m} 分钟`)),
            h('input', {
              className: 'mmsx-input', type: 'text', inputMode: 'numeric',
              'aria-label': '自定义同步间隔（分钟）', style: { width: 96 },
              value: draft.intervalMinutes,
              onChange: (e) => patch('intervalMinutes', Number(String(e.target.value).replace(/\D+/g, '')) || 0),
            }))),
          h(Row, {
            label: '远端保留',
            hint: draft.keepVersions > 0
              ? `保留最近 ${draft.keepVersions} 个历史版本，更旧的自动删除`
              : '只保留一个文件，每次原地覆盖——不会在网盘里堆积',
          }, h('div', { className: 'mmsx-actions' },
            ...[0, 3, 5, 10].map((n) => h('button', {
              key: n,
              className: `mmsx-btn${draft.keepVersions === n ? ' mmsx-btn-primary' : ''}`,
              onClick: () => patch('keepVersions', n),
            }, n === 0 ? '仅一个文件' : `${n} 个版本`)),
            h('input', {
              className: 'mmsx-input', type: 'text', inputMode: 'numeric',
              'aria-label': '自定义保留版本数', style: { width: 96 },
              value: draft.keepVersions,
              onChange: (e) => patch('keepVersions', Number(String(e.target.value).replace(/\D+/g, '')) || 0),
            }))))

        // ---- content ----
        , h('div', { className: 'mmsx-card' },
          h('h3', null, '同步内容'),
          h(Toggle, {
            label: '包含 API 凭据', checked: draft.includeCredentials,
            onChange: (v) => patch('includeCredentials', v),
            hint: '把 .credentials.yaml 一并上传；开启加密时受同一层保护，换机后无需重填 API Key。',
          }),
          h(Toggle, {
            label: '包含技能目录', checked: draft.includeSkills,
            onChange: (v) => patch('includeSkills', v),
            hint: '同步 ~/.dsh/skills 下的文本文件。',
          }),
          h(Toggle, {
            label: '包含 Codex 技能目录', checked: draft.includeCodexSkills,
            onChange: (v) => patch('includeCodexSkills', v),
            hint: '同步 Codex 的 skills 目录（纯文本，不建链接）；配合 dsh-codex-share，换机后 DSH 仍能读到同一份技能。',
          }),
          h(Toggle, {
            label: '启动时自动拉取', checked: draft.pullOnStart,
            onChange: (v) => patch('pullOnStart', v),
            hint: '插件加载时应用远端配置；开启前请先确认远端内容是你想要的。',
          }),
          h('div', { className: 'mmsx-row' },
            h('div', { className: 'mmsx-label' }, '本次会同步'),
            h('div', { className: 'mmsx-grow' },
              state.files.length
                ? h('div', null,
                  h('div', { className: 'mmsx-actions' },
                    h('button', {
                      className: 'mmsx-btn',
                      onClick: () => setFilesOpen((open) => !open),
                    }, filesOpen ? '收起清单' : '展开全部 ' + state.files.length + ' 个文件'),
                    h('span', { className: 'mmsx-muted' }, fileGroupSummary)),
                  filesOpen
                    ? h(FileGroups, { groups: fileGroups })
                    : h('div', { className: 'mmsx-hint' }, '默认收起，免得几百行技能文件把页面撑长；核对时再展开。'))
                : h('span', { className: 'mmsx-muted' }, '无'),
              state.skipped.length
                ? h('div', { className: 'mmsx-hint' }, '跳过：' + state.skipped.join('、'))
                : null)))

        // ---- plugins ----
        , h('div', { className: 'mmsx-card' },
          h('h3', null, '插件'),
          h('div', { className: 'mmsx-hint', style: { marginTop: 0, marginBottom: 10 } },
            '插件清单随配置同步。带仓库地址的插件会在新机器上按清单装回；只在本机链接、没有仓库地址的插件会标为「本地」，需要手动安装。'),
          h(Toggle, {
            label: '拉取时安装缺失插件', checked: draft.installPlugins,
            onChange: (v) => patch('installPlugins', v),
            hint: state.canInstallPlugins
              ? '在「拉取并应用」时用 DSH 插件管理器安装远端清单里本机没有的插件；安装可能触发重启。'
              : '当前宿主没有可用的插件管理器，只能提示缺失，需手动运行 dsh plugin add。',
          }),
          h('div', { className: 'mmsx-row' },
            h('div', { className: 'mmsx-label' }, '本机插件'),
            h('div', { className: 'mmsx-grow' },
              (state.plugins ?? []).length
                ? h('div', { className: 'mmsx-actions' },
                  ...(state.plugins ?? []).map((p) => h('span', {
                    key: p.name,
                    className: `mmsx-pill${p.localOnly ? ' mmsx-pill-warn' : ''}`,
                    title: p.spec || '仅本机可用',
                  }, `${p.name}${p.version ? ` ${p.version}` : ''}${p.localOnly ? ' · 本地' : ''}`)))
                : h('span', { className: 'mmsx-muted' }, '无第三方插件'))))

        // ---- providers ----
        , h('div', { className: 'mmsx-card' },
          h('h3', null, '模型供应商'),
          h('div', { className: 'mmsx-hint', style: { marginTop: 0, marginBottom: 10 } },
            '其他软件也会往同一份配置里写供应商。勾选你真正想带到其他设备的那些；未勾选的不参与同步，本机配置也不会被改动。一个都不勾选，就不携带任何供应商配置。'),
          h('div', { className: 'mmsx-actions', style: { marginBottom: 8 } },
            h('span', {
              className: `mmsx-pill ${isAll ? 'mmsx-pill-warn' : 'mmsx-pill-ok'}`,
            }, isAll
              ? '当前：同步全部供应商'
              : (selected.size ? `当前：仅同步 ${selected.size} 项` : '当前：不同步任何供应商')),
            h('button', {
              className: `mmsx-btn${isAll ? ' mmsx-btn-primary' : ''}`,
              onClick: () => patch('syncAllProviders', true),
            }, '全部供应商'),
            h('button', {
              className: `mmsx-btn${!isAll && selected.size === 0 ? ' mmsx-btn-primary' : ''}`,
              onClick: () => setProviders([]),
            }, '都不选')),

          state.providers.length === 0
            ? h('div', { className: 'mmsx-empty' }, '没有找到供应商配置')
            : state.providers.map((provider) => {
              const providerChecked = isAll || selected.has(provider.id)
              return h('div', { key: provider.id },
                h('div', { className: 'mmsx-prov' },
                  h('input', {
                    className: 'mmsx-check', type: 'checkbox',
                    checked: providerChecked,
                    onChange: () => toggleProvider(provider.id),
                  }),
                  h('div', { style: { flex: 1, minWidth: 0 } },
                    h('div', null, provider.id,
                      provider.loopback
                        ? h('span', {
                          className: 'mmsx-pill mmsx-pill-warn',
                          style: { marginLeft: 8 },
                        }, '本机地址')
                        : null),
                    provider.baseURL
                      ? h('div', { className: 'mmsx-code' }, provider.baseURL)
                      : null)),
                ...(provider.models ?? []).map((modelId) => {
                  const key = `${provider.id}/${modelId}`
                  const modelChecked = isAll || selected.has(provider.id) || selected.has(key)
                  return h('label', { key: modelId, className: 'mmsx-model' },
                    h('input', {
                      className: 'mmsx-check', type: 'checkbox',
                      checked: modelChecked,
                      disabled: isAll || selected.has(provider.id),
                      onChange: () => toggleModel(provider.id, modelId, providerChecked),
                    }),
                    h('span', null, modelId))
                }))
            }),

          providerHasLoopback(state, draft)
            ? h('div', { className: 'mmsx-row' },
              h('div', { className: 'mmsx-label' }, '地址改写'),
              h('div', { className: 'mmsx-grow' },
                h('input', {
                  className: 'mmsx-input',
                  placeholder: '例如 127.0.0.1:10100 → gateway.lan:10100',
                  value: (draft.rewriteBaseURL?.[0]
                    ? `${draft.rewriteBaseURL[0].match}=${draft.rewriteBaseURL[0].replace}`
                    : ''),
                  onChange: (e) => {
                    const [match, replace] = String(e.target.value).split('=')
                    patch('rewriteBaseURL',
                      match && replace ? [{ match: match.trim(), replace: replace.trim() }] : [])
                  },
                }),
                h('div', { className: 'mmsx-hint' },
                  '本机地址（127.0.0.1 / localhost）只在写它的那台机器上有效。若各机器端口相同可留空；若共用一台网关，在这里填「原地址=新地址」。'),
                (draft.rewriteBaseURL?.length
                  ? h('button', {
                    className: 'mmsx-btn', style: { marginTop: 6 },
                    onClick: () => patch('rewriteBaseURL', []),
                  }, '清除改写')
                  : null)))
            : null)

        // ---- actions ----
        , h('div', { className: 'mmsx-card' },
          h('h3', null, '操作'),
          h('div', { className: 'mmsx-actions' },
            h('button', {
              className: 'mmsx-btn mmsx-btn-primary',
              disabled: busy !== null, onClick: save,
            }, busy === 'save' ? '保存中…' : '保存设置'),
            h('button', {
              className: 'mmsx-btn',
              disabled: busy !== null,
              onClick: () => run('push', async () => describePush(await call('push'))),
            }, busy === 'push' ? '推送中…' : '立即推送'),
            h('button', {
              className: 'mmsx-btn',
              disabled: busy !== null,
              onClick: () => run('preview', async () => {
                const r = await call('pull', { apply: false })
                return describePull(r, true)
              }),
            }, busy === 'preview' ? '读取中…' : '预览远端'),
            h('button', {
              className: 'mmsx-btn mmsx-btn-danger',
              disabled: busy !== null,
              onClick: () => run('apply', async () => {
                const r = await call('pull', {
                  apply: true,
                  installPlugins: Boolean(draft.installPlugins),
                })
                return describePull(r, false)
              }),
            }, busy === 'apply'
              ? '应用中…'
              : (draft.installPlugins ? '拉取、应用并装插件' : '拉取并应用'))),
          h('div', { className: 'mmsx-hint' },
            `上次推送：${state.lastPushAt ?? '从未'} · 上次拉取：${state.lastPullAt ?? '从未'}`),
          error
            ? h(ResultBox, {
              kind: 'fail',
              title: '失败',
              lines: [explainError(error)],
              detail: error !== explainError(error) ? error : undefined,
              detailLabel: '原始信息',
            })
            : null,
          output ? h(ResultBox, { kind: 'ok', title: output.title, lines: output.lines, detail: output.detail }) : null)

        // ---- remote files ----
        , h('div', { className: 'mmsx-card' },
          h('h3', null, '远端文件'),
          h('div', { className: 'mmsx-hint', style: { marginTop: 0, marginBottom: 10 } },
            '查看 WebDAV 同步目录里现在有哪些文件，并可以逐个删除。删除后不可恢复；删掉 config.json 就等于清空远端配置。'),
          h('div', { className: 'mmsx-actions' },
            h('button', {
              className: 'mmsx-btn',
              disabled: remoteBusy !== null || busy !== null,
              onClick: loadRemote,
            }, remoteBusy === 'list' ? '读取中…' : (remote ? '刷新列表' : '查看远端文件'))),
          remoteError
            ? h(ResultBox, {
              kind: 'fail',
              title: '读取远端文件失败',
              lines: [explainError(remoteError)],
              detail: remoteError,
              detailLabel: '原始信息',
            })
            : null,
          !remote && !remoteError
            ? h('div', { className: 'mmsx-empty' }, '点击「查看远端文件」加载列表')
            : null,
          remote && (remote.files ?? []).length === 0
            ? h('div', { className: 'mmsx-empty' }, '同步目录里还没有文件')
            : null,
          remote && (remote.files ?? []).length
            ? h('div', { style: { marginTop: 8 } },
              ...(remote.files ?? []).map((file) => {
                const confirming = confirmDelete === file.path
                const deleting = remoteBusy === `delete:${file.path}`
                return h('div', { key: file.path, className: 'mmsx-file-row' },
                  h('div', { className: 'mmsx-file-main' },
                    h('div', { className: 'mmsx-file-name' }, file.path),
                    h('div', { className: 'mmsx-file-meta' },
                      h('span', { className: 'mmsx-pill' }, FILE_KIND_LABEL[file.kind] ?? '文件'),
                      typeof file.size === 'number' ? h('span', null, formatBytes(file.size)) : null,
                      file.modified ? h('span', null, formatTime(file.modified)) : null,
                      file.displayName ? h('span', { className: 'mmsx-muted' }, file.displayName) : null)),
                  h('div', { className: 'mmsx-file-actions' },
                    confirming
                      ? [
                        h('button', {
                          key: 'confirm',
                          className: 'mmsx-btn mmsx-btn-danger',
                          disabled: deleting,
                          onClick: () => removeRemote(file),
                        }, deleting ? '删除中…' : '确认删除'),
                        h('button', {
                          key: 'cancel',
                          className: 'mmsx-btn',
                          disabled: deleting,
                          onClick: () => setConfirmDelete(null),
                        }, '取消'),
                      ]
                      : h('button', {
                        className: 'mmsx-btn mmsx-btn-icon mmsx-btn-trash',
                        title: `删除 ${file.path}`,
                        'aria-label': `删除 ${file.path}`,
                        disabled: remoteBusy !== null || busy !== null,
                        onClick: () => setConfirmDelete(file.path),
                      }, h(TrashIcon))))
              }))
            : null))

    }

    function providerHasLoopback(state, draft) {
      if ((draft.rewriteBaseURL ?? []).length) return true
      return (state.providers ?? []).some((p) => p.loopback)
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const slots = ctx.get?.('slots')
        if (!slots) return
        slots.inject('settings.section', () => slots.register({
          name: 'settings.section',
          id: 'dsh-mini-sync',
          order: 30,
          label: '轻量同步',
        }, MiniSyncSettings))
      },
    }
  },
})