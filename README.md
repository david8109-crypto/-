<div align="center">

# 2026 世界杯快乐豆竞猜

一套面向朋友小圈子的世界杯虚拟积分竞猜系统，覆盖用户参与、赛事管理、竞猜结算和排行榜展示。

[![CI](https://github.com/david8109-crypto/world-cup-fun-beans/actions/workflows/ci.yml/badge.svg)](https://github.com/david8109-crypto/world-cup-fun-beans/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Java](https://img.shields.io/badge/Java-17-orange.svg)](https://www.oracle.com/java/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)

![2026 世界杯快乐豆竞猜封面](assets/worldcup-hero-cover.png)

</div>

> [!NOTE]
> **项目状态：已完成。** 该项目随 2026 世界杯结束停止功能开发，现作为全栈作品集保留。实现过程、技术取舍和改进方向见[项目复盘](PROJECT_RETROSPECTIVE.md)。

## 产品闭环

```text
注册或登录 → 加入朋友小圈子 → 浏览比赛 → 投入快乐豆竞猜
            → 管理员录入赛果 → 自动结算 → 查看记录与排行榜
```

快乐豆仅为站内虚拟积分，不代表现金或任何外部金融价值。

## 主要功能

- 用户名与密码注册、登录
- 浏览比赛，按胜平负、比分或进球数提交竞猜
- 创建、搜索和加入带口令的朋友小圈子
- 查看竞猜记录、小圈子榜单和多维排行榜
- 管理员新增、编辑和结算比赛
- 管理员调整用户快乐豆、维护小圈子和重置样例数据
- 前后端分离部署，通过 Nginx 统一代理 `/api/`

## 技术栈

| 模块 | 技术 |
| --- | --- |
| 前端 | 原生 HTML、CSS、JavaScript |
| 后端 | Java 17、Spring Boot 3 |
| 数据库 | MySQL |
| 构建与部署 | Node.js、Maven、Nginx |

## 环境要求

- Node.js 18+
- Java 17
- Maven 3.9+
- MySQL 8+
- Nginx（仅生产部署需要）

## 快速开始

### 1. 初始化数据库

```bash
mysql -u root -p < database.sql
```

### 2. 配置并启动后端

以 `.env.example` 为参考，通过环境变量设置数据库和管理员密码：

```bash
export MYSQL_URL='jdbc:mysql://127.0.0.1:3306/worldcup_funbeans?useUnicode=true&characterEncoding=utf8&serverTimezone=Asia/Shanghai'
export MYSQL_USERNAME='root'
export MYSQL_PASSWORD='你的数据库密码'
export APP_ADMIN_PASSWORD='你的后台管理密码'
export SERVER_PORT=8086
export APP_CORS_ALLOWED_ORIGINS='http://localhost:8085,http://127.0.0.1:8085'
```

```bash
cd backend
mvn clean package
java -jar target/funbeans-1.0.0.jar
```

### 3. 检查并构建前端

```bash
npm run check
npm run build
```

构建产物生成到 `dist/`，该目录不纳入版本控制。

## Windows 本地调试

项目提供了本地辅助脚本：

```powershell
powershell -ExecutionPolicy Bypass -File scripts/start-local-mysql.ps1
powershell -ExecutionPolicy Bypass -File scripts/init-local-db.ps1
powershell -ExecutionPolicy Bypass -File scripts/start-backend.ps1
powershell -ExecutionPolicy Bypass -File scripts/start-dev-proxy.ps1
```

启动后访问：

```text
http://127.0.0.1:8085/
```

## 项目结构

```text
.
├── assets/       # 前端图片资源
├── backend/      # Spring Boot 后端
├── deploy/       # Nginx 配置示例
├── scripts/      # 构建与本地开发脚本
├── app.js        # 前端交互逻辑
├── database.sql  # 数据库初始化脚本
├── index.html    # 前端页面
└── styles.css    # 前端样式
```

## 生产部署

参考 `deploy/nginx.conf.example`：

- `/` 提供前端静态文件
- `/api/` 反向代理到 `http://127.0.0.1:8086/api/`

修改配置后执行：

```bash
nginx -t
systemctl reload nginx
```

## 接口摘要

- `GET /api/state`：获取公共数据
- `POST /api/auth/register`：用户注册
- `POST /api/auth/login`：用户登录
- `POST /api/guesses`：提交竞猜，需要用户 token
- `POST /api/circles`：创建小圈子
- `GET /api/circles/search`：搜索小圈子
- `POST /api/circles/{id}/join`：加入小圈子
- `/api/admin/*`：比赛、用户、小圈子和样例数据管理，需要管理员 token

## 安全说明

- 不要提交真实密码或 `.env` 文件。
- 生产环境必须替换示例数据库密码和管理员密码。
- 仅通过 HTTPS 对外提供服务，并限制后端允许的跨域来源。
- 当前认证设计适合小范围演示，不应直接用于涉及真实资金或高安全要求的系统。

## 许可证

本项目采用 [MIT License](LICENSE)。
