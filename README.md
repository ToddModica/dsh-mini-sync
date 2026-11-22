# dsh-mini-sync

**用你自己的 WebDAV，在几台机器之间同步 DeepSeek Harness 的最小配置。**

模型供应商、API Key、Base URL、插件清单和设置会跟着走——对话永远不会。

远端只放一个文件。加密可选：设置口令就加密，留空就明文（并明确提醒）。
同步间隔可调，旧文件策略可调。新机器拉取时可以直接把缺失的插件装回来。

---

## 为什么做这个

DSH 的配置散在几个文本文件里，其中一部分是与机器绑定的。
现有的备份类插件解决的是*搬家*问题：它们把整个 `$DSH_HOME` 打包（连会话一起），
再往网盘里堆一摞快照。当你只是想让每台机器上的 provider 和 API Key 保持一致时，
这个形状并不合适。

`dsh-mini-sync` 只做这一件事：

|  | dsh-mini-sync |
|---|---|
| 对话 / 会话 | 从不触及 |
| 远端结构 | 一个文件 `config.json`（只有你主动要求才有 `history/`） |
| 保留策略 | `keepVersions: 0` → 单文件，原地覆盖 |
| 同步间隔 | `intervalMinutes`，0 = 纯手动 |
| API Key | 包含；可选 AES-256-GCM 加密（无口令则明文） |
| 插件 | 清单同步，可按清单装回缺失插件 |
| 远端文件 | 可查看与删除配置、历史版本 |
| 运行时依赖 | 仅 `js-yaml` |

---

## 0.4.4 更新

- **「本次会同步」改成折叠**：开启 Codex 技能后这份清单动辄几百条路径，整页被拉得很长。
  现在默认只显示一个按钮（「展开全部 N 个文件」）和分组数量（配置 / 根目录文件 / 技能 /
  Codex 技能 / 同步设置）；点开才按来源分组列出，每组在自己的滚动框里，页面高度不再跟着
  文件数涨。

## 0.4.3 更新

- **推送/拉取的结果改成一句人话**：「操作」下方的结果区不再把宿主那段英文摘要整段倒出来，
  而是先说结论（推送成功 / 拉取成功 / 预览完成 / 失败），再列两三行中文事实：传了几个文件、
  新增/更新/冲突各几个、插件缺哪些。完整英文输出收进「原始输出」，需要排查时再展开。
- **失败直接给原因**：地址没填、密码或口令不对、域名解析失败、连接超时、证书校验失败、
  远端还没有配置等常见情况都翻译成中文一句话；没见过的错误才原样显示，并保留「原始信息」。
- 远端文件列表读取失败、状态读取失败也走同一套说法。

## 0.4.2 修复

- **供应商可以真的一个都不选**：此前 `syncProviders` 留空表示"同步全部"，于是把
  「模型供应商」里的勾选框全部取消后，配置又变回"全部同步"——看起来永远取消不掉
  「全选」。现在新增独立开关 `syncAllProviders`：`true` 是全部同步，`false` 时
  `syncProviders` 就是最终名单，名单为空即"不携带任何供应商配置"。
- 设置页的「模型供应商」改成两个明确按钮：**全部供应商** / **都不选**。在"全部"状态下
  取消某个勾选框，会把当前供应商列表显式化为"其余全部"，取消到最后一个就是"都不选"，
  不再回弹到全选。
- 拉取同样受这个开关约束：选"都不选"时，远端那份不带供应商的 patch 不会覆盖本机的
  `cordis.patch.yml`，本机已有的供应商原样保留。
- 兼容旧配置：文件里没有 `syncAllProviders` 时仍按旧规则读取——名单为空即"全部"，
  升级不会让原本全量同步的机器突然变成不同步。

## 0.4.1 更新

- **Codex 技能目录也能同步**：新增 `includeCodexSkills`（默认开）。开启后
  `$CODEX_HOME/skills/`（未设 `CODEX_HOME` 时是 `~/.codex/skills/`）里的技能以
  **纯文本**方式进入载荷的 `codex-skills/**`，拉取时写回目标机器的
  `$CODEX_HOME/skills/`。和 `skills/**` 一样是文件复制，不是链接——硬链接、符号链接
  跨机器都不成立。
