; Create local Habitare backup folder under the installing user's Documents
; ($DOCUMENTS resolves to Documents / Mis documentos / etc. by OS language).
!macro customInstall
  CreateDirectory "$DOCUMENTS\Habitare"
  CreateDirectory "$DOCUMENTS\Habitare\backups"
!macroend
