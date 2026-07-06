# Taolong AI local development environment template.
# Copy or edit local-dev-env.local.ps1 with your own local values.
# Do not paste real keys into this example file.
#
# Load in PowerShell:
#   . D:\taolong-ai-src\local-dev-env.local.ps1
#
# Start later with the repo lifecycle command, for example:
#   corepack pnpm tools-dev run web --daemon-port 7456 --web-port 3000

$ErrorActionPreference = 'Stop'

function Set-LocalEnvIfValue {
  param(
    [Parameter(Mandatory = $true)][string]$Name,
    [AllowEmptyString()][string]$Value
  )

  if ($null -ne $Value -and $Value.Trim().Length -gt 0) {
    Set-Item -Path "Env:$Name" -Value $Value.Trim()
  }
}

# Required local runtime defaults.
$env:OD_DATA_DIR = 'D:\taolong-ai-src\.local-data'
$env:OD_MEDIA_CONFIG_DIR = 'D:\taolong-ai-src\.local-secrets'
$env:OD_PORT = '7456'
$env:OD_BIND_HOST = '127.0.0.1'
$env:OD_WEB_PORT = '3000'
$env:OD_DAEMON_URL = 'http://127.0.0.1:7456'
$env:OD_ALLOWED_ORIGINS = 'http://127.0.0.1:3000,http://localhost:3000'
$env:OD_PUBLIC_BASE_URL = 'http://127.0.0.1:3000'
$env:APP_BASE_URL = 'http://127.0.0.1:3000'
$env:NEXT_PUBLIC_SITE_URL = 'http://127.0.0.1:3000'
$env:NEXT_DISABLE_TURBOPACK = '1'

# Optional local behavior toggles.
# Keep stubs disabled unless a smoke test explicitly asks for deterministic fake media.
$env:OD_MEDIA_ALLOW_STUBS = ''
$env:OD_CODEX_DISABLE_PLUGINS = ''
$env:PUPPETEER_EXECUTABLE_PATH = ''

# Text/agent provider keys. Fill only the providers you will use.
$LOCAL_OPENAI_API_KEY = ''
$LOCAL_OPENAI_BASE_URL = ''
$LOCAL_ANTHROPIC_API_KEY = ''
$LOCAL_ANTHROPIC_BASE_URL = ''
$LOCAL_DEEPSEEK_API_KEY = ''
$LOCAL_QODER_PERSONAL_ACCESS_TOKEN = ''

Set-LocalEnvIfValue 'OPENAI_API_KEY' $LOCAL_OPENAI_API_KEY
Set-LocalEnvIfValue 'OD_OPENAI_API_KEY' $LOCAL_OPENAI_API_KEY
Set-LocalEnvIfValue 'OPENAI_BASE_URL' $LOCAL_OPENAI_BASE_URL
Set-LocalEnvIfValue 'OD_OPENAI_BASE_URL' $LOCAL_OPENAI_BASE_URL
Set-LocalEnvIfValue 'ANTHROPIC_API_KEY' $LOCAL_ANTHROPIC_API_KEY
Set-LocalEnvIfValue 'ANTHROPIC_BASE_URL' $LOCAL_ANTHROPIC_BASE_URL
Set-LocalEnvIfValue 'DEEPSEEK_API_KEY' $LOCAL_DEEPSEEK_API_KEY
Set-LocalEnvIfValue 'QODER_PERSONAL_ACCESS_TOKEN' $LOCAL_QODER_PERSONAL_ACCESS_TOKEN

# Media/search provider keys. Fill only what the P4/P5/P6 smoke needs.
$LOCAL_GOOGLE_API_KEY = ''
$LOCAL_GEMINI_API_KEY = ''
$LOCAL_FAL_KEY = ''
$LOCAL_REPLICATE_API_TOKEN = ''
$LOCAL_TAVILY_API_KEY = ''
$LOCAL_VOLCENGINE_API_KEY = ''
$LOCAL_ARK_API_KEY = ''
$LOCAL_GROK_API_KEY = ''
$LOCAL_XAI_API_KEY = ''
$LOCAL_NANOBANANA_API_KEY = ''
$LOCAL_BFL_API_KEY = ''
$LOCAL_KLING_API_KEY = ''
$LOCAL_MIDJOURNEY_API_KEY = ''
$LOCAL_MINIMAX_API_KEY = ''
$LOCAL_SUNO_API_KEY = ''
$LOCAL_UDIO_API_KEY = ''
$LOCAL_ELEVENLABS_API_KEY = ''
$LOCAL_FISHAUDIO_API_KEY = ''

