import re

# Read en.ts
with open('apps/web/src/i18n/locales/en.ts', 'r') as f:
    en_content = f.read()

# Read zh-CN.ts
with open('apps/web/src/i18n/locales/zh-CN.ts', 'r') as f:
    zh_content = f.read()

# Extract keys and values from en.ts
en_keys = {}
for line in en_content.split('\n'):
    m = re.match(r"\s*['\"]([^'\"]+)['\"]: (.*),?$", line)
    if m:
        key = m.group(1)
        value = m.group(2)
        if value.startswith("'") and (value.endswith("',") or value.endswith("'")):
            value = value[1:-2] if value.endswith("',") else value[1:-1]
        elif value.startswith('"') and (value.endswith('",') or value.endswith('"')):
            value = value[1:-2] if value.endswith('",') else value[1:-1]
        en_keys[key] = value

# Extract keys and values from zh-CN.ts
zh_keys = {}
for line in zh_content.split('\n'):
    m = re.match(r"\s*['\"]([^'\"]+)['\"]: (.*),?$", line)
    if m:
        key = m.group(1)
        value = m.group(2)
        if value.startswith("'") and (value.endswith("',") or value.endswith("'")):
            value = value[1:-2] if value.endswith("',") else value[1:-1]
        elif value.startswith('"') and (value.endswith('",') or value.endswith('"')):
            value = value[1:-2] if value.endswith('",') else value[1:-1]
        zh_keys[key] = value

# Find missing or untranslated
missing = []
untranslated = []
for key, en_val in sorted(en_keys.items()):
    if key not in zh_keys:
        missing.append((key, en_val))
    else:
        zh_val = zh_keys[key]
        if zh_val == en_val:
            untranslated.append((key, en_val))
        elif re.search(r'[A-Za-z]{3,}', zh_val):
            untranslated.append((key, en_val, zh_val))

print(f'=== Missing keys in zh-CN.ts ({len(missing)}) ===')
for k, v in missing:
    print(f'  {k}: {v}')

print(f'\n=== Untranslated (contains English) in zh-CN.ts ({len(untranslated)}) ===')
for item in untranslated:
    if len(item) == 2:
        print(f'  {item[0]}: {item[1]}')
    else:
        print(f'  {item[0]}: en="{item[1]}" | zh="{item[2]}"')
