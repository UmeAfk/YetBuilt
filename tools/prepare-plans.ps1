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
    19 = @('19 TH NORTH - 2.png', '19 TH NORTH - 2_2D.png')
    21 = @('21 NORTH - 2.png', '21 NORTH - 2_2D.png')
    22 = @('22 NORTH - 2.png', '22NORTH - 2_2D.png')
    23 = @('23 TH NORTH - 2.png', '23 NORTH - 2_2D.png')
}

New-Item -ItemType Directory -Path $outputRoot -Force | Out-Null
foreach ($floor in $Floors) {
    if (-not $sourcePlans.ContainsKey($floor)) { throw "No supplied source pair for Floor $floor" }
    $stem = 'floor-{0:D2}' -f $floor
    $outline = Join-Path $planRoot $sourcePlans[$floor][0]
    $furnished = Join-Path $planRoot $sourcePlans[$floor][1]
    & ffmpeg -y -v error -i $outline -c:v libwebp -lossless 1 -compression_level 6 (Join-Path $outputRoot "$stem-outline.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor outline export failed" }
    & ffmpeg -y -v error -i $furnished -c:v libwebp -quality 94 -compression_level 6 -preset picture (Join-Path $outputRoot "$stem-furnished.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor furnished export failed" }
    & ffmpeg -y -v error -i $outline -vf 'scale=720:-1' -c:v libwebp -lossless 1 -compression_level 6 (Join-Path $outputRoot "$stem-thumb.webp")
    if ($LASTEXITCODE -ne 0) { throw "Floor $floor thumbnail export failed" }
    Write-Output "Prepared Floor $floor viewer images and thumbnail"
}