- 典型用法是配合 `dsh-codex-share`：DSH 不再自己存一份技能，直接读 Codex 的技能目录
  和 MCP 配置；这个开关只保证「只存在于 `~/.codex/skills` 的本地技能」（例如自建的
  `patent-*`）也能跟着配置走到另一台机器。

## 0.4.0 更新

- **同步偏好也跟着走**：`installPlugins`、`includeSkills`、`includeCredentials`、
  `pullOnStart`、`encrypt`、`intervalMinutes`、`keepVersions`、`syncAllProviders`、
  `syncProviders`
  现在随载荷同步。新机器不再需要手动打开「拉取时安装缺失插件」——拉取时会按远端偏好
  直接装。
- **地址和账号仍然留在这台机器**：`url`、`username`、`remoteDir`、`pathMap`、
  `rewriteBaseURL` 不进载荷。它们描述的是"这台机器怎么连自己的网盘"，带到别的机器上
  只会指向别人的服务器，或按错误的平台改写路径。
- 拉取时按合并结果判断是否变化，所以同步偏好本身是幂等的，不会每次拉取都写一遍。

## 0.3.3 修复

- **远端清单保持自洽**：`link:` 依赖被剔除时，若同一个包还在 `dsh.profile.bundles` 里，
  这条 bundle 选择也一起剔除，并在推送结果里说明。否则远端会出现「选了 bundle、却没有
  依赖、也没有安装源」的条目，接收端只能靠拉取时的剔除逻辑兜底。
- 拉取合并时按本机顺序还原 bundles 列表的顺序，避免源机器把自己的 `package.json`
  误判为冲突（bundle 列表是**有序**比较的）。

## 0.3.2 修复

- **拉取不再把 DSH 弄到起不来**：远端 `dsh.profile.bundles` 可能点名只有源机器才有的插件
  （本地目录安装的插件不会留下可移植 spec）。这些名字在目标机器上解析不到，而 bundle
  加载失败是启动级错误——用户看到的是「应用无法启动」，不是一个缺失的插件。现在 `pull`
  会剔除本机解析不了的 bundle 选择，并在结果里说明剔除了哪些、为什么。

## 0.3.1 修复

- **凭据文件权限（会导致 DSH 起不来）**：`pull` 写 `.credentials.yaml` 时用了默认 umask，
  落盘是 `644`。DSH 的 credentials provider 拒绝加载组/其他人可读的凭据文件，而它一旦
  拒绝启动，所有等待它的插件都不激活——界面上的表现就是「应用无法启动或已意外停止」。
  现在凭据文件**及其 `.bak`** 一律写成 `0600`；已经存在宽权限的文件会在下一次 `pull`
  时自动收紧（即使内容没变）。
- **插件装完就消失**：`link:` 依赖原先直接从上传的 `package.json` 里删掉。如果这个包同时
  在 `dsh.profile.bundles` 里，接收端就变成「列着 bundle、却没有依赖」——下一次安装会把
  它当孤儿清掉，插件无声消失。现在用插件清单里的可移植 spec（`github:owner/repo`）替换，
  不再删除；本机仍能解析的 `link:` 在拉取时依然优先，不会被远端改写。
- **`already-installed` 的假失败**：插件管理器按 `package.json` 的声明作答，声明还在而
  `node_modules` 里没有时，它回 `already-installed`，旧代码把这句当成安装失败并打印
  「no diagnostic was returned」。现在识别为过期声明，自动移除后重装，结果里标记
  `recovered`。
- 上传时会检查「有 bundle、无依赖」的条目并明确告警，而不是等另一台机器上才暴露。

## 0.3.0 更新

- **远端文件管理**：设置页新增「远端文件」卡片，可以查看 WebDAV 同步目录里现有的
  `config.json`、历史版本和其他文件，显示大小与修改时间，并可逐个删除（删除前需在
  行内二次确认）。
