; oren for Windows. package.ts gives Version, AppDir, OutDir and OutName.
[Setup]
; Never change it: it is how the next version finds this one.
AppId={{3FC5B6DE-F77E-4769-ACCB-BCF0075F10E8}
AppName=oren
AppVersion={#Version}
AppPublisher=notshekhar
AppPublisherURL=https://github.com/notshekhar/oren
DefaultDirName={autopf}\oren
DisableProgramGroupPage=yes
DisableDirPage=yes
; Only for whoever installs it, so nobody has to be an administrator.
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir={#OutDir}
OutputBaseFilename={#OutName}
SetupIconFile=..\..\branding\oren.ico
UninstallDisplayIcon={app}\oren.exe
WizardStyle=modern
Compression=lzma2
SolidCompression=yes

[InstallDelete]
; A version leaves no file of the one before it to be loaded by mistake.
Type: filesandordirs; Name: "{app}\resources\app"

[Files]
Source: "{#AppDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs

[Icons]
; The id is main.ts's: Windows shows notifications only of a program it knows by one.
Name: "{autoprograms}\oren"; Filename: "{app}\oren.exe"; AppUserModelID: "dev.notshekhar.oren"

[Run]
Filename: "{app}\oren.exe"; Description: "Open oren"; Flags: nowait postinstall skipifsilent
; oren's own update (src/ipc/updates.ts) asks to be opened again.
Filename: "{app}\oren.exe"; Flags: nowait; Check: IsUpdate

[Code]
function IsUpdate: Boolean;
begin
  Result := ExpandConstant('{param:RELAUNCH|0}') = '1';
end;

// Windows does not replace the files of a program that runs. The agents run as
// oren.exe too. Without /T: this installer may itself be what oren started.
procedure EndOren;
var
  Code: Integer;
begin
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM oren.exe', '', SW_HIDE, ewWaitUntilTerminated, Code);
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM oren-tailnet.exe', '', SW_HIDE, ewWaitUntilTerminated, Code);
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  EndOren;
  Result := '';
end;

function InitializeUninstall: Boolean;
begin
  EndOren;
  Result := True;
end;
