param(
    [string]$HostIp
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

function Get-EnvValue([string]$Name, [string]$DefaultValue) {
    if (Test-Path ".env") {
        $line = Get-Content ".env" | Where-Object { $_ -match "^$Name=" } | Select-Object -First 1
        if ($line) {
            return ($line -replace "^$Name=", "").Trim()
        }
    }
    return $DefaultValue
}

if (-not $HostIp) {
    $HostIp = Get-EnvValue "HOST_IP" "localhost"
}

$realm = Get-EnvValue "KEYCLOAK_REALM" "attendance"
$clientId = Get-EnvValue "KEYCLOAK_CLIENT_ID" "attendance-frontend"
$adminUser = Get-EnvValue "KEYCLOAK_ADMIN" "admin"
$adminPassword = Get-EnvValue "KEYCLOAK_ADMIN_PASSWORD" "admin"
$service = $env:KEYCLOAK_SERVICE
if (-not $service) {
    $service = "keycloak"
}
$containerId = (docker compose ps -q $service).Trim()
if (-not $containerId) {
    throw "Keycloak servis '$service' nije pokrenut."
}

$kcadm = "/opt/keycloak/bin/kcadm.sh"

function Get-FirstTrimmedLine($Value) {
    $line = $Value | Select-Object -First 1
    if ($null -eq $line) {
        return ""
    }
    return "$line".Trim()
}

function Invoke-KcAdm {
    $output = docker compose exec -T $service $kcadm @args
    if ($LASTEXITCODE -ne 0) {
        throw "kcadm komanda nije uspjela: $($args -join ' ')"
    }
    return $output
}

function Test-KcAdm {
    try {
        $oldErrorActionPreference = $ErrorActionPreference
        $ErrorActionPreference = "Continue"
        docker compose exec -T $service $kcadm @args *> $null
        return $LASTEXITCODE -eq 0
    } catch {
        return $false
    } finally {
        $ErrorActionPreference = $oldErrorActionPreference
    }
}

function Copy-KeycloakJson([string]$ContainerPath, [hashtable]$Payload) {
    $tempFile = New-TemporaryFile
    try {
        $json = $Payload | ConvertTo-Json -Depth 10
        [System.IO.File]::WriteAllText($tempFile.FullName, $json, [System.Text.UTF8Encoding]::new($false))
        docker cp $tempFile.FullName "${containerId}:$ContainerPath"
        if ($LASTEXITCODE -ne 0) {
            throw "Neuspjelo kopiranje JSON konfiguracije u Keycloak kontejner."
        }
    } finally {
        Remove-Item -LiteralPath $tempFile.FullName -Force -ErrorAction SilentlyContinue
    }
}

$deadline = (Get-Date).AddSeconds(90)
do {
    try {
        Invoke-KcAdm config credentials --server "http://localhost:8080" --realm master --user $adminUser --password $adminPassword | Out-Null
        break
    } catch {
        if ((Get-Date) -gt $deadline) {
            throw "Keycloak nije spreman za admin CLI nakon cekanja."
        }
        Start-Sleep -Seconds 3
    }
} while ($true)

if (-not (Test-KcAdm get "realms/$realm")) {
    Invoke-KcAdm create realms -s "realm=$realm" -s "enabled=true" | Out-Null
    Write-Host "Keycloak realm '$realm' kreiran."
}

$redirectUris = "[`"http://localhost:5173/*`",`"https://localhost/*`",`"https://localhost:5173/*`",`"https://$HostIp/*`",`"https://$HostIp`:5173/*`"]"
$webOrigins = "[`"*`"]"

$clientUuid = Get-FirstTrimmedLine (Invoke-KcAdm get clients -r $realm -q "clientId=$clientId" --fields id --format csv --noquotes)
if (-not $clientUuid) {
    Copy-KeycloakJson "/tmp/attendance-client.json" @{
        clientId = $clientId
        name = $clientId
        enabled = $true
        protocol = "openid-connect"
        publicClient = $true
        standardFlowEnabled = $true
        directAccessGrantsEnabled = $true
        redirectUris = @(
            "http://localhost:5173/*",
            "https://localhost/*",
            "https://localhost:5173/*",
            "https://$HostIp/*",
            "https://$HostIp`:5173/*"
        )
        webOrigins = @("*")
    }
    Invoke-KcAdm create clients -r $realm -f "/tmp/attendance-client.json" | Out-Null
    $clientUuid = Get-FirstTrimmedLine (Invoke-KcAdm get clients -r $realm -q "clientId=$clientId" --fields id --format csv --noquotes)
    Write-Host "Keycloak klijent '$clientId' kreiran."
}

Copy-KeycloakJson "/tmp/attendance-client-update.json" @{
    redirectUris = @(
        "http://localhost:5173/*",
        "https://localhost/*",
        "https://localhost:5173/*",
        "https://$HostIp/*",
        "https://$HostIp`:5173/*"
    )
    webOrigins = @("*")
}
Invoke-KcAdm update "clients/$clientUuid" -r $realm -f "/tmp/attendance-client-update.json" | Out-Null

foreach ($role in @("employee", "student", "teacher", "assistant", "demonstrator")) {
    if (-not (Test-KcAdm get "roles/$role" -r $realm)) {
        Invoke-KcAdm create roles -r $realm -s "name=$role" | Out-Null
    }
}

function Ensure-KeycloakUser(
    [string]$Username,
    [string]$Email,
    [string]$FirstName,
    [string]$LastName,
    [string]$Role,
    [string]$Password = "password"
) {
    $userId = Get-FirstTrimmedLine (Invoke-KcAdm get users -r $realm -q "username=$Username" --fields id --format csv --noquotes)
    if (-not $userId) {
        Invoke-KcAdm create users -r $realm `
            -s "username=$Username" `
            -s "email=$Email" `
            -s "firstName=$FirstName" `
            -s "lastName=$LastName" `
            -s "enabled=true" `
            -s "emailVerified=true" | Out-Null
        $userId = Get-FirstTrimmedLine (Invoke-KcAdm get users -r $realm -q "username=$Username" --fields id --format csv --noquotes)
        Write-Host "Keycloak korisnik '$Username' kreiran."
    }

    Invoke-KcAdm set-password -r $realm --userid $userId --new-password $Password | Out-Null
    Invoke-KcAdm add-roles -r $realm --uusername $Username --rolename $Role | Out-Null
}

Ensure-KeycloakUser -Username "profesor@example.edu" -Email "profesor@example.edu" -FirstName "Demo" -LastName "Profesor" -Role "employee"
Ensure-KeycloakUser -Username "student@example.edu" -Email "student@example.edu" -FirstName "Demo" -LastName "Student" -Role "student"
Ensure-KeycloakUser -Username "nevena.jovanovic@student.example.edu" -Email "nevena.jovanovic@student.example.edu" -FirstName "Nevena" -LastName "Jovanovic" -Role "student" -Password "student"
Ensure-KeycloakUser -Username "jelica.vucic@student.example.edu" -Email "jelica.vucic@student.example.edu" -FirstName "Jelica" -LastName "Vucic" -Role "student" -Password "student"
Ensure-KeycloakUser -Username "sonja.galic@student.example.edu" -Email "sonja.galic@student.example.edu" -FirstName "Sonja" -LastName "Galic" -Role "student" -Password "student"
Ensure-KeycloakUser -Username "nikolina.gataric@student.example.edu" -Email "nikolina.gataric@student.example.edu" -FirstName "Nikolina" -LastName "Gataric" -Role "student" -Password "student"
Ensure-KeycloakUser -Username "mihajlo.jojic@student.example.edu" -Email "mihajlo.jojic@student.example.edu" -FirstName "Mihajlo" -LastName "Jojic" -Role "student" -Password "student"

Write-Host "Keycloak klijent '$clientId' azuriran za HOST_IP=$HostIp"
