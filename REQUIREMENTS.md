# Interview AI — 需求文档 v2.0

> **状态**：Draft v2.0
> **生效日期**：2026-06-25
> **主源声明**：本文件是需求权威来源。`PLAN.md`、`DESIGN.md`、`README.md` 中与本文档冲突的内容以本文档为准；README 仅作入门指引。
> **代码一致性**：本文档基于当前 `backend/app` 与 `frontend/src` 现状整理，对已有模型/路由做最小改动，并对 v2.0 新增的部分给出明确迁移指引。

---

## 0. 修订记录

| 版本 | 日期 | 主要变更 |
|---|---|---|
| v1.0 | 2024-01-15 | 初版。RAG 设计为"用户上传技术文档"；无鉴权；枚举未定义；验收"全靠打勾"。 |
| **v2.0** | **2026-06-25** | RAG 重构为**内置题库** + 用户画像匹配；新增**匿名鉴权**、**完整枚举**、**WebSocket 协议**、**可量化验收**；存储层引入 **MySQL 8.0**；统一模型名称（`qwen-plus` / `qwen-max`）；题库建设与审稿流程化。 |
| **v2.2** | **2026-06-29** | AI 面试从"**从题库取题**"改为"**LLM 实时生成**"：候选人简历作为 context，LLM (`qwen-max`) 动态出题并决定追问/换题/收尾；题库降级为 LLM 失败时的兜底；新增 `interview_service.py` 编排会话；TTS 改为后端 Edge TTS (`zh-CN-XiaoxiaoNeural`)；**ASR 尝试本地 sherpa-onnx + Whisper（v2.3 升级为 FunASR SenseVoiceSmall）**。 |
| **v2.3** | **2026-06-30** | ASR 从 sherpa-onnx Whisper tiny 升级为 **FunASR SenseVoiceSmall**（本地加载，中文 CER 4-6%，内置 VAD）；LLM 从 DashScope Qwen（quota 耗尽）切换为 **OpenRouter NVIDIA Nemotron**（临时）；ASR 预温到 `main.py lifespan`；服务端 8 线程推理优化。 |

---

## 1. 项目概述

### 1.1 项目目标

Interview AI 是一个面向求职者的智能面试训练系统，通过 **AI 对话 + RAG + 实时语音** 三条能力线，覆盖"准备 → 练习 → 模拟面试 → 复盘"的完整闭环。

### 1.2 核心能力

1. **简历工坊**：AI 对话生成简历、GitHub/本地项目导入、STAR 法则润色、Markdown/PDF 导出。
2. **RAG 智能题库**（差异化核心）：**系统内置结构化题库**，根据用户简历的技能、岗位、级别精准匹配练习题，并支持答案评分。
3. **实时语音面试**：VAD 自动断句 + WebSocket 音频流 + 语义缓存，模拟真实面试官的追问与点评。
4. **评估报告**：多维雷达图、问答回放、针对性学习推荐。

### 1.3 范围

**MVP 包含**：上述四大模块 + 匿名鉴权 + MySQL 存储 + 单人单设备使用。
**不在 MVP 内**：多端同步、社交分享、企业 ATS 对接、付费题库、邮件注册、第三方 OAuth。

### 1.4 与现有代码的差异（迁移要点）

| 项 | 现有 | v2.0 目标 | 改动 |
|---|---|---|---|
| 持久化 | 仅文件系统 + ChromaDB | **MySQL 8.0** 存元数据，ChromaDB 存向量与缓存，文件系统存音频/上传文件 | 新增 `app/db/` |
| 鉴权 | 无 | 设备 ID + JWT | 新增 `/api/users/auth/*` |
| RAG 数据源 | 用户上传文档（错误） | **内置题库 + 用户画像匹配** | `rag_router` 重写 |
| 模型名称 | `qwen3.5-plus` / `qwen3.6-plus`（不存在） | `qwen-plus` / `qwen-max` / `qwen-long` | `config.py` 修正 |
| 题目评分 | 无 | 每题独立评分 + 维度聚合 | 新增 `rag_router` 答题接口 |
| WebSocket | schema 已定义但无完整协议 | 完整双向消息协议 | 见 §6.3 |

---## 2. 术语与枚举

所有枚举**与现有 `backend/app/models/schemas.py` 与 `frontend/src/types/index.ts` 保持一致**，新增项明确标注"v2.0 新增"。

### 2.1 岗位 Position（沿用）

| 值 | 中文 | 含义 |
|---|---|---|
| `frontend` | 前端开发 | 浏览器/Node 端开发 |
| `backend` | 后端开发 | 服务端/API/数据库 |
| `fullstack` | 全栈开发 | 前后端均覆盖 |
| `ai` | AI 工程师 | 机器学习/深度学习/LLM 应用 |

### 2.2 级别 Level（v2.0 新增）

用于简历的"经验等级"和题目的"难度档"语义映射，与 `Difficulty` 配套使用。

| 值 | 中文 | 对应 Difficulty 主体 |
|---|---|---|
| `junior` | 应届/初级 | easy 70% / medium 30% |
| `mid` | 中级（1–3 年） | easy 20% / medium 60% / hard 20% |
| `senior` | 高级（3 年以上） | medium 30% / hard 70% |

### 2.3 难度 Difficulty（沿用）

`easy` / `medium` / `hard`，与题目绑定。

### 2.4 题型 QuestionType（v2.0 新增）

| 值 | 含义 | 答题形式 |
|---|---|---|
| `concept` | 八股文（概念/原理/对比） | 文本作答 |
| `coding` | 编程题（算法/场景编码） | 文本作答 |
| `scenario` | 场景题（设计/排查） | 文本作答 |
| `project` | 项目题（基于简历项目追问） | 文本或语音 |

### 2.5 面试类型 InterviewType（v2.0 新增）