- 删除只接受同步目录里的文件：拒绝 `..`、绝对路径、未知子目录和 `history` 目录本身。

## 0.2.0 更新

- **深色模式**：设置页改用 Harness 真正定义的主题 token（`--dsw-alias-label-*`、
  `--dsw-alias-settings-card-fill`、`--dsw-alias-bg-base`…）。之前那些 token 在
  宿主里并不存在，颜色全部落回浅色字面值，深色模式下输入框变成黑底黑字。
- **加密口令可选**：不填口令（或关掉加密开关）就明文上传，并在推送结果和状态里
  明确警告；填了口令仍然 AES-256-GCM。
- **插件同步**：载荷新增 `plugins` 清单，记录 npm/GitHub 安装源与本地专用插件；
  拉取时可自动装回本机缺失的插件。本机有效的 `link:` 依赖不会再被远端覆盖掉。
- 数字输入框改成纯文本输入，避开深色主题下原生数字控件与页面不一致的问题。

---

## 同步什么

| 载荷键 | 来源 | 说明 |
|---|---|---|
| `profile/cordis.patch.yml` | `$DSH_HOME/profiles/<profile>/` | 供应商、模型、Base URL、请求头、UI 配置 |
| `profile/package.json` | 同上 | bundle 列表与 npm 插件 |
| `settings.yaml` / `settings.json` | `$DSH_HOME/` | 全局设置 |
| `AGENTS.md` | `$DSH_HOME/` | 全局指令 |
| `skills/**` | `$DSH_HOME/skills/` | 仅文本文件，可关闭 |
| `codex-skills/**` | `$CODEX_HOME/skills/` | 仅文本文件，`includeCodexSkills` 控制 |
| `.credentials.yaml` | `$DSH_HOME/` | 随载荷加密或明文，可关闭 |
| `plugins` | profile 的 `package.json` + 插件管理器 | 插件清单与可移植安装源，不是磁盘文件 |
| `dsh-mini-sync/settings.json` | `$DSH_HOME/dsh-mini-sync/` | 同步偏好；**不含** WebDAV 地址与账号 |

从不上传：`sessions/`、`storages/`、附件、工作区注册表、`node_modules`。

### `AGENTS.md` 是"本机规则"，跨系统时请复核

`AGENTS.md` 写的通常是"**这台**机器上不要做某某事"，换一台机器、换一个系统，
其中一部分可能就不再成立。插件照常同步它，但载荷来自另一个系统时会明确提示：

```
AGENTS.md came from a darwin machine and may describe that machine's rules —
review it for anything that is not true here
```

建议把规则写成**以事实为条件**而不是以机器为条件，例如
「桥接在 localhost:9001 上没跑时不要启用某 MCP」，这样两台机器都适用。

### 无法解析的 bundle 会被清掉

profile 的 `dsh.profile.bundles` 里如果点名了一个**在 `package.json` 里没有任何依赖条目**的包，
任何安装都不可能满足它，DSH 启动时会直接失败。这种"孤儿"会在拉取时被移除并汇报：

```
dropped bundle selection(s) that can never resolve here: dshdocument-skills,
dshdocument-mcp — no dependency entry exists, so no install could satisfy them
```

判定边界很保守：

| 情况 | 处理 |
|---|---|
| 已声明依赖、只是还没装 | **保留**（下次安装即可满足） |
| dsh 自带（`@deepseek-ai/dsh-*`） | **保留**（从安装目录解析） |
| 无依赖条目，插件管理器也报 missing | **移除** |
| 远端清单标为 local-only | **移除**（原有行为） |

这项修复在**每次应用式拉取**时都会跑一遍，即使远端那份 `package.json` 与本机相同——
孤儿 bundle 本来就是启动失败源，不能因为"文件没过期"就留着。

需要单独修一台机器时：

```bash
node test/prune-orphan-bundles.mjs [profile]
```

### 只同步你自己加的供应商

其他工具和网关会往同一份 `cordis.patch.yml` 里写它们自己的 provider 和模型。
不做限定的话，这些都会跟着到每一台机器上。

