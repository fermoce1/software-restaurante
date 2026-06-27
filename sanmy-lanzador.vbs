Set WshShell = CreateObject("WScript.Shell")

Set Fso = CreateObject("Scripting.FileSystemObject")



root = Fso.GetParentFolderName(WScript.ScriptFullName)

WshShell.CurrentDirectory = root



launcher = root & "\Sanmy-Abrir.bat"

If Not Fso.FileExists(launcher) Then

    launcher = root & "\ABRIR-SISTEMA.bat"

End If



If Not Fso.FileExists(launcher) Then

    MsgBox "No se encuentra el lanzador de Sanmy en:" & vbCrLf & root, vbCritical, "Sanmy TPV"

    WScript.Quit 1

End If



' Ventana minimizada (7) para que arranque bien el navegador en Windows

WshShell.Run """" & launcher & """", 7, False

