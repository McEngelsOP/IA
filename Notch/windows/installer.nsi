Unicode true
Name "Lyra Notch"
InstallDir "$LOCALAPPDATA\Programs\LyraNotch"
RequestExecutionLevel user
SetCompressor /SOLID lzma
OutFile "${SETUP_FILE}"

!include "MUI2.nsh"
!include "x64.nsh"
!include "WinVer.nsh"

!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_TEXT "Lyra Notch se abre en el borde de la pantalla. Haz clic en la píldora o pulsa Alt+L para ver los controles. Usa el botón de apagado en el panel para cerrar la aplicación."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Lyra Notch.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir Lyra Notch ahora"
!define MUI_FINISHPAGE_RUN_NOTCHECKED
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Function .onInit
  ${IfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Lyra Notch requiere Windows 10/11 de 64 bits. Se recomienda Windows 11."
    Abort
  ${EndIf}
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Este instalador requiere una edición de Windows de 64 bits."
    Abort
  ${EndIf}
FunctionEnd

Section "Lyra Notch"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  File /r "${PUBLISH_DIR}/*"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  CreateDirectory "$SMPROGRAMS\Lyra Notch"
  CreateShortcut "$SMPROGRAMS\Lyra Notch\Lyra Notch.lnk" "$INSTDIR\Lyra Notch.exe"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyraNotch" "DisplayName" "Lyra Notch"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyraNotch" "DisplayVersion" "0.1.0"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyraNotch" "Publisher" "Lyra Campus"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyraNotch" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyraNotch" "UninstallString" '$\"$INSTDIR\Desinstalar.exe$\"'
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyraNotch" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyraNotch" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  Delete "$SMPROGRAMS\Lyra Notch\Lyra Notch.lnk"
  RMDir "$SMPROGRAMS\Lyra Notch"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LyraNotch"
  RMDir /r "$LOCALAPPDATA\Programs\LyraNotch"
SectionEnd
