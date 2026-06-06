$mysql = "C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe"
$tempSql = "$env:USERPROFILE\worldcup-database.sql"

if (!(Test-Path $mysql)) {
  Write-Error "mysql.exe was not found."
  exit 1
}

Copy-Item -LiteralPath "database.sql" -Destination $tempSql -Force
& $mysql --host=127.0.0.1 --port=3306 --user=root --default-character-set=utf8mb4 -e "source C:/Users/23777/worldcup-database.sql"
& $mysql --host=127.0.0.1 --port=3306 --user=root --default-character-set=utf8mb4 -e "USE worldcup_funbeans; SELECT COUNT(*) AS matches FROM matches;"