Set-LocalEnvIfValue 'GOOGLE_API_KEY' $LOCAL_GOOGLE_API_KEY
Set-LocalEnvIfValue 'OD_GOOGLE_API_KEY' $LOCAL_GOOGLE_API_KEY
Set-LocalEnvIfValue 'GEMINI_API_KEY' $LOCAL_GEMINI_API_KEY
Set-LocalEnvIfValue 'OD_NANOBANANA_API_KEY' $LOCAL_NANOBANANA_API_KEY
Set-LocalEnvIfValue 'FAL_KEY' $LOCAL_FAL_KEY
Set-LocalEnvIfValue 'OD_FAL_KEY' $LOCAL_FAL_KEY
Set-LocalEnvIfValue 'REPLICATE_API_TOKEN' $LOCAL_REPLICATE_API_TOKEN
Set-LocalEnvIfValue 'OD_REPLICATE_API_TOKEN' $LOCAL_REPLICATE_API_TOKEN
Set-LocalEnvIfValue 'TAVILY_API_KEY' $LOCAL_TAVILY_API_KEY
Set-LocalEnvIfValue 'OD_TAVILY_API_KEY' $LOCAL_TAVILY_API_KEY
Set-LocalEnvIfValue 'VOLCENGINE_API_KEY' $LOCAL_VOLCENGINE_API_KEY
Set-LocalEnvIfValue 'OD_VOLCENGINE_API_KEY' $LOCAL_VOLCENGINE_API_KEY
Set-LocalEnvIfValue 'ARK_API_KEY' $LOCAL_ARK_API_KEY
Set-LocalEnvIfValue 'OD_GROK_API_KEY' $LOCAL_GROK_API_KEY
Set-LocalEnvIfValue 'XAI_API_KEY' $LOCAL_XAI_API_KEY
Set-LocalEnvIfValue 'BFL_API_KEY' $LOCAL_BFL_API_KEY
Set-LocalEnvIfValue 'OD_BFL_API_KEY' $LOCAL_BFL_API_KEY
Set-LocalEnvIfValue 'KLING_API_KEY' $LOCAL_KLING_API_KEY
Set-LocalEnvIfValue 'OD_KLING_API_KEY' $LOCAL_KLING_API_KEY
Set-LocalEnvIfValue 'OD_MIDJOURNEY_API_KEY' $LOCAL_MIDJOURNEY_API_KEY
Set-LocalEnvIfValue 'MINIMAX_API_KEY' $LOCAL_MINIMAX_API_KEY
Set-LocalEnvIfValue 'OD_MINIMAX_API_KEY' $LOCAL_MINIMAX_API_KEY
Set-LocalEnvIfValue 'OD_SUNO_API_KEY' $LOCAL_SUNO_API_KEY
Set-LocalEnvIfValue 'OD_UDIO_API_KEY' $LOCAL_UDIO_API_KEY
Set-LocalEnvIfValue 'ELEVENLABS_API_KEY' $LOCAL_ELEVENLABS_API_KEY
Set-LocalEnvIfValue 'OD_ELEVENLABS_API_KEY' $LOCAL_ELEVENLABS_API_KEY
Set-LocalEnvIfValue 'FISH_AUDIO_API_KEY' $LOCAL_FISHAUDIO_API_KEY
Set-LocalEnvIfValue 'OD_FISHAUDIO_API_KEY' $LOCAL_FISHAUDIO_API_KEY

# Optional SMTP/email. Leave blank for local smoke unless email flows are in scope.
$LOCAL_SMTP_HOST = ''
$LOCAL_SMTP_PORT = ''
$LOCAL_SMTP_USER = ''
$LOCAL_SMTP_PASS = ''
$LOCAL_SMTP_FROM = ''

Set-LocalEnvIfValue 'SMTP_HOST' $LOCAL_SMTP_HOST
Set-LocalEnvIfValue 'SMTP_PORT' $LOCAL_SMTP_PORT
Set-LocalEnvIfValue 'SMTP_USER' $LOCAL_SMTP_USER
Set-LocalEnvIfValue 'SMTP_PASS' $LOCAL_SMTP_PASS
Set-LocalEnvIfValue 'SMTP_FROM' $LOCAL_SMTP_FROM

# Optional connector bootstrap. Most Composio config is stored by daemon UI/API.
$LOCAL_COMPOSIO_API_KEY = ''
Set-LocalEnvIfValue 'COMPOSIO_API_KEY' $LOCAL_COMPOSIO_API_KEY

Write-Host 'Taolong local env loaded for http://127.0.0.1:3000 -> daemon http://127.0.0.1:7456'
