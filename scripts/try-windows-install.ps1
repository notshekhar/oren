# Installs the oren in the current folder with install.ps1, from a server of its
# own instead of GitHub, then once more over the running one, as an update does.
# Leaves a picture of the screen beside it.
$ErrorActionPreference = 'Stop'

$port = 47912
$file = 'oren-win32-x64.exe'
$installer = Join-Path $PSScriptRoot '..\install.ps1'
$program = "$env:LOCALAPPDATA\Programs\oren\oren.exe"

function Assert-Running([string] $when) {
    foreach ($second in 1..60) {
        if (Get-Process oren -ErrorAction SilentlyContinue | Where-Object MainWindowHandle -ne 0) { return }
        Start-Sleep 1
    }
    throw "oren has no window $when"
}

function Save-Screen([string] $path) {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $picture = New-Object System.Drawing.Bitmap $screen.Width, $screen.Height
    [System.Drawing.Graphics]::FromImage($picture).CopyFromScreen($screen.Location, [System.Drawing.Point]::Empty, $screen.Size)
    $picture.Save($path)
}

$sum = (Get-FileHash $file -Algorithm SHA256).Hash.ToLower()
"$sum  $file" | Out-File SHA256SUMS -Encoding ascii
$serve = "Bun.serve({ port: $port, fetch: (request) => new Response(Bun.file('.' + new URL(request.url).pathname)) })"
$server = Start-Process bun -ArgumentList '-e', "`"$serve`"" -PassThru -WindowStyle Hidden
try {
    Start-Sleep 3
    $env:OREN_RELEASES = "http://localhost:$port"
    Get-Content -Raw $installer | Invoke-Expression
    Write-Host 'installed; waiting for its window'
    Assert-Running 'after it was installed'
    Start-Sleep 10
    Save-Screen "$PWD\installed.png"

    Write-Host 'updating it while it runs'
    # The way src/ipc/updates.ts runs it.
    $before = (Get-Process oren | Where-Object MainWindowHandle -ne 0).Id
    $update = Start-Process ".\$file" -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', '/RELAUNCH=1', "/LOG=$PWD\update.log" -PassThru
    # Not -Wait: that also waits for what the installer starts, which is oren.
    # Reading the handle now is what keeps the exit code to be read afterwards.
    $null = $update.Handle
    if (-not $update.WaitForExit(180000)) { throw 'the update does not finish' }
    if ($update.ExitCode) {
        Get-Content update.log -Tail 60 | Write-Host
        throw "the update stopped with $($update.ExitCode)"
    }
    Write-Host 'updated; waiting for its window'
    Assert-Running 'after the update'
    if ($before -contains (Get-Process oren | Where-Object MainWindowHandle -ne 0 | Select-Object -First 1).Id) { throw 'the update did not start a new oren' }
    if (-not (Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\oren.lnk")) { throw 'it is not in the Start menu' }
} finally {
    Stop-Process $server.Id
    # smoke.ts starts one of its own.
    Stop-Process -Name oren, oren-tailnet -Force -ErrorAction SilentlyContinue
}
Write-Host "installed and updated: $program"
