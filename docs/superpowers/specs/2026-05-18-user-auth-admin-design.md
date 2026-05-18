# 用户认证与管理员后台 — 设计文档

**日期**: 2026-05-18  
**状态**: 已确认  
**分支**: master

---

## 概述

去掉现有的静态令牌认证，替换为手机号+短信验证码注册/登录体系。新增用户角色（教师/管理员）、JWT 认证、数据隔离，以及管理员后台。

## 技术选型

- **JWT**: `python-jose` + `passlib`，access token 30分钟，refresh token 7天
- **短信**: 抽象接口 `SmsProvider`，开发模式控制台打印验证码，后续接入阿里云/腾讯云
- **密码哈希**: 无（仅短信验证码登录，不设密码）
- **前端**: 现有 React 19 + React Router 7 + TailwindCSS 4

---

## 一、数据模型

### 新增表

#### `users`
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | UUID | PK, default=uuid4 | 用户 ID |
| phone | String(11) | UNIQUE, NOT NULL, INDEX | 手机号 |
| role | String(16) | NOT NULL, default='teacher' | teacher / admin |
| is_active | Boolean | NOT NULL, default=true | 启用状态 |
| last_login_at | DateTime | nullable | 最后登录 |
| created_at | DateTime | NOT NULL, default=now | 注册时间 |

#### `sms_codes`
| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | Integer | PK, autoincrement | 自增主键 |
| phone | String(11) | NOT NULL, INDEX | 手机号 |
| code | String(6) | NOT NULL | 6位验证码 |
| expires_at | DateTime | NOT NULL | 过期时间（5分钟） |
| used | Boolean | NOT NULL, default=false | 已使用标记 |
| created_at | DateTime | NOT NULL | 发送时间 |

### 现有表改动

所有业务表新增 `user_id` 列，建立外键到 `users.id`：

`students`, `parents`, `class_info`, `events`, `comments_history`, `communication_log`, `activity_plans`, `knowledge_entries`, `semesters`

迁移时，第一个注册用户自动成为所有已有数据的所有者。

---

## 二、认证流程

### 发送验证码
```
POST /api/auth/send-code
Body: { phone }
→ 检查频率限制（60s 内禁止重发，每天上限 10 条）
→ 生成随机 6 位码，过期时间 = now + 5min
→ 写入 sms_codes 表
→ 调用 SmsProvider.send(phone, code)
→ 返回 { ok: true }
```

### 注册
```
POST /api/auth/register
Body: { phone, code }
→ 查询该手机号未使用且未过期的最新验证码
→ 比对验证码
→ 标记验证码已使用
→ 若用户已存在返回 400
→ 创建 user，签发 JWT（access + refresh）
→ 返回 { access_token, refresh_token, user }
```

### 登录
```
POST /api/auth/login
Body: { phone, code }
→ 校验验证码（同上）
→ 查询用户，不存在返回 400 "请先注册"
→ 更新 last_login_at
→ 签发 JWT
→ 返回 { access_token, refresh_token, user }
```

### 刷新 Token
```
POST /api/auth/refresh
Body: { refresh_token }
→ 解码 refresh_token
→ 校验类型和有效期
→ 签发新 access_token
→ 返回 { access_token }
```

### JWT Payload
```json
{
  "sub": "<user_id>",
  "role": "teacher|admin",
  "exp": 1234567890,
  "type": "access|refresh"
}
```

密钥从 `JWT_SECRET` 环境变量读取，默认值 `class-ai-jwt-secret-dev`。

---

## 三、API 设计

### 新增路由

**认证路由** `routers/auth.py`（前缀 `/api/auth`，无需登录）：

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/auth/send-code` | 发送短信验证码 |
| POST | `/api/auth/register` | 手机号注册 |
| POST | `/api/auth/login` | 验证码登录 |
| POST | `/api/auth/refresh` | 刷新 access_token |

**管理路由** `routers/admin.py`（前缀 `/api/admin`，需 admin 角色）：

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/admin/users` | 用户列表（分页 + 搜索） |
| GET | `/api/admin/users/{id}` | 用户详情 |
| PATCH | `/api/admin/users/{id}` | 更新角色/启用状态 |
| DELETE | `/api/admin/users/{id}` | 删除用户（级联删除数据） |
| GET | `/api/admin/stats` | 统计概览 |