| 值 | 含义 | 题目来源 |
|---|---|---|
| `technical` | 技术面 | 按技能匹配 |
| `project` | 项目面 | 按简历项目追问 |
| `comprehensive` | 综合面 | 技能 + 项目 + 行为面试混合 |

### 2.6 评分维度 ScoreDimension（沿用 `DimensionScores`）

5 个维度，每个 0–100：

- `technical_depth` 技术深度：概念准确性、原理深度。
- `communication` 表达沟通：结构化、清晰度、术语使用。
- `problem_solving` 问题解决：分析路径、边界考虑。
- `code_quality` 代码质量（仅 `coding` 题型有效）：可读性、复杂度、健壮性。
- `system_design` 系统设计（仅 `scenario` 题型有效）：架构合理性、权衡取舍。

### 2.7 优先级 Priority（沿用 `PRIORITY_LABELS`）

`high` / `medium` / `low`，用于学习推荐排序。

---

## 3. 用户与认证

### 3.1 用户生命周期

```
设备首次访问 → 生成 device_id (UUID) 存入 localStorage
   → POST /api/users/auth/anonymous {device_id}
   → 服务端创建 user 记录 (若不存在) + 颁发 access_token (JWT, 24h) + refresh_token (随机 32B, 30d)
   → 后续请求: Authorization: Bearer <access_token>
   → access_token 过期: POST /api/users/auth/refresh {refresh_token}
   → 用户主动注销: POST /api/users/auth/logout → 吊销 refresh_token
```

### 3.2 Token 机制

- **access_token**：JWT (HS256)，payload = `{user_id, device_id, exp, iat}`，**不存数据库**，过期即失效。
- **refresh_token**：随机 32 字节 base64url，**存 MySQL `user_tokens` 表**，支持单点吊销。
- 所有受保护接口在请求头或 WebSocket query 中校验 access_token。

### 3.3 配额与限流（v2.0 新增）

| 维度 | 默认值 | 超过行为 |
|---|---|---|
| 单用户并发面试会话 | 1 | 第二次开 WS 直接返回 409 |
| 单用户每日 LLM 调用 | 200 次 | 返回 429 + `Retry-After` |
| 单次面试时长 | 45 分钟 | 服务端主动结束并生成报告 |
| 单次简历对话轮数 | 30 轮 | 强制完成并生成草稿 |
| 上传文件大小 | 5 MB | 413 |

### 3.4 路由命名约定（沿用现有）

| 前缀 | 归属模块 | 现有归属 |
|---|---|---|
| `/api/users` | 用户与鉴权 | 已存在 `user_router` |
| `/api/resume` | 简历工坊 | 已存在 `resume_router` |
| `/api/rag` | 题库与匹配 | 已存在（**接口需重写**） |
| `/api/voice` | 语音面试 | 已存在 `voice_router` |
| `/api/report` | 评估报告 | 已存在 `report_router` |

---## 4. 功能模块

### 4.1 简历工坊

#### 4.1.1 数据收集

最终 `user_profile` 必须包含：基本信息、技能、项目、目标岗位。来源有三种：

| 来源 | 触发 | 备注 |
|---|---|---|
| 对话生成 | 用户选择"开始对话" | 走 `/api/resume/generate/*` |
| 文本/PDF 导入 | 用户粘贴或上传 | 走 `/api/resume/upload` + `/optimize` |
| GitHub 导入 | 用户粘贴 GitHub URL 或用户名 | 走 `/api/resume/github/analyze` |

#### 4.1.2 对话生成流程

```
开始 → 选岗位 → 基本信息(姓名/学历/经验) → 技能(多选+补充) → 项目(选来源) → 收尾 → 生成
                                                                       ↓
                                              ┌────────────────────┐
                                              │ 项目来源：        │
                                              │ 1. GitHub 仓库    │
                                              │ 2. 本地手工录入   │
                                              │ 3. 跳过          │
                                              └────────────────────┘
```

每轮 AI 返回 `ResumeGenerationQuestion { key, question, type, options? }`，前端根据 `key` 决定展示组件：
- `text` → 单行输入
- `textarea` → 多行输入
- `select` → 选项卡（当 `options` 存在）

当所有必填 `key` 收集完成时，`status = completed`，`resume` 字段返回渲染好的 Markdown。

#### 4.1.3 GitHub 导入

**入参**：`github_url` 或 `username`，服务端调用 GitHub REST API：
1. 拉取用户公开仓库列表（最多 100 个，按 stars 降序）。
2. 对每个仓库抓取 README、语言、topics、stars、forks。
3. 由 LLM（`qwen-long`）提取 STAR 要素，生成候选 `Project` 列表。
4. 用户在前端勾选要加入的项目并可编辑润色。

**注意**：GitHub API 未鉴权下有 60 req/h 限流；生产应配置 `GITHUB_TOKEN`。

#### 4.1.4 本地项目

表单字段：`name`, `description`, `tech_stack` (多选标签), `role`, `achievements` (多行), `github_url?`, `demo_url?`。
支持拖拽排序，删除前需二次确认。

#### 4.1.5 优化与导出

- **STAR 优化**：调用 `qwen-plus`，按 §7.1 prompt 改写项目条目，输出 `suggestions[]` 与 `optimized` Markdown。
- **导出 PDF**：后端用 `weasyprint` 或 `playwright` 渲染 Markdown 模板，存到 `data/uploads/resumes/`，返回签名 URL（24h 过期）。

### 4.2 RAG 智能题库（核心）

#### 4.2.1 设计原则

- 题库**内置**：随项目仓库的 `data/questions/` 目录提交（MySQL 装载脚本 + ChromaDB 索引脚本）。
- 题库**人审**：所有题目经 `review_status = approved` 才能被检索。
- 题库**分层**：技能 → 子技能 → 题目三级。
- 题库**可更新**：更新脚本幂等可重跑。

