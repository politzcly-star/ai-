[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$PptxPath,
  [Parameter(Mandatory = $true)][ValidateNotNullOrEmpty()][string]$OutputDirectory
)

# Windows-only: PowerPoint COM is the project-native local renderer available
# on this machine. It opens one explicit local PPTX read-only and never reads
# Office profiles, account data, cookies, secrets, or network resources.
$ErrorActionPreference = 'Stop'
$resolvedPptx = (Resolve-Path -LiteralPath $PptxPath -ErrorAction Stop).Path
if ([IO.Path]::GetExtension($resolvedPptx) -ne '.pptx') { throw 'PptxPath must name a local .pptx file.' }
$artifactRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '.artifacts'))
$output = [IO.Path]::GetFullPath($OutputDirectory)
$rootPrefix = $artifactRoot.TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
if (!$output.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase) -or $output -eq $artifactRoot) { throw 'OutputDirectory must be a controlled child of evals/ppt-agent/.artifacts.' }
$relative = $output.Substring($rootPrefix.Length).Replace('\', '/')
if ($relative -notmatch '^(?:v2-(?:a|b(?:-r1)?|b2-r3(?:-page-number-fix)?|b2-r[124](?:-page-number-fix)?|b2-r4-role-geometry|b2-r5-node-fit|c-dual-track-r[23]|c-business-masters-r1)|v3-visual-proof-pack-r[123]|v4-ten-page-demo-r[12]|m5-clean-geometric-r11-r[1-9])/office-png(?:-[a-z0-9-]+)?$' -and $relative -notmatch '^(?:m6-production-integration-r(?:[1-9]|1[0-2])|m7-content-planner-r(?:[1-9]|10))/(?:clean-geometric|executive-editorial)/office-png$') { throw 'OutputDirectory must be a controlled V2, V3, V4, M5 R11, M6, or M7 production evidence directory.' }
foreach ($ancestor in @($artifactRoot, (Split-Path -Parent $output))) {
  if ((Test-Path -LiteralPath $ancestor) -and ((Get-Item -LiteralPath $ancestor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Reparse-point evidence paths are not permitted.' }
}
if (Test-Path -LiteralPath $output) {
  if ((Get-Item -LiteralPath $output -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse-point output paths are not permitted.' }
  if ((Get-ChildItem -LiteralPath $output -Force | Measure-Object).Count -gt 0) { throw 'OutputDirectory must be empty; this script never deletes existing evidence.' }
} else { New-Item -ItemType Directory -Path $output -Force | Out-Null }

$application = $null
$presentation = $null
$records = @()
$cleanup = $false
try {
  $application = New-Object -ComObject PowerPoint.Application
  # ReadOnly=true, Untitled=false, WithWindow=false keeps the operation hidden
  # and prevents a user document from being edited or saved.
  $presentation = $application.Presentations.Open($resolvedPptx, $true, $false, $false)
  $slides = $presentation.Slides.Count
  for ($index = 1; $index -le $slides; $index++) {
    $file = Join-Path $output ("slide-{0}.png" -f $index)
    $presentation.Slides.Item($index).Export($file, 'PNG', 1920, 1080)
    if (!(Test-Path -LiteralPath $file)) { throw "PowerPoint did not export slide $index." }
    Add-Type -AssemblyName System.Drawing
    $image = [Drawing.Image]::FromFile($file)
    try { $records += [pscustomobject]@{ slide = $index; file = [IO.Path]::GetFileName($file); bytes = (Get-Item -LiteralPath $file).Length; width = $image.Width; height = $image.Height } }
    finally { $image.Dispose() }
  }
} finally {
  if ($presentation) { try { $presentation.Close() } catch {} ; [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($presentation) }
  if ($application) { try { $application.Quit() } catch {} ; [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($application) }
  [GC]::Collect(); [GC]::WaitForPendingFinalizers(); [GC]::Collect()
  $cleanup = $true
}

[pscustomobject]@{ slides = $records.Count; files = $records; cleanup = $cleanup; outputProfileOrLog = $false } | ConvertTo-Json -Depth 4
