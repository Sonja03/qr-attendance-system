param(
    [switch]$Build,
    [string]$HostIp
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

function Test-PrivateIpv4([string]$IpAddress) {
    return $IpAddress -match '^(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)' -and
        $IpAddress -notmatch '^169\.254\.'
}

function Get-PreferredHostIp {
    $virtualAdapterPattern = 'VMware|VirtualBox|Hyper-V|vEthernet|Docker|WSL|Loopback|TAP|TUN|Npcap|Bluetooth|Pseudo'
    $preferredAdapterPattern = 'Wi-?Fi|Wireless|WLAN|Ethernet|Local Area Connection'

    $candidates = Get-NetIPAddress -AddressFamily IPv4 |
        Where-Object {
            Test-PrivateIpv4 $_.IPAddress -and
            $_.PrefixOrigin -ne 'WellKnown'
        } |
        ForEach-Object {
            $ip = $_
            $adapter = Get-NetAdapter -InterfaceIndex $ip.InterfaceIndex -ErrorAction SilentlyContinue
            if (-not $adapter -or $adapter.Status -ne 'Up') {
                return
            }

            $adapterText = "$($adapter.Name) $($adapter.InterfaceDescription) $($ip.InterfaceAlias)"
            if ($adapterText -match $virtualAdapterPattern) {
                return
            }

            $score = 0
            if ($adapterText -match $preferredAdapterPattern) {
                $score += 100
            }
            if ($adapter.HardwareInterface) {
                $score += 50
            }
            if ($ip.PrefixOrigin -eq 'Dhcp') {
                $score += 10
            }

            [pscustomobject]@{
                IPAddress = $ip.IPAddress
                InterfaceAlias = $ip.InterfaceAlias
                InterfaceMetric = $ip.InterfaceMetric
                Score = $score
            }
        }

    $selected = $candidates |
        Sort-Object @{ Expression = 'Score'; Descending = $true }, @{ Expression = 'InterfaceMetric'; Descending = $false } |
        Select-Object -First 1

    return $selected
}

if ($HostIp) {
    if (-not (Test-PrivateIpv4 $HostIp)) {
        throw "Vrijednost -HostIp '$HostIp' ne izgleda kao lokalna privatna IPv4 adresa."
    }
    $selectedHost = [pscustomobject]@{
        IPAddress = $HostIp
        InterfaceAlias = "rucno zadano"
    }
} else {
    $selectedHost = Get-PreferredHostIp
}

$hostIp = $selectedHost.IPAddress

if (-not $hostIp) {
    throw "Ne mogu automatski pronaci lokalnu Wi-Fi/LAN IPv4 adresu."
}

$envContent = @"
POSTGRES_DB=attendance
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
DATABASE_URL=postgresql+asyncpg://postgres:postgres@postgres:5432/attendance

INSTITUTION_DOMAIN=example.edu
STUDENT_EMAIL_DOMAIN=student.example.edu
QR_TOKEN_TTL_SECONDS=120
QR_REFRESH_INTERVAL_SECONDS=120
ATTENDANCE_THRESHOLD=0.8
JWT_SECRET=change-me

KEYCLOAK_URL=http://keycloak:8080
KEYCLOAK_REALM=attendance
KEYCLOAK_CLIENT_ID=attendance-frontend
KEYCLOAK_ISSUER=https://$hostIp`:8443/realms/attendance
KEYCLOAK_JWKS_URL=http://keycloak:8080/realms/attendance/protocol/openid-connect/certs
AUTH_ENABLED=true

KEYCLOAK_ADMIN=admin
KEYCLOAK_ADMIN_PASSWORD=admin

HOST_IP=$hostIp
FRONTEND_URL=https://$hostIp
VITE_API_URL=
VITE_KEYCLOAK_URL=
VITE_KEYCLOAK_REALM=attendance
VITE_KEYCLOAK_CLIENT_ID=attendance-frontend
"@

Set-Content -LiteralPath ".env" -Value $envContent -Encoding UTF8

Write-Host "Detektovana lokalna adresa: $hostIp ($($selectedHost.InterfaceAlias))"
Write-Host "Frontend: https://$hostIp"
Write-Host "Keycloak: https://$hostIp`:8443"

$composeArgs = @("compose", "up", "-d")
if ($Build) {
    $composeArgs += "--build"
}

docker @composeArgs

try {
    & "$PSScriptRoot\configure-keycloak.ps1" -HostIp $hostIp
} catch {
    Write-Warning "Docker je pokrenut, ali Keycloak redirect URI nije automatski azuriran: $($_.Exception.Message)"
    Write-Warning "Pokreni rucno: .\scripts\configure-keycloak.ps1"
}