`syncAllProviders` 决定要不要限定供应商，`syncProviders` 是限定时的白名单：

```yaml
syncAllProviders: true            # 全部同步（旧配置缺省时的行为）
```

```yaml
syncAllProviders: false
syncProviders:                    # 只同步点名的条目
  - my-provider                   # 整个 provider，全部模型
  - my-provider/Qwen/qwen3-max    # 单个模型（模型 id 可能含斜杠）
```

`syncAllProviders: false` 配一个空名单，就是**不同步任何供应商配置**——上传的 patch 里
不留 `providers:`，本机文件也不动，设置页对应「都不选」。省略 `syncAllProviders` 时
名单为空仍按旧规则理解为"全部"，所以这几种写法都要把这个键写出来。

**过滤只作用于上传载荷，绝不改动本机的 `cordis.patch.yml`。**
拉取时同样是窄合并：只取白名单里的 provider，本机已有的其他 provider 原样保留；
本地有、远端没有的模型也不会被删除。名单为空（「都不选」）时不合并，本机 provider 全部保留。

### 插件也会跟着走

`profile/package.json` 的依赖和 `dsh.profile.bundles` 决定装哪些插件。绝对路径的
`link:` / `file:` 依赖只在本机成立，上传副本会剔除它们；载荷里的 `plugins` 清单
则记录可移植的安装源：

| 本机依赖 | 清单里的 spec |
|---|---|
| `dsh-cost-meter: 1.9.58` | `dsh-cost-meter@1.9.58`（按已安装版本） |
| `link:D:\repos\foo`，其 package.json 有 GitHub `repository` | `github:owner/foo` |
| 本地链接但没有仓库地址 | 无 spec，标记 `localOnly` |

拉取时先报告缺哪些。打开「拉取时安装缺失插件」（`installPlugins`）后，会用宿主
插件管理器安装清单里有 spec 的那些；安装可能提示重启。`localOnly` 插件不会被
假装装回，只会明确列出，需要手动 `dsh plugin add`。

判断"已安装"看的是**包是否真的在 profile 里解析得到**，而不是 `package.json`
有没有写这条依赖。这两者不是一回事：依赖可以写在 `package.json` 里而
`node_modules` 没有它，此时插件管理器会说"已安装"，实际什么都没装。遇到这种情况
会明确报出来，并提示先移除再装一次：

```
failed      dsh-cost-meter: the plugin manager reported it as installed,
            but the package still does not resolve — remove it, then install it again
```

修复办法是在设置 → 插件里先移除该插件（这会清掉依赖声明），再装一次。

`localOnly` 指的是"本机没有、任何 registry 里也没有"的插件——它们原本是源机器上
的本地目录插件。同步无法搬走它们，需要从原来的来源重新安装，或者把它从 profile 的
bundle 列表里去掉。

本机仍然能解析的 `link:` 依赖在写入远端 `package.json` 时会保留，不会被抹掉；
已经失效的链接会被清理。给插件补一个 `repository` 字段，它就能跨机器装回。
`dsh-mini-sync` 自己的清单里就有这个字段，所以它也能以
`github:ToddModica/dsh-mini-sync` 的形式装回。

### 与机器绑定的路径

配置正文里的绝对路径用 `pathMap` 改写：

```json
[{ "from": "C:\\Users\\alice\\", "to": "/Users/alice/" }]
```

`pathMap` 只改文件内容；`link:` 依赖不会靠它跨机器，因为 DSH 需要目标机器上
真实存在的插件目录。跨机器请使用上面的插件清单。

### 只在单机有效的 Base URL

绑定在 `127.0.0.1:<端口>` 上的网关，只有写它的那台机器能访问。怎么处理取决于你的情况：

- **每台机器同端口**（各自本地装了网关）→ `127.0.0.1:10100` 在每台机器上都对，不用改。
  推送时若看到 loopback 地址会给出提示，让这成为一个明确的选择而不是意外。
- **共用一台网关**（NAS、局域网主机或 Tailscale）→ 推送时改写：

