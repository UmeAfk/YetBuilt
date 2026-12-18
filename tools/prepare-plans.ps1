param([Parameter(Mandatory)][int[]]$Floors)

$ErrorActionPreference = 'Stop'
$planRoot = Join-Path $PSScriptRoot '../assets/plans'
$outputRoot = Join-Path $planRoot 'optimized'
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
    $outline = Join-Path $planRoot "${floor}_Floorplan.png"
    $furnished = Join-Path $planRoot "${floor}_2D.png"
    foreach ($index in 0, 1) {
        $canonical = @($outline, $furnished)[$index]
        $legacy = Join-Path $planRoot $sourcePlans[$floor][$index]
        if (-not (Test-Path -LiteralPath $canonical)) {
            if (-not (Test-Path -LiteralPath $legacy)) { throw "Missing source image: $canonical" }
            Rename-Item -LiteralPath $legacy -NewName ([IO.Path]::GetFileName($canonical))
        }
    }
    & ffmpeg -y -v error -i $outline -c:v libwebp -lossless 1 -compression_level 6 (Join-Path $outputRoot "${floor}_Floorplan.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor outline export failed" }
    & ffmpeg -y -v error -i $furnished -c:v libwebp -quality 94 -compression_level 6 -preset picture (Join-Path $outputRoot "${floor}_2D.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor furnished export failed" }
    & ffmpeg -y -v error -i $outline -vf 'scale=720:-1' -c:v libwebp -lossless 1 -compression_level 6 (Join-Path $outputRoot "${floor}_Thumbnail.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor thumbnail export failed" }
    $legacyStem = 'floor-{0:D2}' -f $floor
    foreach ($suffix in 'outline', 'furnished', 'thumb') {
        $legacyOutput = Join-Path $outputRoot "$legacyStem-$suffix.webp"
        if (Test-Path -LiteralPath $legacyOutput) { Remove-Item -LiteralPath $legacyOutput }
    }
    Write-Output "Prepared Floor $floor viewer images and thumbnail"
}
