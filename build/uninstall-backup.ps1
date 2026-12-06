# Habitare — full data snapshot on uninstall
# Destination: Documents\Habitare\DB Backups\uninstall-YYYY-MM-DD_HH-mm-ss\
$ErrorActionPreference = "Continue"

function Get-DocumentsPath {
  $p = [Environment]::GetFolderPath("MyDocuments")
  if (-not [string]::IsNullOrWhiteSpace($p) -and (Test-Path $p)) { return $p }
  $userProfile = $env:USERPROFILE
  foreach ($name in @("Documents", "Mis documentos", "Documentos")) {
    $candidate = Join-Path $userProfile $name
    if (Test-Path $candidate) { return $candidate }
  }
  return (Join-Path $userProfile "Documents")
}

$stamp = Get-Date -Format "yyyy-MM-dd_HH-mm-ss"
$documents = Get-DocumentsPath
$habitareDocs = Join-Path $documents "Habitare"
$destRoot = Join-Path $habitareDocs "DB Backups"
$dest = Join-Path $destRoot "uninstall-$stamp"

New-Item -ItemType Directory -Force -Path $dest | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $dest "appdata") | Out-Null
New-Item -ItemType Directory -Force -Path (Join-Path $dest "documents-Habitare") | Out-Null

# Electron userData may be "habitare" (package name) or "Habitare" (productName)
$appDataRoots = @(
  (Join-Path $env:APPDATA "habitare"),
  (Join-Path $env:APPDATA "Habitare")
) | Select-Object -Unique

foreach ($src in $appDataRoots) {
  if (-not (Test-Path $src)) { continue }
  $leaf = Split-Path $src -Leaf
  $target = Join-Path (Join-Path $dest "appdata") $leaf
  Copy-Item -Path $src -Destination $target -Recurse -Force -ErrorAction SilentlyContinue
}

# Documents\Habitare contents (recibos, notificaciones, backups JSON) — exclude DB Backups
if (Test-Path $habitareDocs) {
  $docsDest = Join-Path $dest "documents-Habitare"
  Get-ChildItem -LiteralPath $habitareDocs -Force -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -ne "DB Backups" } |
    ForEach-Object {
      Copy-Item -LiteralPath $_.FullName -Destination (Join-Path $docsDest $_.Name) -Recurse -Force -ErrorAction SilentlyContinue
    }
}

$readme = @"
Habitare — backup automatico al desinstalar
Creado: $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")

Contenido:
- appdata\     Base de datos Postgres (pgdata), runtime.json y perfil Electron
- documents-Habitare\   Recibos PDF, notificaciones, backups JSON y demas archivos de Documentos\Habitare

Para restaurar en una instalacion nueva:
1. Cierra Habitare.
2. Copia el contenido de appdata\<nombre>\ dentro de %APPDATA%\habitare\ (o Habitare).
3. Si hace falta, restaura PDFs desde documents-Habitare\ a Documentos\Habitare\.
"@
Set-Content -LiteralPath (Join-Path $dest "README.txt") -Value $readme -Encoding UTF8

Write-Output "Habitare uninstall backup OK: $dest"
exit 0
