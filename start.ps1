# One-command start for Windows (PowerShell):  .\start.ps1
# Creates .env with strong random secrets on first run, then builds and starts everything with Docker.
# Use -NoStart to only create .env.
param([switch]$NoStart)

$ErrorActionPreference = 'Stop'
Set-Location -Path $PSScriptRoot

function New-RandomString([int]$Length) {
    $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.ToCharArray()
    $bytes = New-Object 'System.Byte[]' $Length
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

if (-not (Test-Path '.env')) {
    Write-Host 'Creating .env with fresh random secrets...'
    $ownerPassword = New-RandomString 16
    $content = Get-Content '.env.example' | ForEach-Object {
        $_ -replace '^DB_PASSWORD=.*', "DB_PASSWORD=$(New-RandomString 24)" `
           -replace '^DB_ROOT_PASSWORD=.*', "DB_ROOT_PASSWORD=$(New-RandomString 24)" `
           -replace '^JWT_KEY=.*', "JWT_KEY=$(New-RandomString 64)" `
           -replace '^OWNER_PASSWORD=.*', "OWNER_PASSWORD=$ownerPassword"
    }
    Set-Content -Path '.env' -Value $content -Encoding utf8
    $ownerEmail = ((Get-Content '.env' | Where-Object { $_ -like 'OWNER_EMAIL=*' }) -split '=', 2)[1]
    Write-Host ''
    Write-Host "  Admin e-mail   : $ownerEmail"
    Write-Host "  Admin password : $ownerPassword"
    Write-Host '  (also saved in .env - change it after the first login)'
    Write-Host ''
}

if ($NoStart) { exit 0 }

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error 'Docker is not installed. Get it from https://docs.docker.com/get-docker/ and run this script again.'
    exit 1
}

docker compose up -d --build

$port = ((Get-Content '.env' | Where-Object { $_ -like 'WEB_PORT=*' }) -split '=', 2)[1]
if (-not $port) { $port = '8080' }
Write-Host ''
Write-Host "CLARITY HR is starting at http://localhost:$port"
Write-Host 'Stop it with: docker compose down      (add -v to also delete the database)'
