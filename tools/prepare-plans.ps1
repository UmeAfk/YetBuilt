param(
    [Parameter(Mandatory)][int[]]$Floors,
    [Parameter(Mandatory)][string]$SourceDirectory
)

$ErrorActionPreference = 'Stop'
$planRoot = Join-Path $PSScriptRoot '../assets/plans'
$outputRoot = [IO.Path]::GetFullPath($planRoot)
$sourceRoot = (Resolve-Path -LiteralPath $SourceDirectory).Path
if (-not (Test-Path -LiteralPath $sourceRoot -PathType Container)) { throw 'SourceDirectory must be a folder' }
if ($sourceRoot.TrimEnd('\', '/') -ieq $outputRoot -or $sourceRoot.StartsWith($outputRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw 'Keep original source PNGs outside assets/plans' }
$sourcePlans = @{
    9 = @('9 TH NORTH - 2.png', '9 TH NORTH - 2_2D.png')
    10 = @('10 TH NORTH - 2.png', '10 TH NORTH - 2_2D.png')
    11 = @('11TH NORTH - 2.png', '11 TH NORTH - 2_2D.png')
    12 = @('12 TH NORTH - 2.png', '12 TH NORTH - 2_2D.png')
    13 = @('13 TH NORTH - 2.png', '13 TH NORTH - 2_2D.png')
    14 = @('14 TH NORTH - 2.png', '14 TH NORTH - 2_2D.png')
    15 = @('15 TH NORTH - 2.png', '15 TH NORTH - 2_2D.png')
    16 = @('16 TH NORTH - 2.png', '16 TH NORTH - 2_2D.png')
    17 = @('17 TH NORTH - 2.png', '17 TH NORTH - 2_2D.png')
    18 = @('18 TH NORTH - 2.png', '18 TH NORTH - 2_2D.png')
    19 = @('19 TH NORTH - 2.png', '19 TH NORTH - 2_2D.png')
    20 = @('20 TH NORTH - 2.png', '20 TH NORTH - 2_2D.png')
    21 = @('21 NORTH - 2.png', '21 NORTH - 2_2D.png')
    22 = @('22 NORTH - 2.png', '22NORTH - 2_2D.png')
    23 = @('23 TH NORTH - 2.png', '23 NORTH - 2_2D.png')
}

New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null
foreach ($floor in $Floors) {
    if (-not $sourcePlans.ContainsKey($floor)) { throw "No supplied source pair for Floor $floor" }
    $outline = Join-Path $sourceRoot "${floor}_Floorplan.png"
    $furnished = Join-Path $sourceRoot "${floor}_2D.png"
    foreach ($index in 0, 1) {
        $canonical = @($outline, $furnished)[$index]
        $legacy = Join-Path $sourceRoot $sourcePlans[$floor][$index]
        if (-not (Test-Path -LiteralPath $canonical)) {
            if (-not (Test-Path -LiteralPath $legacy)) { throw "Missing source image: $canonical" }
            if ($index -eq 0) { $outline = $legacy } else { $furnished = $legacy }
        }
    }
    & ffmpeg -y -v error -i $outline -vf 'lutrgb=r=255:g=255:b=255' -pix_fmt bgra -c:v libwebp -lossless 1 -compression_level 6 (Join-Path $outputRoot "${floor}_Floorplan.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor outline export failed" }
    & ffmpeg -y -v error -i $furnished -c:v libwebp -quality 94 -compression_level 6 -preset picture (Join-Path $outputRoot "${floor}_2D.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor furnished export failed" }
    & ffmpeg -y -v error -i $outline -vf 'scale=720:-1' -c:v libwebp -lossless 1 -compression_level 6 (Join-Path $outputRoot "${floor}_Thumbnail.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor thumbnail export failed" }
    Write-Output "Prepared Floor $floor viewer images and thumbnail"
}
