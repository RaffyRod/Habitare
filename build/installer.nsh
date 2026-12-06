; Create Habitare folders under the installing user's Documents
; ($DOCUMENTS = Documents / Mis documentos / Documentos by OS language).
!macro customInstall
  SetShellVarContext current
  CreateDirectory "$DOCUMENTS\Habitare"
  CreateDirectory "$DOCUMENTS\Habitare\backups"
  CreateDirectory "$DOCUMENTS\Habitare\DB Backups"
  CreateDirectory "$DOCUMENTS\Habitare\Notificaciones"
!macroend

; Before removing the app, snapshot AppData + Documents\Habitare into DB Backups.
; Note: this uninstaller logic ships with the build you install now; it runs the
; next time THAT build is uninstalled (electron-builder uninstaller lifecycle).
!macro customUnInstall
  SetShellVarContext current
  CreateDirectory "$DOCUMENTS\Habitare"
  CreateDirectory "$DOCUMENTS\Habitare\DB Backups"

  ; Prefer packaged script (extraResources → $INSTDIR\resources\uninstall-backup.ps1)
  StrCpy $0 "$INSTDIR\resources\uninstall-backup.ps1"
  IfFileExists "$0" do_file do_inline

  do_file:
    nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "$0"'
    Goto done_backup

  do_inline:
    ; Fallback if resources were already removed — still try to copy AppData + docs
    nsExec::ExecToLog '"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -Command "$$stamp=Get-Date -Format yyyy-MM-dd_HH-mm-ss; $$docs=[Environment]::GetFolderPath(''MyDocuments''); $$dest=Join-Path $$docs ''Habitare\DB Backups\uninstall-''+$$stamp; New-Item -ItemType Directory -Force -Path $$dest|Out-Null; foreach($$n in @(''habitare'',''Habitare'')){ $$s=Join-Path $$env:APPDATA $$n; if(Test-Path $$s){ Copy-Item $$s (Join-Path $$dest (''appdata\''+$$n)) -Recurse -Force -ErrorAction SilentlyContinue } }; $$h=Join-Path $$docs ''Habitare''; if(Test-Path $$h){ $$dd=Join-Path $$dest ''documents-Habitare''; New-Item -ItemType Directory -Force -Path $$dd|Out-Null; Get-ChildItem $$h -Force | Where-Object { $$_.Name -ne ''DB Backups'' } | ForEach-Object { Copy-Item $$_.FullName (Join-Path $$dd $$_.Name) -Recurse -Force -ErrorAction SilentlyContinue } }"'

  done_backup:
!macroend