#### 4.2.2 题目数据模型（MySQL `questions` 表）

见 §5.4。每条题目字段：`question_code` (如 `PY-GIL-001`), `type`, `category`, `subcategory`, `difficulty`, `title`, `content`, `reference_answer`, `tags` (JSON), `positions` (JSON), `review_status`, `version`。

#### 4.2.3 题库建设流程

1. **起草**：LLM 批量生成候选（按 topic × difficulty 模板），写入 `review_status = draft`。
2. **审稿**：人工录入答案要点 + 难度标注 + 标签，提交后 `review_status = approved`。
3. **索引**：每日或手动触发 `python scripts/build_index.py`，把 `approved` 题目的 `content` 灌入 ChromaDB。
4. **最小集验收**：

| 维度 | MVP 最低要求 |
|---|---|
| 覆盖岗位 | 至少 backend + frontend + ai 三条主线 |
| 每岗位核心技能数 | ≥ 5 |
| 每技能题目数 | ≥ 20（easy 6 / medium 10 / hard 4） |
| 题库总量 | ≥ 300 题 |
| 审稿通过率 | ≥ 90%（`approved / (approved + rejected + pending)`） |
| 重复率 | ≤ 2%（近义/雷同合并） |

5. **模板**（`data/questions/TEMPLATE.md`）：
```
## PY-GIL-XXX
type: concept
category: Python
subcategory: 并发
difficulty: medium
title: Python GIL 是什么？为什么存在？
content: |
  请详细解释 CPython 的全局解释器锁 (GIL)，
  包括它解决了什么问题、有什么副作用，以及常见的绕过方案。
reference_answer: |
  GIL 是 CPython 解释器级的互斥锁，保证同一时刻只有一个线程执行字节码……
tags: ["GIL", "threading", "concurrency"]
positions: ["backend", "fullstack", "ai"]
review_status: approved
review_notes: ""
```

#### 4.2.4 匹配算法

用户提交一次"开始练习"时，服务端执行：

```
1. 输入：user_id（带 skills、target_position、level）
2. 技能归一化：用 synonym_map 把 "ReactJS" / "react.js" 映射到 category="前端-React"
3. 粗筛：在 MySQL 里按 (positions ⊇ target_position) AND (difficulty 匹配 level 分布) 拿到候选池 (≤ 200)
4. 精排：把候选人简历 + 目标岗位拼成 query，去 ChromaDB 取 top-30
5. 去重与配额：
   - 排除最近 14 天内该 user 在 question_attempts 表中练习过的题
   - 按配额分配：核心技能 50% / 相关技能 30% / 冷门技能 20%
6. 输出：N 道题（默认 10，可调 5/10/20）
```

**冷启动**：用户首次使用、profile 缺技能时，回退到 `target_position` 的"通用题"集合，并在响应中提示补全简历。

#### 4.2.5 练习模式

| 模式 | 入口 | 题目选择 |
|---|---|---|
| 按技能 | 选择一个 skill | 该 skill 全部 approved 题，按 difficulty 排序 |
| 按难度 | 选择 difficulty | 全库该 difficulty 随机 10 题 |
| 按岗位 | 选择 position | `positions ⊇ position` 随机 10 题 |
| 模拟面试 | 选择类型+difficulty | 见 §4.3 面试题生成 |
| 错题重做 | 系统筛选 | `question_attempts.score < 60` 的题 |

#### 4.2.6 答题评分

提交答案 `POST /api/rag/answer {question_id, answer_text}`：
1. 服务端按 §7.3 prompt 调用 `qwen-plus` 评分，返回 0–100 分 + 反馈文字。
2. 写入 `question_attempts` 表（含 attempt 序号、用时、是否被跳过）。
3. 同一题 24h 内最多 3 次尝试，超过则提示"先去复习"。

### 4.3 语音面试（v2.2 重构：LLM 实时生成）

#### 4.3.1 面试流程（v2.2 升级）

```
用户选择 type/difficulty → POST /api/voice/interview/start
  → 服务端拉取候选人简历 (user_service._profiles[user_id])
  → LLM(qwen-max) 拿到简历 + 配置 → 生成第 1 题
  → 返回 {session_id, first_question}
  → Edge TTS 合成第 1 题音频 → 前端播放
  ↓ 循环 6 轮
用户回答 → AudioContext 采 16kHz/16bit PCM → POST /api/voice/interview/respond
  → LLM 评分 (0-100) + 决定下一题（追问/换题/收尾）
  → 返回 {score, feedback, next_question, next_question_type, is_final}
  → Edge TTS 合成下一题音频 → 前端播放
  ↓
POST /api/voice/interview/end → 返回完整 transcript + scores[] → 展示评估报告
```

**关键变更**：
- ❌ v2.0：从内置题库 300 题中匹配 N 道题一次性生成
- ✅ v2.2：LLM 实时生成每一题，**简历作为强制 context**
- 题库 (rag_service) 降级为 LLM 失败时的兜底

#### 4.3.2 题目生成策略（LLM 驱动）

不再"按规则从题库选"，而是给 LLM 一段 prompt 描述面试官角色，由 LLM 自行决定：

```
系统 prompt 摘要：
你是资深 {position} 面试官，难度 {difficulty}，面试类型 {interview_type}。

候选人简历：
{resume_context}  ← 来自 user_service._profiles，包含项目/技能/亮点

规则：
1. 一次只问一个问题，简洁口语化
2. 优先从简历提取亮点深挖（项目/技术选型/挑战/成果）
3. 适当考察岗位核心技能（2-3 个，每个可追问 1-2 轮）
4. 偶尔穿插综合题（系统设计/排查/场景）
5. 严禁重复已问过的内容
6. 总共 6 道题左右，完成后输出 [INTERVIEW_COMPLETE]

输出格式：严格 JSON
{
  "score": 0-100,
  "feedback": "对候选人上一轮回答的简短评价（1-2 句）",
  "next_question": "下一个问题（首轮这里是开场白）",
  "next_question_type": "resume_deepdive | skill_check | scenario | complete",
  "is_final": false
}
```

