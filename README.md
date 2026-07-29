# 2026 世界杯快乐豆竞猜

这是一个不接入任何第三方服务的竞猜站点：

- 前端：原生 HTML/CSS/JavaScript，打包后输出 `dist`
- 后端：Spring Boot，自定义 `/api` 接口
- 数据库：MySQL
- 登录：用户名 + 密码注册登录，已取消微信验证登录
- 部署：Nginx 托管前端静态文件，并把 `/api/` 反向代理到 Spring Boot

## 数据库

先在 MySQL 执行根目录的 `database.sql`：

```bash
mysql -u root -p < database.sql
```

## 后端

进入后端目录：

```bash
cd backend
mvn clean package
```

启动：

```bash
java -jar target/funbeans-1.0.0.jar
```

生产环境建议设置：

```bash
export MYSQL_URL='jdbc:mysql://127.0.0.1:3306/worldcup_funbeans?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai'
export MYSQL_USERNAME='root'
export MYSQL_PASSWORD='你的数据库密码'
export APP_ADMIN_PASSWORD='你的后台管理密码'
export SERVER_PORT=8086
export APP_CORS_ALLOWED_ORIGINS='http://localhost:8085,http://127.0.0.1:8085'
java -jar target/funbeans-1.0.0.jar
```

## 前端

生成静态文件：

```bash
npm run build
```

产物在 `dist/`，把整个目录上传到服务器，例如：

```text
/var/www/worldcup-funbeans/dist
```

## 本地调试

当前项目已提供本地脚本：

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-local-mysql.ps1
powershell -ExecutionPolicy Bypass -File scripts/init-local-db.ps1
powershell -ExecutionPolicy Bypass -File scripts/start-backend.ps1
powershell -ExecutionPolicy Bypass -File scripts/start-dev-proxy.ps1
```

然后访问：

```text
http://127.0.0.1:8085/
```

## Nginx

参考 `deploy/nginx.conf.example`。核心规则是：

- `/` 访问前端 `dist`
- `/api/` 反向代理到 Spring Boot：`http://127.0.0.1:8086/api/`

修改配置后重载：

```bash
nginx -t
systemctl reload nginx
```

## 接口摘要

- `GET /api/state`：获取公共数据
- `POST /api/auth/register`：用户注册
- `POST /api/auth/login`：用户登录
- `POST /api/guesses`：提交用户竞猜，需要用户 token
- `POST /api/admin/login`：后台登录
- `POST /api/admin/matches`：新增比赛，需要后台 token
- `POST /api/admin/matches/{id}/settle`：结算比赛，需要后台 token
- `POST /api/admin/reset`：恢复样例数据，需要后台 token
