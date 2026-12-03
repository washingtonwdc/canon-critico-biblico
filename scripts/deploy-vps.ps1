param(
    [string]$VpsHost = "vps-lie-detector-auto",
    [string]$RemoteDir = "/var/www/contradicoes-biblicas",
    [string]$PublicUrl = "https://canon-critico.163.176.29.236.sslip.io",
    [switch]$SkipBuild
)

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$DistDir = Join-Path $ProjectRoot "dist"
$TempArchive = Join-Path $env:TEMP "canon-critico-dist.tar.gz"

Push-Location $ProjectRoot
try {
    if (-not $SkipBuild) {
        Write-Host "[1/4] Executando build de producao (npm run build)..." -ForegroundColor Cyan
        npm run build
        if ($LASTEXITCODE -ne 0) { throw "Falha no npm run build." }
    } else {
        Write-Host "[1/4] Pulando build (-SkipBuild)." -ForegroundColor Yellow
    }

    if (-not (Test-Path $DistDir)) {
        throw "Pasta dist/ nao encontrada em $DistDir"
    }

    Write-Host "[2/4] Compactando dist/..." -ForegroundColor Cyan
    if (Test-Path $TempArchive) { Remove-Item $TempArchive -Force }
    tar -czf $TempArchive -C $DistDir .
    if ($LASTEXITCODE -ne 0) { throw "Falha ao compactar dist/." }
    $sizeMB = [Math]::Round((Get-Item $TempArchive).Length / 1MB, 2)
    Write-Host "      Pacote pronto: $sizeMB MB" -ForegroundColor Gray

    Write-Host "[3/4] Enviando e publicando na VPS ($VpsHost)..." -ForegroundColor Cyan
    scp -o BatchMode=yes -o ConnectTimeout=10 $TempArchive "${VpsHost}:/tmp/canon-critico-dist.tar.gz"
    if ($LASTEXITCODE -ne 0) { throw "Falha no upload SCP." }

    $remoteCmd = "rm -rf ${RemoteDir}/* && tar -xzf /tmp/canon-critico-dist.tar.gz -C ${RemoteDir} && rm -f /tmp/canon-critico-dist.tar.gz"
    ssh -n -o BatchMode=yes -o ConnectTimeout=10 $VpsHost $remoteCmd
    if ($LASTEXITCODE -ne 0) { throw "Falha ao extrair arquivos na VPS." }

    Write-Host "[4/4] Validando acesso publico em $PublicUrl..." -ForegroundColor Cyan
    $resp = Invoke-WebRequest -Uri $PublicUrl -Method Head -UseBasicParsing -TimeoutSec 15
    Write-Host "      Deploy concluido! HTTP $($resp.StatusCode) em $PublicUrl" -ForegroundColor Green
}
finally {
    if (Test-Path $TempArchive) { Remove-Item $TempArchive -Force -ErrorAction SilentlyContinue }
    Pop-Location
}
