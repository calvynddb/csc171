param([string]$OutputPath)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
if (!$OutputPath) {
    $OutputPath = Join-Path (Split-Path -Parent $root) 'Below the Bell - Windows.zip'
}
$OutputPath = [IO.Path]::GetFullPath($OutputPath)
if (Test-Path -LiteralPath $OutputPath) { throw "Choose a new output file with -OutputPath. File exists at $OutputPath" }
$cache = Join-Path $root ("node_modules\.cache\btb-" + [guid]::NewGuid().ToString('N'))
$web = Join-Path $cache 'web'
$release = Join-Path $cache 'release'
$gameZip = Join-Path $cache 'game.zip'
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
[IO.Directory]::CreateDirectory($release) | Out-Null
Push-Location -LiteralPath $root
try {
    npm.cmd run build -- --mode portable --outDir "$web"
    if ($LASTEXITCODE -ne 0) { throw 'Game build failed.' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [IO.Compression.ZipFile]::CreateFromDirectory($web, $gameZip)
    Add-Type -AssemblyName System.Drawing
    $bitmap = [Drawing.Bitmap]::new("$root\public\icons\drowningBell.png")
    $file = [IO.File]::Create("$cache\bell.ico")
    try {
        [Drawing.Icon]::FromHandle($bitmap.GetHicon()).Save($file)
    } finally {
        $file.Dispose()
        $bitmap.Dispose()
    }
    & $compiler /nologo /target:exe /optimize+ /r:System.IO.Compression.dll "/resource:$gameZip,game.zip" "/win32icon:$cache\bell.ico" "/out:$release\Below the Bell.exe" "$root\launchers\BelowTheBell.cs"
    if ($LASTEXITCODE -ne 0) { throw 'Launcher build failed.' }
    Copy-Item -LiteralPath 'public\CREDITS.md','public\fonts\pixelify-sans-OFL.txt' -Destination $release
    $notices = foreach ($package in 'react','react-dom','scheduler','pixelfx') {
        $package
        Get-Content -LiteralPath "node_modules\$package\LICENSE" -Raw -Encoding UTF8
    }
    $notices | Set-Content -LiteralPath "$release\Third-party notices.txt" -Encoding UTF8
    @"
BELOW THE BELL

Extract the ZIP, then double-click Below the Bell.exe on Windows 10 or 11.
Keep the launcher open while playing. The game runs locally in your browser.
If a tab does not open, visit http://127.0.0.1:5188/ while the launcher is running.
No internet connection or Node.js installation is needed. Use the same browser
profile to keep your local settings and progress.

Choose a planner above Descend, then click a weapon rack. Head north past the bell.
Clear each wave to open the next gate.
From the main menu, Simulations lets you compare bots, watch one or play a checkpoint.

WASD     Move                  Mouse        Aim
Shift    Sprint                Left click   Attack
Space    Dodge                 E            Interact
Q        Use item              Esc or P     Pause and settings

To quit, close the game tab and then the launcher window.
"@ | Set-Content -LiteralPath "$release\Read me.txt" -Encoding UTF8
    [IO.Compression.ZipFile]::CreateFromDirectory($release, $OutputPath)
    Get-Item -LiteralPath $OutputPath | Select-Object FullName,Length
} finally {
    Pop-Location
}
