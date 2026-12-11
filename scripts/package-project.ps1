$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$stamp = Get-Date -Format 'yyyy-MM-dd-HHmmss'
$staging = Join-Path $root "outputs/package-$stamp"
$zip = Join-Path $root "outputs/Comunidade-Transbordo-projeto-$stamp.zip"
$directories = @('app', 'worker', 'db', 'drizzle', 'public', 'scripts', 'tests')
$files = @('package.json', 'package-lock.json', 'tsconfig.json', 'next-env.d.ts',
  'next.config.ts', 'vite.config.ts', 'eslint.config.mjs', 'postcss.config.mjs',
  'drizzle.config.ts', '.gitignore', 'README.md', 'RELATORIO-AUDITORIA-2026-10-13.md')

New-Item -ItemType Directory -Path $staging | Out-Null
foreach ($directory in $directories) {
  Copy-Item -LiteralPath (Join-Path $root $directory) -Destination $staging -Recurse
}
foreach ($file in $files) {
  Copy-Item -LiteralPath (Join-Path $root $file) -Destination $staging
}
New-Item -ItemType Directory -Path (Join-Path $staging '.openai') | Out-Null
Copy-Item -LiteralPath (Join-Path $root '.openai/hosting.json') -Destination (Join-Path $staging '.openai/hosting.json')

$evidence = Join-Path $staging 'auditoria'
New-Item -ItemType Directory -Path $evidence | Out-Null
foreach ($file in @('results.json', 'editor-results.json', 'navigation-results.json', '390-top.png', '1440-top.png')) {
  Copy-Item -LiteralPath (Join-Path $root "outputs/browser-audit/$file") -Destination $evidence
}
Copy-Item -LiteralPath (Join-Path $root 'outputs/npm-audit.json') -Destination $evidence

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory($staging, $zip)
$archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
try {
  $names = @($archive.Entries | ForEach-Object { $_.FullName.Replace('\', '/') })
  foreach ($required in @('package.json', 'app/page.tsx', 'worker/index.ts', '.openai/hosting.json', 'public/transbordo/lidiane-santos.jpeg')) {
    if ($required -notin $names) { throw "Missing packaged file: $required" }
  }
  if ($names | Where-Object { $_ -match '(^|/)(node_modules|\.git|\.wrangler|\.vercel-cli)(/|$)|(^|/)\.env' }) {
    throw 'Unexpected cache, credential file or local database in archive.'
  }
  [pscustomobject]@{ Path = $zip; Entries = $archive.Entries.Count; Bytes = (Get-Item -LiteralPath $zip).Length }
} finally {
  $archive.Dispose()
}