### 现有路由改动

- 删除 `main.py` 中的 `auth_middleware`
- 新增 `dependencies.get_current_user()` → 从 Authorization header 解析 JWT，查询用户，注入 `current_user`
- 新增 `dependencies.require_admin()` → 基于 `get_current_user`，检查 role == admin
- 所有业务路由增加 `current_user: User = Depends(get_current_user)`
- 查询时通过 `WHERE user_id = current_user.id` 过滤数据
- 写入时自动设置 `user_id = current_user.id`

### 健康检查

`GET /` 保持公开，不要求认证。

---

## 四、前端设计

### 路由结构

```
/login          → LoginPage（独立，无 Layout 包裹）
/register       → RegisterPage（独立，无 Layout 包裹）
/               → Dashboard（Layout 包裹，需登录）
/admin/users    → UserManagement（AdminLayout 包裹，需 admin）
/admin/stats    → AdminStats（AdminLayout 包裹，需 admin）
```

### 登录页 `/login`

- 居中卡片，品牌标题"瀛怀朝夕" + 副标题
- 手机号输入框（校验 11 位数字）
- 验证码输入框 + "获取验证码"按钮（60 秒倒计时，禁用状态）
- "登录"按钮（手机号 11 位 + 验证码 6 位才可点击）
- 底部："还没有账号？立即注册" → `/register`
- 登录成功 → 存储 token，跳转 `/`

### 注册页 `/register`

- 与登录页一致的视觉风格
- 手机号 + 验证码（同登录）
- "注册"按钮
- 底部："已有账号？去登录" → `/login`
- 注册成功 → 自动登录，跳转 `/`

### AuthGate 改造

- 去掉旧的 token 密码输入框
- 检查 `localStorage` 的 `access_token`
- 无 token → `<Navigate to="/login" />`
- API 返回 401 → 尝试 `refresh_token` 刷新 → 失败则清除并跳转 `/login`
- 新增 `logout()` → 清除 localStorage，跳转 `/login`

### Layout 侧边栏新增

```
底部区域：
├── 用户手机号（脱敏显示，如 138****1234）
├── [管理员入口] — 仅 admin 角色显示，链接到 /admin/users
└── [退出登录] — 调用 logout()
```

### 管理后台 `/admin/users`

- 表格列：手机号、角色（Badge 下拉切换）、状态（Switch 切换）、注册时间、最后登录
- 搜索框：按手机号搜索
- 删除按钮：带 Confirm 弹窗
- 分页控件
- 仅 admin 可访问，非 admin 跳转 `/`

### 管理后台 `/admin/stats`

- 卡片：总用户数、今日活跃、本月新增
- 简洁数值展示

---

## 五、实现顺序

1. **依赖安装** — `python-jose[cryptography]`
2. **后端 User 模型** — `models.py` 新增 User, SmsCode
3. **数据库迁移** — Alembic 自动生成迁移（新增 users/sms_codes 表，现有表加 user_id）
4. **短信抽象层** — `services/sms_service.py`，控制台打印实现
5. **JWT 工具** — `utils/auth.py`，create_token / decode_token
6. **认证 API** — `routers/auth.py`，send-code / register / login / refresh
7. **权限依赖** — `dependencies.py`，get_current_user / require_admin
8. **现有路由改造** — 加 user_id 过滤
9. **管理 API** — `routers/admin.py`
10. **前端登录/注册页** — LoginPage, RegisterPage
11. **前端 AuthGate 改造** — JWT 逻辑
12. **前端管理后台** — UserManagement, AdminStats
13. **Layout 改造** — 用户信息 + 退出登录

---

## 六、安全注意

- 验证码频率限制（60s 重发间隔，每天 10 条上限）
- JWT secret 环境变量管理，生产环境使用强随机密钥
- 手机号脱敏显示
- 管理接口 admin 角色校验
- SQL 注入防护：SQLAlchemy ORM 参数化查询
- 删除用户时级联清理关联数据
