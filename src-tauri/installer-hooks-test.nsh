; Moku Test installer hooks intentionally avoid all machine-wide side effects.
; Do not terminate normal Moku/Tsunagu processes or alter the shared firewall rule.

!macro NSIS_HOOK_PREINSTALL
!macroend

!macro NSIS_HOOK_POSTINSTALL
!macroend

!macro NSIS_HOOK_PREUNINSTALL
!macroend
