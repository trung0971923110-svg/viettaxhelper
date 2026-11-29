Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
currentDir = fso.GetParentFolderName(WScript.ScriptFullName)
batPath = currentDir & "\ket-noi-sql-server-online.bat"

' Chay file bat hoan toan an (0 = hide window, False = khong block)
WshShell.Run "cmd /c """ & batPath & """", 0, False

MsgBox "Duong ham SQL Server (bore.pub) da duoc kich hoat chay ngam 24/7!" & vbCrLf & vbCrLf & _
       "- Tu dong ket noi lai khi co mang." & vbCrLf & _
       "- Khong hien cua so den lam vuong man hinh." & vbCrLf & _
       "- De dung lai, hay chay file: dung-duong-ham.bat", vbInformation, "VietTaxHelper - SQL Tunnel"
