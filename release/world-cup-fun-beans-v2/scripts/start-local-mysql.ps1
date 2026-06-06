$mysqlBin = "C:\Program Files\MySQL\MySQL Server 8.4\bin"
$dataDir = "$env:USERPROFILE\worldcup-mysql-data"
$port = 3306

if (!(Test-Path "$mysqlBin\mysqld.exe")) {
  Write-Error "MySQL Server 8.4 was not found at $mysqlBin"
  exit 1
}

$existing = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($existing) {
  Write-Host "MySQL is already listening on 127.0.0.1:$port. Using the existing MySQL service."
  exit 0
}

if (!(Test-Path $dataDir)) {
  New-Item -ItemType Directory -Force -Path $dataDir | Out-Null
  & "$mysqlBin\mysqld.exe" --initialize-insecure --basedir="C:\Program Files\MySQL\MySQL Server 8.4" --datadir="$dataDir" --log-error="$dataDir\init.err"
}

& "$mysqlBin\mysqld.exe" `
  --basedir="C:\Program Files\MySQL\MySQL Server 8.4" `
  --datadir="$dataDir" `
  --port=$port `
  --bind-address=127.0.0.1 `
  --log-error="$dataDir\mysqld.err" `
  --pid-file="$dataDir\mysqld.pid" `
  --console
