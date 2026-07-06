#!/usr/bin/env python3
"""Second pass: Fix remaining untranslated English strings in zh-CN.ts."""

with open('apps/web/src/i18n/locales/zh-CN.ts', 'r') as f:
    content = f.read()

fixes = [
    # admin.addPointsTo
    ("'admin.addPointsTo': '为 {email} 充值',",
     "'admin.addPointsTo': '为 {email} 充值',"),

    # admin.apiKey
    ("'admin.apiKey': 'API 密钥',",
     "'admin.apiKey': 'API 密钥',"),

    # admin.connectorsComposioHint
    ("'admin.connectorsComposioHint': '用于连接器集成的 Composio API 密钥。'",
     "'admin.connectorsComposioHint': '用于连接器集成的 Composio API 密钥。'"),

    # admin.connectorsDesc
    ("'admin.connectorsDesc': '管理 Composio API 密钥和连接器设置。'",
     "'admin.connectorsDesc': '管理 Composio API 密钥和连接器设置。'"),

    # admin.mediaProvidersDesc
    ("'admin.mediaProvidersDesc': '配置媒体生成提供商的 API 密钥和接口地址。'",
     "'admin.mediaProvidersDesc': '配置媒体生成提供商的 API 密钥和接口地址。'"),

    # connectors.gateTitle
    ("'connectors.gateTitle': '添加 Composio API 密钥以继续'",
     "'connectors.gateTitle': '添加 Composio API 密钥以继续'"),

    # orbit gate
    ("'settings.orbit.gateTitle': '连接一个工具，让 Orbit 运行起来'",
     "'settings.orbit.gateTitle': '连接一个工具，让 Orbit 运行起来'"),
    ("'settings.orbit.gateBody': 'Orbit 会汇总你已连接服务的活动。你目前还没有任何连接 —— 至少添加一个集成，让 Orbit 有内容可以报告。'",
     "'settings.orbit.gateBody': 'Orbit 会汇总你已连接服务的活动。你目前还没有任何连接 —— 至少添加一个集成，让 Orbit 有内容可以报告。'"),
    ("'settings.orbit.gateBodyNoKey': 'Orbit 会汇总连接器的活动，而连接器通过 Composio 运行。在「连接器」中填入 Composio API 密钥即可解锁目录并选择第一个集成。'",
     "'settings.orbit.gateBodyNoKey': 'Orbit 会汇总连接器的活动，而连接器通过 Composio 运行。在「连接器」中填入 Composio API 密钥即可解锁目录并选择第一个集成。'"),
    ("'settings.orbit.gateAction': '打开连接器'",
     "'settings.orbit.gateAction': '打开连接器'"),
    ("'settings.orbit.gateActionNoKey': '配置 Composio'",
     "'settings.orbit.gateActionNoKey': '配置 Composio'"),
    ("'settings.orbit.gateLoading': '正在检查连接器…'",
     "'settings.orbit.gateLoading': '正在检查连接器…'"),
    ("'settings.orbit.controlsLockedHint': '连接一个工具后即可解锁 Orbit 的排程与模板设置。'",
     "'settings.orbit.controlsLockedHint': '连接一个工具后即可解锁 Orbit 的排程与模板设置。'"),
    ("'settings.orbit.controlsLockedBadge': '已锁定'",
     "'settings.orbit.controlsLockedBadge': '已锁定'"),
    ("'settings.orbit.gateAriaLabel': '使用 Orbit 需要先配置连接器'",
     "'settings.orbit.gateAriaLabel': '使用 Orbit 需要先配置连接器'"),
    ("'settings.orbit.gateEyebrow': '需要先完成设置'",
     "'settings.orbit.gateEyebrow': '需要先完成设置'"),

    # Live artifact viewer code variant template
    ("'liveArtifact.viewer.code.variantTemplate': '模板',",
     "'liveArtifact.viewer.code.variantTemplate': '模板',"),
]

changes = 0
for old, new in fixes:
    if old in content:
        content = content.replace(old, new)
        changes += 1
        print(f"FIXED: {old[:70]}...")
    else:
        print(f"NOT FOUND: {old[:70]}...")

with open('apps/web/src/i18n/locales/zh-CN.ts', 'w') as f:
    f.write(content)

print(f"\nTotal changes: {changes}")
