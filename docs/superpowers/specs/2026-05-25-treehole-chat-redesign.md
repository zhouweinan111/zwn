# 情绪树洞聊天化改造 — 设计文档

**日期:** 2026-05-25  
**状态:** 已确认

## 目标

将"情绪树洞"从一次性、无状态的模式选择+生成，改造为聊天对话形式的长期心理支持系统。AI 基于上下文形成长期记忆，逐渐深入了解用户，基于长期累计数据提供个性化心理支持。

## 决策汇总

| 决策 | 选择 |
|------|------|
| 模式交互 | 保留顶部显式模式切换按钮（倾听/梳理/微支持） |
| 会话模型 | 多会话模式，每个话题独立会话，左侧会话列表 |
| 长期记忆 | 5维度用户画像：基本信息 / 情绪模式 / 关键事件 / 互动偏好 / 成长轨迹 |
| 技术方案 | 用户画像文本总结 + JSON 结构化字段，注入 system prompt |

## 新增数据模型

### TreeHoleSession（会话表）
- `id`: UUID 主键
- `user_id`: FK → users
- `title`: VARCHAR（AI 从首条消息自动生成）
- `current_mode`: VARCHAR(10)（倾听/梳理/微支持，默认"倾听"）
- `created_at`, `updated_at`: 时间戳

### TreeHoleMessage（消息表）
- `id`: UUID 主键
- `session_id`: FK → treehole_sessions（级联删除）
- `role`: VARCHAR(10)（user / assistant）
- `content`: TEXT
- `mode`: VARCHAR(10)（仅 user 消息记录当前模式，可为空）
- `created_at`: 时间戳

### TreeHoleUserProfile（用户画像表）
- `id`: UUID 主键
- `user_id`: FK → users（唯一约束）
- `basic_info`: JSON — 年级/学科/教龄/班级规模等
- `emotion_patterns`: JSON — 压力源/情绪触发/低谷时段
- `key_events`: JSON — 重要事件列表 [{event, date, status}]
- `interaction_prefs`: JSON — 沟通风格偏好
- `growth_trajectory`: JSON — 成长变化记录
- `profile_summary`: TEXT — AI 生成的自然语言摘要（≤200字）
- `last_updated`: 时间戳

## API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | /api/treehole/sessions | 获取当前用户会话列表（按更新时间倒序） |
| POST | /api/treehole/sessions | 创建新会话，可选首条消息 |
| GET | /api/treehole/sessions/{id} | 获取会话完整消息列表 |
| POST | /api/treehole/sessions/{id}/messages | 发送消息，返回 AI 回复（流式或同步） |
| DELETE | /api/treehole/sessions/{id} | 删除会话（级联删除消息） |
| GET | /api/treehole/profile | 获取用户画像（可查看） |

所有端点需要 JWT 认证（沿用 `get_current_user` 依赖）。

## AI Context 拼接（5 层结构）

每次生成回复时，按以下顺序拼接 context：

1. **System Prompt** — 固定角色设定（沿用现有人设："温暖专业的小学教师同伴支持者"）
2. **用户画像** — 从 `profile_summary` 注入，无画像时跳过
3. **跨会话摘要** — 过去会话的极简列表（标题 + 时间）
4. **当前会话历史** — 最近 20 轮完整消息
5. **当前模式提示** — 根据 `current_mode` 注入倾听/梳理/微支持的具体指令

### 画像更新策略
- 触发：每次用户发送消息并收到 AI 回复后
- 方式：异步执行（不阻塞用户），将当前画像 JSON + 最新一轮对话发给 AI，让 AI 判断是否有新信息需要更新
- 增量更新：无新信息则保持不变，避免无意义 API 调用
- 摘要字段：`profile_summary` 限制 200 字以内，每次画像更新时同步重新生成

### 危机检测
- 保留现有关键词检测：自杀、不想活、活不下去、抑郁、崩溃、绝望、自残、想死
- 触发后在回复末尾附加心理援助热线信息
- 响应中返回 `hotline_alert: true`

## 前端设计

### 页面布局
- **左侧面板（280px）：** 会话列表 + "新建对话"按钮
  - 每个会话项显示：标题、最后更新时间、消息数量
  - 支持删除会话（确认弹窗）
  - 当前选中会话高亮（墨色左边框）
- **右侧主区域：** 聊天界面
  - **顶部模式栏：** 3个药丸形按钮（倾听/梳理/微支持），点击切换 `current_mode`
  - **消息列表：** 用户消息靠右（墨色背景白字），AI 消息靠左（纸白背景墨色字），圆角气泡
  - **底部输入区：** textarea + 发送按钮，支持 Enter 发送

### 组件状态
- 会话列表 + 当前选中会话
- 消息列表（含加载状态）
- 发送中状态（sending）
- 模式切换

### 配色
沿用 DESIGN.md 体系：墨色 #2C3E50（主要）、宣纸 #FAFAF7（背景）、纸白 #F5F4F0（AI 气泡）、素面白（用户气泡文字）

## 不改动范围
- DESIGN.md 设计系统
- 认证系统（JWT）
- AI 底层调用 `_call_ai`（ZhipuAI GLM-4-Flash）
- 心理观察模块（observations）
- 其他所有模块和页面

## 涉及文件

| 文件 | 改动类型 |
|------|----------|
| backend/models.py | 新增 3 个 SQLAlchemy 模型 |
| backend/schemas.py | 新增 Pydantic 请求/响应 Schema |
| backend/routers/treehole.py | 重写（1 端点 → 6 端点） |
| backend/services/ai_service.py | 新增 `generate_treehole_chat_reply` + `update_user_profile` |
| frontend/src/pages/TreeHole.tsx | 重写为聊天界面 |
| frontend/src/api/index.ts | 新增 treehole API 方法 |
| frontend/src/types/index.ts | 新增 TypeScript 类型定义 |