**追问 vs 换题** 由 LLM 自主决定（"question_type" 字段）。前端不需要关心轮次控制，只显示 `is_final=true` 时退出循环。

#### 4.3.3 语音交互（WebSocket）

完整协议见 §6.3。核心要点：

- 客户端用 `@ricky0123/vad-web` 检测说话起止，**只上传含人声的音频片段**（静音不计费）。
- 服务端按句处理：`ASR → 语义缓存查询 → [命中] 直接回放缓存 / [未命中] LLM → Edge TTS → 写缓存`。
- 模型分级：常规对话 `qwen-plus`；追问触发"原理/底层/为什么"等关键词时升级 `qwen-max`。

#### 4.3.4 实时评分

每轮回答结束后，LLM 按 §7.3 的简化版（去掉 `code_quality` 与 `system_design`，仅留 3 维）评分。
分数累积到内存中，面试结束时按加权平均生成 `DimensionScores`。

### 4.4 评估报告

面试结束触发：
1. 按 §7.4 prompt 调用 `qwen-max` 综合对话历史，生成 `highlights`、`weaknesses`、`recommendations[]`。
2. 写入 `assessment_reports` 表（MySQL）。
3. 推荐题目来源：在 ChromaDB 里检索与 `weaknesses` 语义相近的题目，取 top-5 作为 `recommendations[].resource`。

前端 `/report` 页：
- ECharts 雷达图展示 5 维分数（缺数据维度显示为 `--`）。
- 问答回放列表（折叠展开）。
- 学习推荐卡片（含跳转链接）。

---## 5. 数据模型（MySQL）

### 5.1 选型说明

| 候选 | 选 / 不选 | 理由 |
|---|---|---|
| **MySQL 8.0**（**采用**） | 事务、JSON、utf8mb4、生态成熟、与 FastAPI/SQLAlchemy 配合好 |
| PostgreSQL | 不选 | 本地默认装 MySQL，部署习惯 |
| SQLite | 不选 | 单文件、并发写差，不利于迁移 |
| MongoDB | 不选 | 结构化关联多，关系型更顺手 |

### 5.2 连接配置

`backend/.env` 新增：
```
DATABASE_URL=mysql+aiomysql://interview:interview@localhost:3306/interview_ai?charset=utf8mb4
DATABASE_POOL_SIZE=10
DATABASE_MAX_OVERFLOW=20
DATABASE_ECHO=false
```

- 驱动：`aiomysql`（异步）或 `PyMySQL`（同步场景）。
- ORM：`SQLAlchemy 2.x` 异步模式。
- 迁移：`Alembic`，初始迁移脚本须随仓库提交。
- 字符集：`utf8mb4` + `utf8mb4_unicode_ci`，时区 `+08:00`。

### 5.3 ER 概览

```
users 1───* user_tokens
users 1───* resumes
users 1───* interview_sessions
users 1───* question_attempts
interview_sessions 1───* conversation_messages
interview_sessions 1───1 assessment_reports
questions 1───* question_attempts
```

`resumes.projects` 用 JSON 字段存储项目数组（避免过度范式化）。

### 5.4 表结构 DDL