```yaml
rewriteBaseURL:
  - { match: '127.0.0.1:10100', replace: 'gateway.lan:10100' }
```

插件里没有任何硬编码的端口、主机，也不假设本机一定有网关。

---

## 安装

```bash
dsh plugin --profile web add github:ToddModica/dsh-mini-sync
```

重启 DSH。设置页会出现 **轻量同步** 一项。

---

## 使用

### 图形界面

设置 → **轻量同步**，一页搞定：

- **连接**：WebDAV 地址（只粘地址即可）、用户名、密码、**可选**加密口令、加密开关
- **同步节奏**：间隔（0/15/30/60/180 分钟或自定义）、远端保留（单文件 / 3 / 5 / 10 个版本）
- **同步内容**：是否带 API 凭据、技能目录、启动时自动拉取
- **插件**：本机插件清单、是否在拉取时装回缺失插件
- **模型供应商**：逐个勾选 provider 与模型；本机地址会标出来
- **操作**：保存设置、立即推送、预览远端、拉取并应用
- **远端文件**：列出远端目录里的配置、历史版本和其他文件，可逐个删除

密码和口令只写入 DSH 凭据库，不会出现在页面之外的任何文件里。
口令留空时推送会明确标注「明文」，状态页也会一直提示，直到你设置口令。

### 查看和删除远端文件

设置 → **轻量同步** → **远端文件** → **查看远端文件**。列表会显示同步目录里的：

- `config.json`：当前远端配置；
- `history/v-*.json`：保留的历史版本（`keepVersions > 0` 时才有）；
- 其他直接放在该目录里的文件。

每一行都有删除按钮；点一下会变成行内「确认删除 / 取消」，不会一点就删。
删除只作用于同步目录内的文件，`..`、绝对路径、未知子目录和 `history` 目录本身都会被拒绝。
删掉 `config.json` 等于清空远端配置，其他机器将无法再拉取。

### 只需要粘一个地址

不必手动建文件夹，也不必填子目录名。把 WebDAV 目录地址粘进去就行：

```
https://dav.example.com/remote.php/dav/files/me/
```

插件会在其下自动创建 `dsh-mini-sync/`（多层也会逐级创建），实际落点会直接显示在
页面的「存放位置」里，例如
`https://dav.example.com/remote.php/dav/files/me/dsh-mini-sync/config.json`。

地址的几种写法都会被归一化，不会出现重复目录：

| 你粘的 | 实际使用 |
|---|---|
| `…/me/` | `…/me/dsh-mini-sync` |
| `…/me/dsh-mini-sync` | `…/me/dsh-mini-sync`（不会变成 `dsh-mini-sync/dsh-mini-sync`） |
| `…/me/dsh-mini-sync/config.json` | `…/me/dsh-mini-sync` |

唯一的前提是：地址指向的**目录本身必须已存在**，否则会明确报 409 并说明原因
（很多网盘的根路径并不允许随意创建）。

### 对话里

| 工具 | 作用 |
|---|---|
| `mini_sync_push` | 把本机配置作为一个文件上传（有口令则加密） |
| `mini_sync_pull` | 比对，并在 `apply` 时写入远端配置；可顺带装回缺失插件 |
| `mini_sync_status` | 目标、加密状态、插件清单、间隔、保留策略、上次推送/拉取 |
| `mini_sync_setup` | 修改任意设置，含口令、加密开关、间隔、保留与插件安装 |

也可以直接说 `/sync status`、`/sync push`、`/sync pull [apply]`。

最小提示词：

> 配置 mini sync：WebDAV 填 https://你的地址，用户名 me，密码 ***，口令 ***，30 分钟同步一次，只保留一个文件，只同步 opencodex，拉取时把缺失插件装回来。

### 日常流程

1. A 机：推送。
2. B 机（新机器）：填同样的地址（有口令就填同一个口令），然后**预览远端**，确认后**拉取并应用**。
   每个被覆盖的文件旁都会留一份 `.dsh-mini-sync.bak`。缺失的插件会列出来，
   打开「拉取时安装缺失插件」就会在应用时顺手装回。
