; Texts, colours and extra steps for the Windows installer. Tauri includes this
; near the top of its own script, so the defines here win over the defaults.
; Artwork: sidebar.bmp and header.bmp, drawn by installer-art.html.

!define MUI_BGCOLOR "F6F1E7"
!define MUI_TEXTCOLOR "2B2722"

!define MUI_WELCOMEPAGE_TITLE "Welcome to ebuck readeer"
!define MUI_WELCOMEPAGE_TEXT "A quiet place for your books: read them, highlight them, and keep a journal of what you have read.$\r$\n$\r$\nThis takes about a minute and doesn't need an administrator. Your library stays on this computer.$\r$\n$\r$\nClick Next to begin."

!define MUI_LICENSEPAGE_TEXT_TOP "Free software, yours to use, study, share and change."
!define MUI_LICENSEPAGE_TEXT_BOTTOM "ebuck readeer is based on Koodo Reader and shared under the same license, the GNU AGPL version 3. Click Continue to go on."
!define MUI_LICENSEPAGE_BUTTON "&Continue"

!define MUI_DIRECTORYPAGE_TEXT_TOP "The suggested folder is fine for most people. To use another one, click Browse. Next starts the installation."

!macro NSIS_HOOK_PREFINISHPAGE
  !define MUI_FINISHPAGE_TITLE "Ready to read"
  !define MUI_FINISHPAGE_TEXT "ebuck readeer is installed.$\r$\n$\r$\nAdd your first book with Import, or look through the free classics in Discover."
  !define MUI_FINISHPAGE_RUN_TEXT "Open ebuck readeer now"
  !define MUI_UNCONFIRMPAGE_TEXT_TOP "This removes ebuck readeer from your computer. Your books, notes and settings stay, unless you tick the box below."
!macroend

; The .msi of earlier builds had another publisher, so Tauri's own check for it
; finds nothing. Look for it by name and offer to remove it.
Var OldMsiIndex
Var OldMsiKey
Var OldMsiName
Var OldMsiFlag
!macro NSIS_HOOK_PREINSTALL
  StrCpy $OldMsiIndex 0
  old_msi_next:
    EnumRegKey $OldMsiKey HKLM "${WINDOWSUNINSTKEY}" $OldMsiIndex
    StrCmp $OldMsiKey "" old_msi_done
    IntOp $OldMsiIndex $OldMsiIndex + 1
    ReadRegStr $OldMsiName HKLM "${WINDOWSUNINSTKEY}\$OldMsiKey" "DisplayName"
    StrCmp $OldMsiName "${PRODUCTNAME}" 0 old_msi_next
    ReadRegDWORD $OldMsiFlag HKLM "${WINDOWSUNINSTKEY}\$OldMsiKey" "WindowsInstaller"
    StrCmp $OldMsiFlag 1 0 old_msi_next
    MessageBox MB_YESNO|MB_ICONQUESTION "An earlier copy of ${PRODUCTNAME} is on this computer. Remove it, so you don't end up with two?$\r$\n$\r$\nYour books, notes and settings are kept. Windows will ask for permission." /SD IDNO IDNO old_msi_done
    DetailPrint "Removing the earlier copy..."
    ExecWait '"$SYSDIR\msiexec.exe" /x $OldMsiKey /qb' $OldMsiFlag
    ${If} $OldMsiFlag <> 0
    ${AndIf} $OldMsiFlag <> 3010
      MessageBox MB_OK|MB_ICONINFORMATION "The earlier copy wasn't removed. You can remove it later in Windows Settings, under Apps." /SD IDOK
    ${EndIf}
  old_msi_done:
!macroend