```sql
-- 用户表
CREATE TABLE users (
  id            BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_uuid     CHAR(36) NOT NULL UNIQUE,
  device_id     CHAR(36) NOT NULL,
  name          VARCHAR(64) NOT NULL DEFAULT '',
  email         VARCHAR(128) DEFAULT NULL,
  phone         VARCHAR(32) DEFAULT NULL,
  education     VARCHAR(128) DEFAULT NULL,
  target_position ENUM('frontend','backend','fullstack','ai') NOT NULL DEFAULT 'backend',
  level         ENUM('junior','mid','senior') NOT NULL DEFAULT 'mid',
  experience_years VARCHAR(16) DEFAULT NULL,
  skills        JSON DEFAULT NULL,
  highlights    TEXT DEFAULT NULL,
  github_url    VARCHAR(255) DEFAULT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_device (device_id),
  KEY idx_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Refresh Token 表
CREATE TABLE user_tokens (
  id            BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  refresh_token CHAR(48) NOT NULL,
  expires_at    TIMESTAMP NOT NULL,
  revoked_at    TIMESTAMP NULL DEFAULT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_refresh (refresh_token),
  KEY idx_user (user_id),
  CONSTRAINT fk_token_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 简历表
CREATE TABLE resumes (
  id            BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  resume_uuid   CHAR(36) NOT NULL UNIQUE,
  target_position ENUM('frontend','backend','fullstack','ai') NOT NULL,
  content_md    MEDIUMTEXT NOT NULL,
  content_html  MEDIUMTEXT DEFAULT NULL,
  source        ENUM('conversation','upload','github','mixed') NOT NULL DEFAULT 'conversation',
  projects      JSON DEFAULT NULL,
  is_current    TINYINT(1) NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_user_current (user_id, is_current),
  CONSTRAINT fk_resume_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 题目表
CREATE TABLE questions (
  id              BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  question_code   VARCHAR(64) NOT NULL UNIQUE,
  type            ENUM('concept','coding','scenario','project') NOT NULL,
  category        VARCHAR(64) NOT NULL,
  subcategory     VARCHAR(128) DEFAULT NULL,
  difficulty      ENUM('easy','medium','hard') NOT NULL,
  title           VARCHAR(255) NOT NULL,
  content         TEXT NOT NULL,
  reference_answer TEXT NOT NULL,
  tags            JSON DEFAULT NULL,
  positions       JSON DEFAULT NULL,
  review_status   ENUM('draft','pending','approved','rejected') NOT NULL DEFAULT 'draft',
  review_notes    TEXT DEFAULT NULL,
  version         INT NOT NULL DEFAULT 1,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_status_diff (review_status, difficulty),
  KEY idx_category (category, subcategory)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 答题记录
CREATE TABLE question_attempts (
  id            BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  user_id       BIGINT UNSIGNED NOT NULL,
  question_id   BIGINT UNSIGNED NOT NULL,
  attempt_no    INT NOT NULL DEFAULT 1,
  answer_text   MEDIUMTEXT NOT NULL,
  score         TINYINT UNSIGNED NOT NULL,
  feedback      TEXT DEFAULT NULL,
  duration_ms   INT DEFAULT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user_recent (user_id, created_at),
  KEY idx_question (question_id),
  CONSTRAINT fk_attempt_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_attempt_q FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 面试会话
CREATE TABLE interview_sessions (
  id            BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  session_uuid  CHAR(36) NOT NULL UNIQUE,
  user_id       BIGINT UNSIGNED NOT NULL,
  interview_type ENUM('technical','project','comprehensive') NOT NULL,
  position      ENUM('frontend','backend','fullstack','ai') NOT NULL,
  difficulty    ENUM('easy','medium','hard') NOT NULL,
  resume_id     BIGINT UNSIGNED DEFAULT NULL,
  question_ids  JSON NOT NULL,
  current_index INT NOT NULL DEFAULT 0,
  status        ENUM('active','ended','abandoned') NOT NULL DEFAULT 'active',
  started_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at      TIMESTAMP NULL DEFAULT NULL,
  KEY idx_user_status (user_id, status),
  KEY idx_started (started_at),
  CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 对话消息
CREATE TABLE conversation_messages (
  id            BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  session_id    BIGINT UNSIGNED NOT NULL,
  role          ENUM('user','assistant','system') NOT NULL,
  content       MEDIUMTEXT NOT NULL,
  audio_path    VARCHAR(255) DEFAULT NULL,
  transcript    TEXT DEFAULT NULL,
  score_json    JSON DEFAULT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_session_seq (session_id, id),
  CONSTRAINT fk_msg_session FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 评估报告
CREATE TABLE assessment_reports (
  id            BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  report_uuid   CHAR(36) NOT NULL UNIQUE,
  session_id    BIGINT UNSIGNED NOT NULL,
  user_id       BIGINT UNSIGNED NOT NULL,
  overall_score TINYINT UNSIGNED NOT NULL,
  dimensions_json JSON NOT NULL,
  highlights    JSON DEFAULT NULL,
  weaknesses    JSON DEFAULT NULL,
  recommendations_json JSON DEFAULT NULL,
  qa_pairs_json JSON DEFAULT NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_user (user_id, created_at),
  CONSTRAINT fk_report_session FOREIGN KEY (session_id) REFERENCES interview_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_report_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

### 5.5 ChromaDB 集合

| Collection | 用途 | Metadata |
|---|---|---|
| `knowledge_base` | 内置题目向量（用于检索匹配） | `{question_id, code, type, category, difficulty}` |
| `semantic_cache` | 语音面试语义缓存（问题→回答+音频） | `{response_text, audio_path, hit_count, created_at}` |

**注意**：音频文件**不存 ChromaDB metadata**（base64 会导致 collection 膨胀）；写入 `data/cache/audio/`，metadata 只存相对路径。

### 5.6 文件存储

| 目录 | 内容 | 清理策略 |
|---|---|---|
| `data/uploads/resumes/` | 导出的 PDF | 30 天后清理 |
| `data/uploads/projects/` | 用户上传的简历原文 | 用户主动删除 |
| `data/cache/audio/` | TTS 合成音频 | LRU，1 GB 上限 |
| `data/chroma/` | 向量数据库 | 与 MySQL 同步备份 |
| `data/questions/` | 题库 Markdown 源文件 | 永久保留 |

---## 6. API 设计

### 6.1 REST 路由表

| 方法 | 路径 | 说明 | 状态 |
|---|---|---|---|
| **鉴权（新增）** | | | |
| POST | `/api/users/auth/anonymous` | 匿名注册/登录 | v2.0 新增 |
| POST | `/api/users/auth/refresh` | 刷新 token | v2.0 新增 |
| POST | `/api/users/auth/logout` | 注销 | v2.0 新增 |
| GET | `/api/users/me` | 当前用户信息 | v2.0 新增 |
| **简历** | | | |
| POST | `/api/resume/upload` | 上传简历 PDF/文本 | 沿用 |
| POST | `/api/resume/optimize` | STAR 优化 | 沿用 |
| POST | `/api/resume/generate/start` | 开始对话生成 | 沿用 |
| POST | `/api/resume/generate/answer` | 提交对话答案 | 沿用 |
| GET | `/api/resume/generate/status/{session_id}` | 获取生成状态 | 沿用 |
| POST | `/api/resume/github/analyze` | GitHub 导入 | 沿用（命名微调） |
| POST | `/api/resume/export/pdf` | 导出 PDF | 沿用 |
| **题库（重写）** | | | |
| POST | `/api/rag/match` | 根据用户信息匹配练习题 | v2.0 重写 |
| GET | `/api/rag/categories` | 题目分类列表 | v2.0 新增 |
| GET | `/api/rag/questions` | 题目列表（带分页/筛选） | v2.0 新增 |
| GET | `/api/rag/questions/{id}` | 题目详情（含参考答案，仅 approved） | v2.0 新增 |
| POST | `/api/rag/answer` | 提交答案并评分 | v2.0 新增 |
| GET | `/api/rag/recommend` | 错题重做/薄弱点推荐 | v2.0 新增 |
| ~~POST /api/rag/upload~~ | ~~文档上传~~ | **删除**：旧设计错误 | v2.0 移除 |
| **语音面试（v2.2 重构）** | | | |
| POST | `/api/voice/interview/start` | 启动面试（拉简历，LLM 出第 1 题） | v2.2 替换 `POST /sessions` |
| POST | `/api/voice/interview/respond` | 提交回答（LLM 评分+出下一题） | v2.2 新增 |
| POST | `/api/voice/interview/end` | 结束面试 | v2.2 替换 `POST /sessions/{id}/end` |
| GET | `/api/voice/interview/{id}` | 会话状态 | v2.2 替换 `GET /sessions/{id}` |
| POST | `/api/voice/tts` | 文本转语音（Edge TTS） | v2.2 新增 |
| POST | `/api/voice/asr` | 音频转文字（本地 FunASR SenseVoiceSmall，CER 4-6%，内置 VAD） | v2.3 新增 |
| WS | `/api/voice/ws?token=<jwt>&session_id=<uuid>` | 实时音频流（保留，未启用） | 重构 |
| **报告** | | | |
| GET | `/api/report/{session_id}` | 获取面试报告 | 沿用 |
| GET | `/api/report/recent` | 最近报告列表 | v2.0 新增 |

### 6.2 请求/响应关键 Schema

新增/修改部分（其余沿用现有 Pydantic）：

```python
class AuthAnonymousRequest(BaseModel):
    device_id: str = Field(min_length=36, max_length=36)

class AuthTokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    expires_in: int
    user: UserProfile

class RagMatchRequest(BaseModel):
    count: int = Field(default=10, ge=1, le=50)
    difficulty: Optional[Difficulty] = None
    categories: Optional[list[str]] = None
    exclude_recent_days: int = 14

class RagMatchResponse(BaseModel):
    questions: list[QuestionSummary]
    match_strategy: str

class RagAnswerRequest(BaseModel):
    question_id: int
    answer_text: str = Field(min_length=1, max_length=8000)
    duration_ms: Optional[int] = None

class RagAnswerResponse(BaseModel):
    score: int
    feedback: str
    reference_answer: str
    attempt_no: int
```

### 6.3 WebSocket 语音面试协议

**连接**：`ws://host/api/voice/ws?token=<jwt>&session_id=<uuid>`

握手成功后服务端立刻发 `ready` 消息。

**客户端 → 服务端（JSON）**：

| type | 字段 | 说明 |
|---|---|---|
| `audio` | `seq`, `format` (`pcm16k`/`opus`), `data` (base64) | 一个 VAD 检测到的人声片段 |
| `text` | `text` | 调试用，文本输入替代语音 |
| `config` | `difficulty?`, `language?`, `use_cache?` | 覆盖默认配置 |
| `ping` | `ts` | 心跳，30s 一次 |
| `stop` | `reason` (`user_cancel`/`timeout`) | 主动结束 |

**服务端 → 客户端（JSON，音频帧可后续改二进制）**：

| type | 字段 | 说明 |
|---|---|---|
| `ready` | `session_id`, `first_question` | 握手成功 + 首题文本 |
| `transcript` | `text`, `is_final`, `seq` | ASR 转写（中间结果可重复） |
| `ai_text` | `text`, `is_final`, `chunk_id` | AI 回答文本（按句切片） |
| `ai_audio` | `chunk_id`, `format`, `data` (base64), `duration_ms` | TTS 音频片段 |
| `audio_end` | `chunk_id` | 一段音频结束 |
| `score` | `question_id`, `dimensions`, `comment` | 该轮评分 |
| `cache_hit` | `query`, `similarity` | 命中语义缓存（调试可见） |
| `next_question` | `index`, `text` | 进入下一题 |
| `error` | `code`, `message`, `retryable` | 错误 |
| `end` | `report_id` | 面试结束 |
| `pong` | `ts` | 心跳应答 |

**错误码**：`auth_failed` / `session_not_found` / `asr_timeout` / `llm_error` / `tts_error` / `rate_limited`。

**重连策略**：客户端在断线后自动重连（同一 `session_id`），服务端在 60s 内允许恢复；超过则会话置为 `abandoned`。

### 6.4 HTTP 错误码

| 码 | 含义 | 示例 |
|---|---|---|
| 400 | 参数错误 | 必填字段缺失 |
| 401 | 未登录 / token 无效 | access_token 过期或伪造 |
| 403 | 越权 | 访问他人会话 |
| 404 | 资源不存在 | question_id 不存在 |
| 409 | 冲突 | 同时开两个面试 |
| 413 | 资源过大 | 上传文件超 5MB |
| 429 | 限流 | 单日 LLM 调用超限 |
| 500 | 服务异常 | LLM 调用失败 |

统一响应体：`{"error": {"code": "...", "message": "..."}}`。

---

## 7. 算法与提示词

### 7.1 简历要素提取（对话生成）

对话由 LLM 驱动，每次返回结构化的 `ResumeGenerationQuestion`。后端 prompt 摘要：

```
你是简历采集助手。按顺序收集：name, education, experience_years, target_position,
skills[], projects[]。当前已收集：{filled}。
下一题只问下一个缺失字段；选项题必填 options。
返回 JSON：{"key": "...", "question": "...", "type": "text|select|textarea", "options": [...]}
```

### 7.2 题目匹配（详见 §4.2.4）

关键参数：

| 参数 | 默认 | 说明 |
|---|---|---|
| `EXCLUDE_RECENT_DAYS` | 14 | 该天内练习过的题排除 |
| `CORE_SKILL_RATIO` | 0.5 | 核心技能配额 |
| `RELATED_RATIO` | 0.3 | 相关技能配额 |
| `MISC_RATIO` | 0.2 | 冷门技能配额 |
| `SEMANTIC_TOP_K` | 30 | ChromaDB 粗排数量 |

