$env:MYSQL_URL = "jdbc:mysql://127.0.0.1:3306/worldcup_funbeans?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai"
$env:MYSQL_USERNAME = "root"
$env:MYSQL_PASSWORD = ""
$env:APP_ADMIN_PASSWORD = "admin2026"
$env:SERVER_PORT = "8086"

& ".tools\jdk-17\bin\java.exe" -jar "backend\target\funbeans-1.0.0.jar"
