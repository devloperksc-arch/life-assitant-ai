' TADASHI LifeOS — Silent Windows App Launcher
' Starts the local static server hidden (if not already running) and opens TADASHI in standalone App mode.
Option Explicit

Dim fso, shell, scriptDir, rootDir, url, edgeExe, chromeExe, i, ready

Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
rootDir = fso.GetParentFolderName(scriptDir)
url = "http://127.0.0.1:8000/"

Function IsServerReady()
  On Error Resume Next
  Dim http
  Set http = CreateObject("MSXML2.XMLHTTP")
  http.Open "GET", "http://127.0.0.1:8000/health", False
  http.Send
  If Err.Number = 0 And http.Status = 200 Then
    IsServerReady = True
  Else
    IsServerReady = False
  End If
  On Error GoTo 0
End Function

If Not IsServerReady() Then
  shell.CurrentDirectory = rootDir
  shell.Run "node ""scripts\static-server.js""", 0, False
  ready = False
  For i = 1 To 25
    WScript.Sleep 200
    If IsServerReady() Then
      ready = True
      Exit For
    End If
  Next
End If

' Prefer Edge or Chrome in standalone --app window mode; fallback to default browser
edgeExe = shell.ExpandEnvironmentStrings("%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe")
If Not fso.FileExists(edgeExe) Then
  edgeExe = shell.ExpandEnvironmentStrings("%ProgramFiles%\Microsoft\Edge\Application\msedge.exe")
End If

chromeExe = shell.ExpandEnvironmentStrings("%ProgramFiles%\Google\Chrome\Application\chrome.exe")
If Not fso.FileExists(chromeExe) Then
  chromeExe = shell.ExpandEnvironmentStrings("%LocalAppData%\Google\Chrome\Application\chrome.exe")
End If

If fso.FileExists(edgeExe) Then
  shell.Run """" & edgeExe & """ --app=" & url, 1, False
ElseIf fso.FileExists(chromeExe) Then
  shell.Run """" & chromeExe & """ --app=" & url, 1, False
Else
  shell.Run url, 1, False
End If
