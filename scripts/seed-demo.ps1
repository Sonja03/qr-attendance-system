$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$backendContainer = docker compose ps -q backend
if (-not $backendContainer) {
    throw "Backend servis nije pokrenut. Prvo pokreni: .\scripts\start-dev.ps1 -Build"
}

docker compose exec -T backend python -m app.scripts.seed_demo
if ($LASTEXITCODE -ne 0) {
    throw "Seed demo podataka nije uspio."
}