### 7.3 答案评分 Prompt

```
你是严格的面试官。基于【题目】与【参考答案】对【用户答案】打分（0-100）。
评分维度（按题型加权）：
- concept/scenario/project：technical_depth 60% + communication 40%
- coding：code_quality 60% + technical_depth 40%
输出 JSON：{"score": int, "feedback": str, "missed_points": [str]}
反馈使用第二人称中文，150 字以内，先肯定再指出缺失。
```

### 7.4 报告生成 Prompt

```
你是资深面试教练。基于以下【对话历史】与【逐轮评分】，生成结构化报告：
1. highlights：3 条做得好的（具体到回答中的某句话）
2. weaknesses：3 条待改进（关联到缺失的知识点）
3. recommendations：5 条学习建议，每条包含 topic, resource(题目 ID 引用),
   priority(high/medium/low)
返回严格 JSON，不要解释。
```

### 7.5 模型分级

| 场景 | 模型 | 触发 |
|---|---|---|
| 默认对话/追问 | `qwen-plus` | 所有非"深度追问" |
| 深度追问 | `qwen-max` | 用户回答含 "原理/底层/为什么/深入" 或 LLM 判断需深入 |
| 长文解析 | `qwen-long` | 简历原文 > 3000 字时 |
| Embedding | `text-embedding-v3` | 所有向量化 |
| ASR | `FunASR SenseVoiceSmall` (本地) | 整句识别，内置 VAD，CER 4-6% |
| TTS | `edge-tts` (默认) / `cosyvoice-v1` (高质量档) | 默认免费档 |

**模型名称统一**：废除 `qwen3.5-plus` / `qwen3.6-plus`（不存在），统一改为 `qwen-plus` / `qwen-max`。详见附录 C。

---## 8. 非功能性需求

### 8.1 性能

| 指标 | 目标 |
|---|---|
| 简历对话 P95 响应 | < 2.5s |
| RAG 匹配 P95 | < 800ms |
| RAG 单题评分 P95 | < 3s |
| 语音首响（停嘴 → AI 开始播放）P95 | < 2.0s |
| TTS 首字节 P95 | < 500ms |
| 报告生成 P95 | < 8s |
| 页面首屏（Next.js） | LCP < 2.5s（本地开发） |

### 8.2 成本

单次 30 分钟面试成本上限 **¥0.5**（不计 ASR/TTS）：

| 环节 | 模型 | 用量估算 | 费用 |
|---|---|---|---|
| LLM 默认 | qwen-plus | ~15k tokens | ~¥0.05 |
| LLM 深度追问 | qwen-max | 触发 ≤ 3 次，~3k | ~¥0.10 |
| Embedding | text-embedding-v3 | 缓存查询 ~5k | ~¥0.01 |
| ASR | sensevoice | 30 分钟音频 | ~¥0.20 |
| TTS | edge-tts | 0 | ¥0 |
| **合计** | | | **~¥0.36** |

缓冲 30%。**触发硬限**：单次面试 LLM 费用 > ¥1 时停止并返回 503。

### 8.3 安全

- API Key、DATABASE_URL、JWT_SECRET 仅走 `.env`，不入仓。
- 上传文件类型白名单（PDF / TXT / MD），大小 ≤ 5MB。
- 所有写接口要求登录；面试会话只能本人访问。
- WebSocket 在握手时校验 JWT；过期或伪造直接关闭（4401）。
- 日志脱敏：禁止打印完整简历内容、access_token、refresh_token。

### 8.4 可靠性

- ChromaDB 写入失败重试 3 次；最终失败回退到 MySQL `LIKE` 检索。
- LLM 失败：评分任务自动重试 1 次；仍失败则返回 503 + 让用户重交。
- WebSocket 断线：客户端自动重连，服务端在 60s 内允许同 session 续传。
- MySQL 失败：所有写接口返回 503，前端给"系统繁忙"提示。

---

## 9. 验收标准（可量化）

| 模块 | 验收项 | 指标 | 测量方式 |
|---|---|---|---|
| 简历 | 对话生成完整度 | 100% 用户走完对话必填字段 | 单元测试 + 1 个真实用户走查 |
| 简历 | STAR 优化效果 | 优化后项目条目 LLM 自评提升 ≥ 15% | 抽样 10 份简历对比 |
| 简历 | PDF 导出成功率 | ≥ 99% | 50 次自动导出测试 |
| 简历 | GitHub 导入 | 至少 10 个示例仓库能成功导入 README | 集成测试 |
| 题库 | MVP 题库容量 | ≥ 300 题，90% approved | `SELECT count(*) FROM questions WHERE review_status='approved'` |
| 题库 | 匹配召回 | 人工标注 20 题，召回率 ≥ 80% | 标注脚本 + 命中查询 |
| 题库 | 评分一致性 | 同一答案两次评分偏差 ≤ 5 分 | 重跑 20 次 |
| 语音 | ASR 准确率 | 中文普通话 10 句人工转写对比，词错率 ≤ 8% | 录音 + 标注 |
| 语音 | 首响延迟 | P95 ≤ 2.0s | 性能测试 30 次 |
| 语音 | 语义缓存命中率 | ≥ 30%（同一面试内重复问题） | 埋点统计 |
| 面试 | 端到端可跑通 | 完整走完 1 次面试并产出报告 | 手工 |
| 报告 | 雷达图正确渲染 | 5 维数据齐全时显示完整雷达 | 手工 |
| 系统 | 性能预算 | §8.1 各项 P95 达标 | 性能脚本 |
| 系统 | 成本预算 | §8.2 单次 ≤ ¥0.5 | 成本日志 |

