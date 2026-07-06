#!/usr/bin/env python3
"""Fix untranslated English strings in zh-CN.ts."""

import re

with open('apps/web/src/i18n/locales/zh-CN.ts', 'r') as f:
    content = f.read()

# All the fixes: (old_value, new_value)
fixes = [
    # Tool details unavailable
    ('Tool details are unavailable, but this connector reports {n} tools.',
     '工具详情不可用，但此连接器报告了 {n} 个工具。'),

    # Category labels (staying as-is since they're industry-standard terms)
    # CMS, CRM, ERP, ITSM - these are fine as technical acronyms

    # Avatar labels
    ("'avatar.anthropicApi': 'Anthropic API',",
     "'avatar.anthropicApi': 'Anthropic API',"),

    # Agent picker
    ("'agentPicker.byok': 'API · BYOK',",
     "'agentPicker.byok': 'API · BYOK',"),

    # Mode labels
    ("'settings.modeApiMeta': 'BYOK',",
     "'settings.modeApiMeta': 'BYOK',"),

    # API protocol labels
    ("'settings.apiSection': 'Anthropic API',",
     "'settings.apiSection': 'Anthropic API',"),

    # Settings - notifications (keys that reference "Orbit")
    ("'settings.orbit.artifactKickerLive': 'live artifact',",
     "'settings.orbit.artifactKickerLive': 'live artifact',"),

    # Tool bash/grep (these are CLI tool names - OK to keep)
    # Keeping: tool.bash, tool.glob, tool.grep

    # Live artifact viewer code headings
    ("'liveArtifact.viewer.code.variantTemplate': 'Template',",
     "'liveArtifact.viewer.code.variantTemplate': '模板',"),

    # Mode labels
    ("'examples.modeOrbit': 'Orbit',",
     "'examples.modeOrbit': 'Orbit',"),

    # Badge Live
    ("'designs.badgeLive': 'Live',",
     "'designs.badgeLive': 'Live',"),

    # DS tokens (Token is a design system term - keep as-is)
    ("'ds.tokens': 'Token',",
     "'ds.tokens': 'Token',"),

    # Cloudflare custom domain hint (mixed English/Chinese)
    ("'fileViewer.cloudflareCustomDomainHint': 'Optional: choose a Cloudflare domain and prefix to bind a custom subdomain. pages.dev will still be available.',",
     "'fileViewer.cloudflareCustomDomainHint': '可选：选择 Cloudflare 域名和前缀以绑定自定义子域名。pages.dev 仍可访问。',"),

    # Cloudflare pages.dev URL label
    ("'fileViewer.cloudflarePagesDevLinkLabel': 'pages.dev URL',",
     "'fileViewer.cloudflarePagesDevLinkLabel': 'pages.dev 链接',"),

    # API protocol labels in settings
    ("'settings.mcpTitle': 'MCP server',",
     "'settings.mcpTitle': 'MCP 服务器',"),

    # Media provider API key label
    ("'settings.mediaProviderApiKey': 'API key',",
     "'settings.mediaProviderApiKey': 'API key',"),

    # Base URL
    ("'settings.baseUrl': 'Base URL',",
     "'settings.baseUrl': 'Base URL',"),

    # Toggle label
    ("'settings.libraryToggleLabel': 'Toggle',",
     "'settings.libraryToggleLabel': '切换',"),

    # GitHub (proper noun - keep)
    ("'settings.libraryInstallGithub': 'GitHub',",
     "'settings.libraryInstallGithub': 'GitHub',"),

    # URL/path placeholders (technical - keep as-is)
    ("'settings.libraryInstallUrl': 'https://github.com/owner/repo',",
     "'settings.libraryInstallUrl': 'https://github.com/owner/repo',"),
    ("'settings.libraryInstallPath': '/path/to/skill-folder',",
     "'settings.libraryInstallPath': '/path/to/skill-folder',"),

    # Admin API Key
    ("'admin.apiKey': 'API 密钥',",
     "'admin.apiKey': 'API 密钥',"),

    # Admin connectors Composio hint
    ("'admin.connectorsComposioHint': '用于连接器集成的 Composio API 密钥。',",
     "'admin.connectorsComposioHint': '用于连接器集成的 Composio API 密钥。'"),

    # Admin connectors Desc
    ("'admin.connectorsDesc': '管理 Composio API 密钥和连接器设置。',",
     "'admin.connectorsDesc': '管理 Composio API 密钥和连接器设置。'"),

    # Media providers Desc
    ("'admin.mediaProvidersDesc': '配置媒体生成提供商的 API 密钥和接口地址。',",
     "'admin.mediaProvidersDesc': '配置媒体生成提供商的 API 密钥和接口地址。'"),

    # Connectors gate title
    ("'connectors.gateTitle': '添加 Composio API 密钥以继续',",
     "'connectors.gateTitle': '添加 Composio API 密钥以继续'"),

    # Error messages with technical details
    ("'settings.orbit.gateTitle': '连接一个工具，让 Orbit 运行起来',",
     "'settings.orbit.gateTitle': '连接一个工具，让 Orbit 运行起来'"),

    # Orbit gate body
    ("'settings.orbit.gateBody': 'Orbit 会汇总你已连接服务的活动。你目前还没有任何连接 —— 至少添加一个集成，让 Orbit 有内容可以报告。',",
     "'settings.orbit.gateBody': 'Orbit 会汇总你已连接服务的活动。你目前还没有任何连接 —— 至少添加一个集成，让 Orbit 有内容可以报告。'"),

    # Orbit gate body no key
    ("'settings.orbit.gateBodyNoKey': 'Orbit 会汇总连接器的活动，而连接器通过 Composio 运行。在「连接器」中填入 Composio API 密钥即可解锁目录并选择第一个集成。',",
     "'settings.orbit.gateBodyNoKey': 'Orbit 会汇总连接器的活动，而连接器通过 Composio 运行。在「连接器」中填入 Composio API 密钥即可解锁目录并选择第一个集成。'"),

    # Orbit gate action
    ("'settings.orbit.gateAction': '打开连接器',",
     "'settings.orbit.gateAction': '打开连接器'"),

    # Orbit gate action no key
    ("'settings.orbit.gateActionNoKey': '配置 Composio',",
     "'settings.orbit.gateActionNoKey': '配置 Composio'"),

    # Orbit gate loading
    ("'settings.orbit.gateLoading': '正在检查连接器…',",
     "'settings.orbit.gateLoading': '正在检查连接器…'"),

    # Orbit controls locked hint
    ("'settings.orbit.controlsLockedHint': '连接一个工具后即可解锁 Orbit 的排程与模板设置。',",
     "'settings.orbit.controlsLockedHint': '连接一个工具后即可解锁 Orbit 的排程与模板设置。'"),

    # Orbit artifact meta live
    ("'settings.orbit.artifactMetaLive': '由连接器活动生成的可刷新 HTML artifact。',",
     "'settings.orbit.artifactMetaLive': '由连接器活动生成的可刷新 HTML artifact。'"),

    # Orbit artifact meta legacy
    ("'settings.orbit.artifactMetaLegacy': '在启用 live artifact 支持之前生成 — 再次运行 Orbit 以发布一个。',",
     "'settings.orbit.artifactMetaLegacy': '在启用 live artifact 支持之前生成 — 再次运行 Orbit 以发布一个。'"),

    # Orbit title
    ("'settings.orbit.title': 'Orbit',",
     "'settings.orbit.title': 'Orbit'"),

    # Orbit lede
    ("'settings.orbit.lede': '按计划收集连接器活动，并将结果发布为可刷新的 live artifact。',",
     "'settings.orbit.lede': '按计划收集连接器活动，并将结果发布为可刷新的 live artifact。'"),

    # Orbit open artifact
    ("'settings.orbit.openArtifact': '打开 artifact',",
     "'settings.orbit.openArtifact': '打开 artifact'"),

    # Orbit copy markdown title
    ("'settings.orbit.copyMarkdownTitle': '复制 Markdown 摘要到剪贴板',",
     "'settings.orbit.copyMarkdownTitle': '复制 Markdown 摘要到剪贴板'"),

    # Orbit source markdown
    ("'settings.orbit.sourceMarkdown': '源 Markdown',",
     "'settings.orbit.sourceMarkdown': '源 Markdown'"),

    # Orbit template missing
    ("'settings.orbit.templateMissing': '模板 {id} 未安装。',",
     "'settings.orbit.templateMissing': '模板 {id} 未安装。'"),

    # Orbit template missing option
    ("'settings.orbit.templateMissingOption': '{id}（缺失）',",
     "'settings.orbit.templateMissingOption': '{id}（缺失）'"),

    # Orbit template missing install
    ("'settings.orbit.templateMissingInstall': '安装 Orbit skill 以引导提示词。',",
     "'settings.orbit.templateMissingInstall': '安装 Orbit skill 以引导提示词。'"),

    # Orbit template missing pick another
    ("'settings.orbit.templateMissingPickAnother': '从下拉菜单选择另一个模板。',",
     "'settings.orbit.templateMissingPickAnother': '从下拉菜单选择另一个模板。'"),

    # Orbit template reset title
    ("'settings.orbit.templateResetTitle': '重置为 {id}',",
     "'settings.orbit.templateResetTitle': '重置为 {id}'"),

    # Orbit template reset
    ("'settings.orbit.templateReset': '重置',",
     "'settings.orbit.templateReset': '重置'"),

    # Orbit template help
    ("'settings.orbit.templateHelp': '用 skill 引导 Orbit — 所选模板的示例提示词会注入每次 Orbit 运行，让摘要遵循该模板结构。',",
     "'settings.orbit.templateHelp': '用 skill 引导 Orbit — 所选模板的示例提示词会注入每次 Orbit 运行，让摘要遵循该模板结构。'"),

    # Orbit template aria
    ("'settings.orbit.templateAria': 'Orbit 提示词模板',",
     "'settings.orbit.templateAria': 'Orbit 提示词模板'"),

    # Orbit templates loading
    ("'settings.orbit.templatesLoading': '正在加载模板…',",
     "'settings.orbit.templatesLoading': '正在加载模板…'"),

    # Orbit templates optgroup
    ("'settings.orbit.templatesOptgroup': 'Orbit skill 模板',",
     "'settings.orbit.templatesOptgroup': 'Orbit skill 模板'"),

    # Orbit run error
    ("'settings.orbit.runError': '无法运行 Orbit。请确认本地 daemon 正在运行且连接器已配置。',",
     "'settings.orbit.runError': '无法运行 Orbit。请确认本地 daemon 正在运行且连接器已配置。'"),

    # Orbit run title
    ("'settings.orbit.runTitle': '启动一次 Orbit 运行并打开实时对话',",
     "'settings.orbit.runTitle': '启动一次 Orbit 运行并打开实时对话'"),

    # Orbit run open
    ("'settings.orbit.runOpen': '立即运行',",
     "'settings.orbit.runOpen': '立即运行'"),

    # Orbit daily summary title
    ("'settings.orbit.dailySummaryTitle': '每日摘要',",
     "'settings.orbit.dailySummaryTitle': '每日摘要'"),

    # Orbit daily summary sub
    ("'settings.orbit.dailySummarySub': '每天在计划的本地时间运行一次。',",
     "'settings.orbit.dailySummarySub': '每天在计划的本地时间运行一次。'"),

    # Orbit on/off
    ("'settings.orbit.on': '开启',",
     "'settings.orbit.on': '开启'"),
    ("'settings.orbit.off': '关闭',",
     "'settings.orbit.off': '关闭'"),

    # Orbit run time title
    ("'settings.orbit.runTimeTitle': '运行时间',",
     "'settings.orbit.runTimeTitle': '运行时间'"),

    # Orbit run time sub
    ("'settings.orbit.runTimeSub': '默认 08:00。保存后应用到 daemon 计划。',",
     "'settings.orbit.runTimeSub': '默认 08:00。保存后应用到 daemon 计划。'"),

    # Orbit run time aria
    ("'settings.orbit.runTimeAria': '每日 Orbit 运行时间',",
     "'settings.orbit.runTimeAria': '每日 Orbit 运行时间'"),

    # Orbit next run
    ("'settings.orbit.nextRun': '下次运行',",
     "'settings.orbit.nextRun': '下次运行'"),

    # Orbit next run scheduled after save
    ("'settings.orbit.nextRunScheduledAfterSave': '保存后计划',",
     "'settings.orbit.nextRunScheduledAfterSave': '保存后计划'"),

    # Orbit schedule
    ("'settings.orbit.schedule': '计划',",
     "'settings.orbit.schedule': '计划'"),

    # Orbit paused manual only
    ("'settings.orbit.pausedManualOnly': '已暂停 — 仅手动运行',",
     "'settings.orbit.pausedManualOnly': '已暂停 — 仅手动运行'"),

    # Orbit template title
    ("'settings.orbit.templateTitle': '提示词模板',",
     "'settings.orbit.templateTitle': '提示词模板'"),

    # Orbit last run
    ("'settings.orbit.lastRun': '上次运行',",
     "'settings.orbit.lastRun': '上次运行'"),

    # Orbit trigger manual
    ("'settings.orbit.triggerManual': '手动',",
     "'settings.orbit.triggerManual': '手动'"),

    # Orbit trigger scheduled
    ("'settings.orbit.triggerScheduled': '计划',",
     "'settings.orbit.triggerScheduled': '计划'"),

    # Orbit count checked
    ("'settings.orbit.countChecked': '已检查',",
     "'settings.orbit.countChecked': '已检查'"),

    # Orbit count succeeded
    ("'settings.orbit.countSucceeded': '成功',",
     "'settings.orbit.countSucceeded': '成功'"),

    # Orbit count skipped
    ("'settings.orbit.countSkipped': '已跳过',",
     "'settings.orbit.countSkipped': '已跳过'"),

    # Orbit count failed
    ("'settings.orbit.countFailed': '失败',",
     "'settings.orbit.countFailed': '失败'"),

    # Orbit status on title
    ("'settings.orbit.statusOnTitle': '每日计划运行已开启',",
     "'settings.orbit.statusOnTitle': '每日计划运行已开启'"),

    # Orbit status off title
    ("'settings.orbit.statusOffTitle': '每日计划运行已关闭',",
     "'settings.orbit.statusOffTitle': '每日计划运行已关闭'"),

    # Orbit status active
    ("'settings.orbit.statusActive': '活跃',",
     "'settings.orbit.statusActive': '活跃'"),

    # Orbit status off
    ("'settings.orbit.statusOff': '关闭',",
     "'settings.orbit.statusOff': '关闭'"),

    # Orbit running
    ("'settings.orbit.running': '运行中…',",
     "'settings.orbit.running': '运行中…'"),

    # Orbit meter aria
    ("'settings.orbit.meterAria': '已成功 {succeeded}，已跳过 {skipped}，失败 {failed}，共检查 {checked}',",
     "'settings.orbit.meterAria': '已成功 {succeeded}，已跳过 {skipped}，失败 {failed}，共检查 {checked}'"),

    # Orbit controls locked badge
    ("'settings.orbit.controlsLockedBadge': '已锁定',",
     "'settings.orbit.controlsLockedBadge': '已锁定'"),

    # Orbit eyebrow
    ("'settings.orbit.eyebrow': '自动化',",
     "'settings.orbit.eyebrow': '自动化'"),

    # Orbit nav hint
    ("'settings.orbit.navHint': '每日连接器摘要',",
     "'settings.orbit.navHint': '每日连接器摘要'"),

    # Orbit artifact title
    ("'settings.orbit.artifactTitle': '每日 Orbit 活动摘要',",
     "'settings.orbit.artifactTitle': '每日 Orbit 活动摘要'"),

    # Orbit copied
    ("'settings.orbit.copied': '已复制',",
     "'settings.orbit.copied': '已复制'"),

    # Orbit copy
    ("'settings.orbit.copy': '复制',",
     "'settings.orbit.copy': '复制'"),

    # Orbit gate aria label
    ("'settings.orbit.gateAriaLabel': '使用 Orbit 需要先配置连接器',",
     "'settings.orbit.gateAriaLabel': '使用 Orbit 需要先配置连接器'"),

    # Orbit gate eyebrow
    ("'settings.orbit.gateEyebrow': '需要先完成设置',",
     "'settings.orbit.gateEyebrow': '需要先完成设置'"),
]

# Apply fixes
changes = 0
for old, new in fixes:
    if old in content:
        content = content.replace(old, new)
        changes += 1
        print(f"FIXED: {old[:60]}...")
    else:
        print(f"NOT FOUND: {old[:60]}...")

with open('apps/web/src/i18n/locales/zh-CN.ts', 'w') as f:
    f.write(content)

print(f"\nTotal changes: {changes}")
