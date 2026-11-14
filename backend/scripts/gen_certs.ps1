# Run from backend/ :   powershell -ExecutionPolicy Bypass -File .\scripts\gen_certs.ps1
# Requires OpenSSL on PATH (e.g. from Git for Windows: C:\Program Files\Git\usr\bin\openssl.exe)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path .\certs | Out-Null
$hostname = $env:COMPUTERNAME

# All private/LAN IPv4 addresses on this machine go into the certificate
$ips = Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike "169.254.*" -and $_.IPAddress -ne "127.0.0.1" } |
  Select-Object -ExpandProperty IPAddress
$san = "DNS:$hostname,DNS:localhost,IP:127.0.0.1"
foreach ($ip in $ips) { $san += ",IP:$ip" }

# 1) Private CA
openssl genrsa -out certs/ca.key 4096
openssl req -x509 -new -nodes -key certs/ca.key -sha256 -days 3650 -subj "/CN=SecureShare Local CA" -out certs/ca.crt

# 2) Server key + CSR
openssl genrsa -out certs/server.key 2048
openssl req -new -key certs/server.key -subj "/CN=$hostname" -out certs/server.csr

# 3) Sign with SAN so browsers accept the LAN IP
@"
subjectAltName=$san
extendedKeyUsage=serverAuth
basicConstraints=CA:FALSE
"@ | Out-File -Encoding ASCII certs\san.cnf

openssl x509 -req -in certs/server.csr -CA certs/ca.crt -CAkey certs/ca.key -CAcreateserial `
  -out certs/server.crt -days 825 -sha256 -extfile certs/san.cnf

Write-Host "Done. Files in backend/certs/ (never commit ca.key or server.key)."
Write-Host "SAN: $san"
Write-Host "Import certs/ca.crt into 'Trusted Root Certification Authorities' on each client machine."
