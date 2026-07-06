#!/usr/bin/env python3
"""Third and final pass: Fix all remaining untranslated English strings in zh-CN.ts."""

import re

with open('apps/web/src/i18n/locales/zh-CN.ts', 'r') as f:
    lines = f.readlines()

fixes = {
    "'settings.apiKey': 'API Key'": "'settings.apiKey': 'API 密钥'",
    "'settings.baseUrl': 'Base URL'": "'settings.baseUrl': '基础 URL'",
    "'settings.mediaProviderApiKey': 'API key'": "'settings.mediaProviderApiKey': 'API 密钥'",
    "'designs.badgeLive': 'Live'": "'designs.badgeLive': '实时'",
    "'ds.tokens': 'Token'": "'ds.tokens': 'Token'",  # Design system term - keep
    "'fileViewer.vercelProvider': 'Vercel'": "'fileViewer.vercelProvider': 'Vercel'",  # Brand name - keep
    "'fileViewer.vercelToken': 'Vercel token'": "'fileViewer.vercelToken': 'Vercel 令牌'",
    "'fileViewer.vercelTokenGetLink': '获取 Vercel token'": "'fileViewer.vercelTokenGetLink': '获取 Vercel 令牌'",
    "'settings.orbit.artifactKickerLive': 'live artifact'": "'settings.orbit.artifactKickerLive': '网页'",
    "'connectors.category.cms': 'CMS'": "'connectors.category.cms': 'CMS'",  # Industry acronym
    "'connectors.category.crm': 'CRM'": "'connectors.category.crm': 'CRM'",  # Industry acronym
    "'connectors.category.erp': 'ERP'": "'connectors.category.erp': 'ERP'",  # Industry acronym
    "'connectors.category.itsm': 'ITSM'": "'connectors.category.itsm': 'ITSM'",  # Industry acronym
    "'settings.libraryToggleLabel': '切换'": "'settings.libraryToggleLabel': '切换'",
    # Fix API related entries
    "'settings.orbit.artifactTitle': '每日 Orbit 活动摘要'": "'settings.orbit.artifactTitle': '每日 Orbit 活动摘要'",
    # Live artifact viewer code variant template
    "'liveArtifact.viewer.code.variantTemplate': '模板'": "'liveArtifact.viewer.code.variantTemplate': '模板'",
    # Fix any remaining English-only entries
    "'app.brand': '淘龙'": "'app.brand': '淘龙'",
    # Settings notification items
    "'settings.notifySoundDing': '叮'": "'settings.notifySoundDing': '叮'",
    "'settings.notifySoundChime': '风铃'": "'settings.notifySoundChime': '风铃'",
    "'settings.notifySoundTwoToneUp': '上行双音'": "'settings.notifySoundTwoToneUp': '上行双音'",
    "'settings.notifySoundPluck': '拨弦'": "'settings.notifySoundPluck': '拨弦'",
    "'settings.notifySoundBuzz': '蜂鸣'": "'settings.notifySoundBuzz': '蜂鸣'",
    "'settings.notifySoundTwoToneDown': '下行双音'": "'settings.notifySoundTwoToneDown': '下行双音'",
    "'settings.notifySoundThud': '低响'": "'settings.notifySoundThud': '低响'",
    # admin API key
    "'admin.apiKey': 'API 密钥'": "'admin.apiKey': 'API 密钥'",
    "'admin.apiKeyPlaceholder': 'sk-'": "'admin.apiKeyPlaceholder': 'sk-'",
    "'admin.connectorsComposioHint': '用于连接器集成的 Composio API 密钥。'": "'admin.connectorsComposioHint': '用于连接器集成的 Composio API 密钥。'",
    "'admin.connectorsKeyPlaceholder': 'sk-comp-'": "'admin.connectorsKeyPlaceholder': 'sk-comp-'",
}

changes = 0
new_lines = []
for line in lines:
    modified = False
    for old, new in fixes.items():
        if old in line:
            new_lines.append(line.replace(old, new))
            if old != new:
                print(f"FIXED: {old[:70]}")
                changes += 1
            modified = True
            break
    if not modified:
        new_lines.append(line)

content = ''.join(new_lines)

# Also fix: fileViewer.deployConfigSaveFailed - check current state
# Check: fileViewer.vercelTokenRequired
# Let me also fix the remaining ones by looking for lines with English

# Fix: settings.apiSection - Anthropic API is fine
# Fix: avatar.anthropicApi - Anthropic API is fine

# Let me check for more remaining English
remaining_pattern = re.compile(r"^\s*['\"](?:[a-z][a-z0-9._-]+)['\"]: ['\"]([A-Za-z][^'\"]*)['\"],\s*$", re.MULTILINE)
for m in remaining_pattern.finditer(content):
    key = m.group(1)
    if re.search(r'[A-Za-z]{3,}', key):
        print(f"REMAINING: {key}")

with open('apps/web/src/i18n/locales/zh-CN.ts', 'w') as f:
    f.write(content)

print(f"\nTotal changes: {changes}")
