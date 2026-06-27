; Inno Setup - Sanmy Restaurantes TPV (instalacion en un solo paso)
; Ejecutar instalador\CREAR-INSTALADOR.bat para generar el Setup.exe

#define MyAppName "Sanmy Restaurantes TPV"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "SolverMedia / Tecnosur"
#define MyAppURL "https://solvermedia.com"
#define MyAppExeName "Sanmy-Abrir.bat"

#ifexist "..\dist\package\ABRIR-SISTEMA.bat"
  #define PackageDir "..\dist\package"
#else
  #define PackageDir ".."
#endif

[Setup]
AppId={{A7B3C9D1-4E5F-6789-ABCD-0123456789AB}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
DefaultDirName={autopf}\Sanmy Restaurantes TPV
DefaultGroupName={#MyAppName}
DisableDirPage=yes
DisableProgramGroupPage=yes
OutputDir=dist
OutputBaseFilename=Sanmy-Restaurantes-TPV-Setup
Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
PrivilegesRequired=admin
LicenseFile=TERMINOS-Y-CONDICIONES.txt
UninstallDisplayIcon={app}\sanmy-tpv.ico

[Languages]
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"

[Files]
Source: "{#PackageDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs; Excludes: ".git\*,respaldo_*\*,sanmy*.html,sanny*.html,sanmmy*.html,tpv-solvermedia-backup*.html,tpv-completo.html,index.html,ultimo_codigo.txt,id_equipo.txt,*.log"
Source: "TERMINOS-Y-CONDICIONES.txt"; DestDir: "{app}\instalador"

[Icons]
Name: "{group}\Sanmy TPV"; Filename: "{cmd}"; Parameters: "/c ""{app}\Sanmy-Abrir.bat"""; WorkingDir: "{app}"; IconFilename: "{app}\sanmy-tpv.ico"
Name: "{group}\Desinstalar {#MyAppName}"; Filename: "{app}\instalador\desinstalar.bat"; WorkingDir: "{app}"

[Run]
Filename: "powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\instalador\post-instalacion.ps1"" -InstallDir ""{app}"" -Silent"; StatusMsg: "Configurando servidor e icono del escritorio..."; Flags: waituntilterminated
Filename: "{app}\{#MyAppExeName}"; Description: "Abrir Sanmy TPV ahora"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: filesandordirs; Name: "{app}\node_modules"
Type: filesandordirs; Name: "{app}\runtime"

[Code]
function NeedsPostInstall(): Boolean;
begin
  Result := not DirExists(ExpandConstant('{app}\node_modules\express'));
end;

function InitializeSetup(): Boolean;
begin
  Result := True;
end;