3. 之后改了 API Key：在改动的那台机器上再推一次。`keepVersions: 0` 时远端文件直接被替换，不会堆积。

### 冲突处理

`pull` 针对上次同步状态做三方比较：

- 远端改过、本地没动 → **更新**
- 本地有文件但没有同步基线（新设备）→ **采纳**
- 本地在上次同步后改过 → **冲突**，保持原样
- `force: true` → 覆盖，但先写 `.bak`

默认是演练模式：不传 `apply: true` 就什么都不写。

---

## 安全

- 设置口令后，载荷用 **AES-256-GCM** 加密，密钥由 **scrypt** 从口令派生。
  网盘和 WebDAV 服务商只看得到密文。
- **口令是可选的。** 没有口令（或关闭加密）时载荷以明文上传，推送结果和
  `mini_sync_status` 都会明确写 `PLAINTEXT`；开启 `includeCredentials` 时明文里就有 API Key。
- WebDAV 密码与口令存在 DSH 凭据库（`.credentials.yaml`），不写入 `cordis.patch.yml`，
  也不进入载荷元数据。
- 口令错误会明确报错，不会返回垃圾数据。
- 只有 `includeCredentials` 为真时才带上 `.credentials.yaml`；有口令时它与其余内容受同一层加密保护。
- 真正的秘密是口令：任何同时拿到远端文件和口令的人就拿到了你的 API Key。

---

## 开发

```bash
node test/e2e.mjs        # 116 项：宿主侧核心逻辑，本地起 WebDAV 桩，无需联网
node test/client.mjs     # 50 项：客户端半区，含「启动不得抛错」、完整渲染与主题 token 回归
```

`e2e` 覆盖加密与明文两条路径、口令缺失时的降级、远端单文件结构、对话隔离、
演练不写盘、冲突处理、保留策略裁剪、跨系统 link 剔除、供应商白名单、跨机合并、
Base URL 改写与 loopback 提示、插件清单与 `github:` 安装源、缺失插件装回、
本机链接保留、远端文件列表与删除（含路径穿越拒绝），以及页面所用的两个接口载体
（均含跨源拒绝与口令不外泄）。

`client` 用模拟的模块表加载 `client.js`，断言工厂函数在求值阶段不抛错
（客户端模块一旦在 boot 阶段抛错，整个 Web 启动会失败）、只 require `react`、
正确注册 `settings.section`，样式以组件内 `<style>` 元素下发而非全局注入，
并且只使用 Harness 真正定义的 `--dsw-alias-*` 主题 token——之前用错 token 是
深色模式输入框黑底黑字的根因。

### 页面如何找到宿主

设置页是 `settings.section` 里的一个组件，不引入任何 Harness Client 包，
而是通过两个载体之一调用本包的 Host 半区：

1. `/api/dsh-mini-sync` —— 共享 `/api` 通道，桌面版渲染器（`dsh-app://` 自定义协议）
   本来就靠它访问宿主；
2. `/dsh-mini-sync/api` —— 直接挂在 web server 上的路由。

页面按此顺序尝试，成功后记住可用入口；两个都失败时会把尝试过的 URL 和
HTTP 状态一并显示出来，便于定位。

宿主侧用 `ctx.inject` 等待 `webServer` / `connection` / `tools` / `commands`
就绪后再注册——在桌面版组合里这些服务晚于本插件激活，用 `ctx.get()` 在
`apply` 阶段读取会拿到 `undefined` 并静默跳过注册。

### 启动保护会收起 patch 层

如果 DSH 因为某个第三方插件无法启动，而你选了「禁用第三方插件并重启」，
它会把这个 profile 的 `cordis.patch.yml` 收起，只留下最小行集，
完整内容存成 `cordis.patch.yml.bak-<时间戳>`。恢复：

```bash
node test/restore-patch.mjs [profile]
```

它把备份里的完整行集写回，同名行以当前文件为准，因此后写入的偏好值不会丢。

## 许可

MIT