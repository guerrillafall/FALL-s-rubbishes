$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
$htmlPath = Join-Path $dist '模拟人生？！.html'
$iconPng = Join-Path $root 'icon.png'
$iconIco = Join-Path $dist 'icon.ico'
$exePath = Join-Path $dist '模拟人生？！.exe'
$csPath = Join-Path $PSScriptRoot 'launcher.cs'

# 1. 先确保最新的单文件 HTML 已打包并通过自检
node (Join-Path $PSScriptRoot 'bundle.mjs')
if ($LASTEXITCODE -ne 0) { throw 'bundle.mjs failed' }

# 2. 用系统自带 .NET System.Drawing 生成多分辨率 Windows 图标 (.ico)
Add-Type -AssemblyName System.Drawing
$srcImg = [System.Drawing.Image]::FromFile($iconPng)
try {
    $sizes = @(16, 32, 48, 256)
    $pngChunks = @()
    foreach ($sz in $sizes) {
        $bmp = New-Object System.Drawing.Bitmap($sz, $sz)
        $g = [System.Drawing.Graphics]::FromImage($bmp)
        $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $g.DrawImage($srcImg, 0, 0, $sz, $sz)
        $ms = New-Object System.IO.MemoryStream
        $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
        $pngChunks += ,@($sz, $ms.ToArray())
        $ms.Dispose()
        $g.Dispose()
        $bmp.Dispose()
    }

    $fs = [System.IO.File]::Create($iconIco)
    $bw = New-Object System.IO.BinaryWriter($fs)
    try {
        # ICONDIR
        $bw.Write([uint16]0)
        $bw.Write([uint16]1)
        $bw.Write([uint16]$pngChunks.Count)
        $offset = 6 + 16 * $pngChunks.Count
        foreach ($chunk in $pngChunks) {
            $sz = $chunk[0]
            $bytes = $chunk[1]
            $dim = if ($sz -ge 256) { [byte]0 } else { [byte]$sz }
            $bw.Write($dim)
            $bw.Write($dim)
            $bw.Write([byte]0)
            $bw.Write([byte]0)
            $bw.Write([uint16]1)
            $bw.Write([uint16]32)
            $bw.Write([uint32]$bytes.Length)
            $bw.Write([uint32]$offset)
            $offset += $bytes.Length
        }
        foreach ($chunk in $pngChunks) {
            $bw.Write($chunk[1])
        }
    } finally {
        $bw.Dispose()
        $fs.Dispose()
    }
} finally {
    $srcImg.Dispose()
}

# 3. 用 Windows 内置 .NET Framework C# 编译器 (csc.exe) 编译带图标的单文件可执行程序
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = 'C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw '找不到系统内置 csc.exe' }

& $csc /nologo /optimize+ /target:winexe `
    /out:$exePath `
    /win32icon:$iconIco `
    /resource:"$htmlPath,simlife.html" `
    /resource:"$iconPng,icon.png" `
    /reference:System.Windows.Forms.dll `
    $csPath
if ($LASTEXITCODE -ne 0) { throw "csc.exe 编译失败（退出码 $LASTEXITCODE）" }

$info = Get-Item $exePath
$kb = [math]::Round($info.Length / 1024, 1)
Write-Output "已生成独立可执行程序：$($info.FullName)（$kb KB）"
