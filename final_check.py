#!/usr/bin/env python3
"""Final check: Find any remaining meaningful untranslated English strings."""

import re

with open('apps/web/src/i18n/locales/zh-CN.ts', 'r') as f:
    content = f.read()

# Extract all key-value pairs
pattern = re.compile(r"^\s*['\"]([^'\"]+)['\"]: ['\"](.+)['\"],?\s*$", re.MULTILINE)

issues = []
for m in pattern.finditer(content):
    key = m.group(1)
    value = m.group(2)

    # Skip short technical terms (3 chars or less)
    if len(value) <= 3:
        continue

    # Skip technical acronyms that are internationally recognized
    technical_terms = {
        'API', 'URL', 'JSON', 'JSX', 'HTML', 'CSS', 'PDF', 'PPTX', 'ZIP',
        'Markdown', 'Claude', 'Codex', 'Cursor', 'Gemini', 'Copilot',
        'Anthropic', 'OpenAI', 'Azure', 'Google', 'Vercel', 'Cloudflare',
        'BYOK', 'MCP', 'CLI', 'API', 'SDK', 'ID', 'PID', 'SKU',
        'HTTP', 'HTTPS', 'localhost', 'GitHub', 'TTS', 'SFX',
        'CMS', 'CRM', 'ERP', 'ITSM', 'OAuth', 'JWT', 'IP',
        'Token', 'DESIGN.md', 'SKILL.md', 'Bash', 'Glob', 'Grep',
        'Orbit', 'Nexu', 'Open', 'Design', 'AI',
        'sk-', 'sk-ant', 'AIza', 'http://', 'https://',
        'PNG', 'JPG', 'GIF', 'WebP', 'SVG', 'React',
        'ASCII', 'UTF', 'UTC', 'EST', 'PST', 'GMT', 'CET',
        'DE', 'EN', 'OK', 'MB', 'GB', 'KB', 'TB',
        'Mac', 'Windows', 'Linux', 'Node', 'Homebrew', 'npm',
        'Apache', 'MIT', 'BSD', 'GPL', 'npm', 'pnpm',
        'pages.dev', 'Vercel', 'GitHub', 'Codex', 'Nexu',
        'Anthropic API', 'OpenAI API', 'Google Gemini', 'Azure OpenAI',
        'Anthropic API', 'API · BYOK', 'Local CLI',
        '•', '·', '—', '—', '–', '→', '⤢', '⤓',
    }

    # Check if value is all technical terms
    words = re.findall(r'[A-Za-z][A-Za-z0-9._/-]*', value)
    all_technical = all(
        w in technical_terms
        or len(w) <= 3
        or w.startswith('sk-')
        or w.startswith('0x')
        or w.startswith('v')
        or re.match(r'^v\d', w)
        or re.match(r'^[A-Za-z]:', w)
        or w.startswith('http')
        or w.startswith('/')
        or w in ['id', 'ok', 'no', 'up', 'by', 'of', 'or', 'to', 'in', 'at', 'on']
        for w in words
    )

    if all_technical:
        continue

    # Check if value contains 3+ consecutive English words
    if re.search(r'\b[A-Za-z]{3,}\b', value):
        issues.append((key, value))

print(f"Remaining potentially untranslated entries ({len(issues)}):")
for key, value in issues:
    print(f"  {key}: {value}")