**Go/No-Go 决策**：14 项中 ≥ 11 项达标即视为 MVP 可用。

---

## 10. 排期与降级方案

### 10.1 五周排期（建议）

| 周 | 主题 | 关键产出 |
|---|---|---|
| Week 1 | DB 与鉴权 | MySQL + SQLAlchemy + Alembic 初始化；`/api/users/auth/*` 全通；前端 JWT 拦截器 |
| Week 2 | 简历工坊完善 | 已有 `/api/resume/*` 接入 MySQL；GitHub 导入 + PDF 导出跑通 |
| Week 3 | 内置题库建设 | 题库 300 题 + 审稿；`/api/rag/match` + `/api/rag/answer` 跑通 |
| Week 4 | 语音面试协议 | WebSocket 协议落地；ASR/缓存/TTS 闭环；语义缓存命中率埋点 |
| Week 5 | 报告 + 联调 + 答辩 | 报告生成；性能/成本埋点；演示视频；Bug 修复 |

原 PLAN.md 是 4 周排期，本版本扩展为 5 周并把 DB/鉴权提到第一周，避免后续连环返工。

### 10.2 三档降级方案

触发条件：每周五下午复盘，进度落后 ≥ 30%。

| 档位 | 砍掉项 | 保底交付 |
|---|---|---|
| **A 满血档** | — | 全部模块 |
| **B 砍题库语音档** | 砍内置题库，先用预生成 50 题 demo；砍语音面试半双工，改纯文本模拟面试 | 简历工坊 + 题库（demo）+ 文本面试 + 报告 |
| **C 保底档** | 再砍评估报告的多维雷达，只保留总分 | 简历工坊 + 题库（demo）+ 文本面试 + 简单报告 |

**C 档也至少要在答辩前 3 天达到**，否则视为未交付。

### 10.3 风险登记

| 风险 | 影响 | 缓解 |
|---|---|---|
| 阿里百炼 API 限流或不可用 | 全系统瘫痪 | 关键 prompt 在本地 qwen-plus (Ollama) 备份一份 |
| GitHub API 限流 | 简历导入失败 | 文档说明需配置 GITHUB_TOKEN；失败时回退手工录入 |
| ASR 中文识别率低 | 语音面试体验差 | 至少 10 句录音自测；< 90% 则改用流式 paraformer |
| MySQL 启动问题 | Week 1 进度受损 | 提供 docker-compose 一键启动 |
| ChromaDB 索引膨胀 | 检索变慢 | 每周清理未 approved 的题目向量 |
| 答辩现场网络差 | Demo 翻车 | Week 5 必须录 3 分钟高清备用视频 |

---

## 11. 附录

### A. MySQL 启动配置

`docker-compose.yml` 新增片段：

```yaml
services:
  mysql:
    image: mysql:8.0
    container_name: interview_mysql
    restart: unless-stopped
    environment:
      MYSQL_ROOT_PASSWORD: rootpass
      MYSQL_DATABASE: interview_ai
      MYSQL_USER: interview
      MYSQL_PASSWORD: interview
      TZ: Asia/Shanghai
    command:
      - --character-set-server=utf8mb4
      - --collation-server=utf8mb4_unicode_ci
      - --default-time-zone=+08:00
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
volumes:
  mysql_data:
```

首次启动后执行 `alembic upgrade head` 应用迁移。

### B. 题库建设模板

`data/questions/TEMPLATE.md`（同 §4.2.3）。题目源文件按目录组织：

```
data/questions/
├── TEMPLATE.md
├── backend/
│   ├── python.md
│   ├── java.md
│   ├── database.md
│   └── system_design.md
├── frontend/
│   ├── javascript.md
│   ├── react.md
│   └── performance.md
└── ai/
    ├── ml_basics.md
    ├── llm.md
    └── rag.md
```

装载脚本：`python scripts/load_questions.py --dir data/questions`，幂等可重跑。

### C. 模型名称统一

| 现有（错误） | v2.0（正确） | 用途 |
|---|---|---|
| `qwen3.5-plus` | `qwen-plus` | 默认对话 |
| `qwen3.6-plus` | `qwen-max` | 深度追问 |
| （无） | `qwen-long` | 长文解析（保留现有） |

改动位置：`backend/app/config.py` 与 `frontend/src/lib/constants.ts`（如有引用）。

### D. 现有代码改动 Checklist

进入开发前一次性完成：

- [ ] `backend/requirements.txt` 新增：`sqlalchemy[asyncio]>=2.0`, `aiomysql>=0.2`, `alembic>=1.13`, `pyjwt>=2.8`, `cryptography>=42`。
- [ ] 新建 `backend/app/db/`：`database.py`（engine + session）、`models/`（SQLAlchemy ORM）、`migrations/`（Alembic）。
- [ ] `backend/app/config.py`：模型名称改 `qwen-plus` / `qwen-max`；新增 `DATABASE_URL`、`JWT_SECRET`。
- [ ] `backend/app/main.py`：新增 `lifespan` 里启动 DB 初始化。
- [ ] `backend/app/routers/user_router.py`：拆分出 `auth.py` 子路由。
- [ ] `backend/app/routers/rag_router.py`：删除 `/upload` 系列接口，新增 `/match` `/answer` `/recommend`。
- [ ] `frontend/src/lib/api.ts`：所有请求加 JWT 拦截器。
- [ ] `frontend/src/lib/constants.ts`：`NAV_ITEMS` 补回 "评估报告" 入口（现有代码缺）。
- [ ] 根目录移除或加 `.gitignore`：`20240300211陈文朋.zip`。
- [ ] 删除 `DESIGN.md` 中所有 SQLite 相关描述，统一为 MySQL。

---

*文档版本：v2.0*
*更新日期：2026-06-25*