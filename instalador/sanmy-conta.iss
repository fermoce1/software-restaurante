; Inno Setup - Sanmy Conta
; Ejecutar instalador\CREAR-INSTALADOR-CONTA.bat

#define MyAppName "Sanmy Conta"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "SolverMedia / Tecnosur"
#define MyAppURL "https://solvermedia.com"
#define MyAppExeName "Sanmy-Conta-Abrir.bat"

#ifexist "..\dist\conta-package\ABRIR-CONTA.bat"
  #define PackageDir "..\dist\conta-package"
#else
  #define PackageDir ".."
#endif

[Setup]
AppId={{B8C4D2E1-5F6A-7890-BCDE-1234567890CD}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
DefaultDirName={autopf}\Sanmy Conta
DefaultGroupName={#MyAppName}
DisableDirPage=yes
DisableProgramGroupPage=yes
OutputDir=..\dist
OutputBaseFilename=Sanmy-Conta-Setup
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
LicenseFile=TERMINOS-CONTA.txt
UninstallDisplayIcon={app}\sanmy-conta.ico

[Languages]
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"

[Files]
Source: "{#PackageDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: ".git\*,data\sanmy-conta.db,*.log"
Source: "TERMINOS-CONTA.txt"; DestDir: "{app}\instalador"

[Icons]
Name: "{group}\Sanmy Conta"; Filename: "{cmd}"; Parameters: "/c ""{app}\Sanmy-Conta-Abrir.bat"" silent"; WorkingDir: "{app}"; IconFilename: "{app}\sanmy-conta.ico"
Name: "{autodesktop}\Sanmy Conta"; Filename: "{cmd}"; Parameters: "/c ""{app}\Sanmy-Conta-Abrir.bat"" silent"; WorkingDir: "{app}"; IconFilename: "{app}\sanmy-conta.ico"; Tasks: desktopicon
Name: "{group}\Desinstalar {#MyAppName}"; Filename: "{app}\instalador\desinstalar-conta.bat"; WorkingDir: "{app}"

[Tasks]
Name: "desktopicon"; Description: "Crear icono en el escritorio"; GroupDescription: "Opciones adicionales:"; Flags: checkedonce

[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\instalador\post-instalacion-conta.ps1"" -InstallDir ""{app}"" -Silent"; StatusMsg: "Configurando Sanmy Conta..."; Flags: waituntilterminated
Filename: "{app}\{#MyAppExeName}"; Description: "Abrir Sanmy Conta ahora"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\node_modules"
Type: filesandordirs; Name: "{app}\runtime"
Type: files; Name: "{app}\data\sanmy-conta.db"

[Code]
function InitializeSetup(): Boolean;
begin
  Result := True;
end;
