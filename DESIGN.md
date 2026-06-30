# RAG + 实时语音面试系统 - 开发设计文档

## 1. 系统概述

### 1.1 项目目标
构建一个基于 RAG 技术的智能面试系统，集成实时语音交互能力，实现：
- 智能简历生成与优化
- 基于知识库的八股文问答
- 实时语音模拟面试（降本版）
- 面试评估与学习推荐

### 1.2 核心价值
- **技术深度**：掌握 RAG、实时音频处理、语义缓存等前沿技术
- **成本控制**：单次面试成本降至原方案 1/10~1/20
- **用户体验**：VAD 自动断句，自然流畅的语音交互

---

## 2. 系统架构设计

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────────┐
│                        前端 (Next.js)                           │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐   │
│  │ 简历工坊  │  │ RAG题库   │  │ 语音面试  │  │ 评估报告  │   │
│  └───────────┘  └───────────┘  └───────────┘  └───────────┘   │
│         │              │              │              │          │
│         └──────────────┴──────┬───────┴──────────────┘          │
│                               │                                 │
│                    ┌──────────▼──────────┐                      │
│                    │   API Layer (tRPC)  │                      │
│                    └──────────┬──────────┘                      │
└───────────────────────────────┼─────────────────────────────────┘
                                │
┌───────────────────────────────┼─────────────────────────────────┐
│                        后端 (FastAPI)                           │
│  ┌────────────────────────────▼────────────────────────────┐   │
│  │                    WebSocket Gateway                     │   │
│  │              (实时语音流处理入口)                         │   │
│  └────────────────────────────┬────────────────────────────┘   │
│                               │                                 │
│  ┌───────────┐  ┌───────────┐  ┌───────────┐  ┌───────────┐   │
│  │ ASR Service│  │ LLM Service│ │TTS Service │  │RAG Service│   │
│  │(FunASR SenseVoiceSmall)│  │(qwen-plus) │ │(Edge TTS)  │  │(ChromaDB) │   │
│  └───────────┘  └───────────┘  └───────────┘  └───────────┘   │
│         │              │              │              │          │
│         └──────────────┴──────────────┴──────────────┘          │
│                               │                                 │
│                    ┌──────────▼──────────┐                      │
│                    │    阿里百炼 API     │                      │
│                    └─────────────────────┘                      │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 数据流设计

#### 语音面试流程（v2.2 升级：LLM 实时生成）

```
┌─────────────────────────────────────────────────────────────────┐
│                          启动阶段                                │
│ 用户选择岗位/难度/类型 → POST /api/voice/interview/start        │
│   → 拉取候选人简历 (user_service._profiles)                     │
│   → LLM(qwen-max) 拿到简历 + 配置 → 生成第 1 题                 │
│   → 返回 {session_id, first_question}                            │
│   → 前端 Edge TTS 播放问题                                       │
└─────────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────────┐
│                          每轮交互                                │
│ 用户回答 (VAD 切分) → AudioContext 采 16kHz/16bit PCM           │
│   → POST /api/voice/interview/respond {session_id, answer}      │
│   → LLM 评分当前回答 (0-100) + 决定下一题：                     │
│       · 追问简历细节 (resume_deepdive)                          │
│       · 转向新技能 (skill_check)                                 │
│       · 综合场景题 (scenario)                                    │
│       · 收尾 (complete)                                          │
│   → 返回 {score, feedback, next_question, next_question_type,    │
│           is_final}                                              │
│   → 前端播放反馈 + 下一题 (TTS)                                  │
└─────────────────────────────────────────────────────────────────┘
                              ↓ (循环 6 轮)
┌─────────────────────────────────────────────────────────────────┐
│                          结束阶段                                │
│ POST /api/voice/interview/end                                    │
│   → 返回完整 transcript + scores[]                              │
│   → 前端展示评估报告（雷达图 + 反馈）                            │
└─────────────────────────────────────────────────────────────────┘

题库 (rag_service._QUESTION_BANK) 在 LLM 调用失败时作为兜底：
  · 调用 LLM 异常 (网络/限流) → 退到 rag_service.get_questions()
    按 position+skills 过滤拉 1 道通用题
  · 用户首次使用、profile 缺技能时 → 退到 rag_service.get_recommendations()
```

#### RAG问答流程
```
用户提问 → Embedding向量化 → ChromaDB检索Top-3
    → 拼接Context + Question → qwen-max生成答案
    → 返回答案 + 原文引用
```

### 2.3 模块依赖关系

```
┌─────────────────────────────────────────────────────────────┐
│                      前端模块依赖                            │
├─────────────────────────────────────────────────────────────┤
│  Pages (路由层)                                             │
│    ├── /resume → ResumeBuilder                              │
│    ├── /qa → RAGChat                                        │
│    ├── /interview → VoiceInterview                          │
│    └── /report → AssessmentReport                           │
│                                                             │
│  Components (UI层)                                          │
│    ├── ui/* (shadcn)                                        │
│    ├── MarkdownRenderer                                     │
│    ├── AudioPlayer                                          │
│    ├── VADController                                        │
│    └── RadarChart (ECharts)                                 │
│                                                             │
│  Hooks (逻辑层)                                             │
│    ├── useAudio (Web Audio API)                             │
│    ├── useVAD (VAD检测)                                     │
│    ├── useWebSocket                                         │
│    └── useChat                                              │
│                                                             │
│  Lib (工具层)                                               │
│    ├── api.ts (API客户端)                                   │
│    ├── audio.ts (音频处理)                                  │
│    └── utils.ts                                             │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                      后端模块依赖                            │
├─────────────────────────────────────────────────────────────┤
│  Routers (路由层)                                           │
│    ├── resume_router.py                                     │
│    ├── rag_router.py                                        │
│    ├── voice_router.py (WebSocket)                          │
│    └── report_router.py                                     │
│                                                             │
│  Services (业务层)                                          │
│    ├── resume_service.py                                    │
│    ├── rag_service.py                                       │
│    ├── voice_service.py                                     │
│    ├── asr_service.py                                       │
│    ├── tts_service.py                                       │
│    ├── llm_service.py                                       │
│    └── cache_service.py                                     │
│                                                             │
│  Core (核心层)                                              │
│    ├── config.py (配置管理)                                 │
│    ├── dashscope_client.py (API客户端)                      │
│    ├── chromadb_client.py (向量数据库)                      │
│    └── websocket_manager.py                                 │
│                                                             │
│  Models (数据层)                                            │
│    ├── schemas.py (Pydantic模型)                            │
│    └── database.py (SQLite)                                 │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. 项目目录结构

```
interview-ai/
├── frontend/                          # Next.js 前端
│   ├── src/
│   │   ├── app/                       # App Router
│   │   │   ├── layout.tsx             # 根布局
│   │   │   ├── page.tsx               # 首页
│   │   │   ├── resume/
│   │   │   │   └── page.tsx           # 简历工坊页
│   │   │   ├── qa/
│   │   │   │   └── page.tsx           # RAG问答页
│   │   │   ├── interview/
│   │   │   │   └── page.tsx           # 语音面试页
│   │   │   └── report/
│   │   │       └── page.tsx           # 评估报告页
│   │   ├── components/
│   │   │   ├── ui/                    # shadcn组件
│   │   │   ├── layout/                # 布局组件
│   │   │   │   ├── Header.tsx
│   │   │   │   └── Sidebar.tsx
│   │   │   ├── resume/                # 简历相关
│   │   │   │   ├── ResumeEditor.tsx
│   │   │   │   └── ResumePreview.tsx
│   │   │   ├── chat/                  # 聊天相关
│   │   │   │   ├── ChatMessage.tsx
│   │   │   │   └── ChatInput.tsx
│   │   │   ├── voice/                 # 语音相关
│   │   │   │   ├── VoiceRecorder.tsx
│   │   │   │   ├── AudioPlayer.tsx
│   │   │   │   └── VADIndicator.tsx
│   │   │   └── charts/                # 图表组件
│   │   │       └── RadarChart.tsx
│   │   ├── hooks/                     # 自定义Hooks
│   │   │   ├── useAudio.ts
│   │   │   ├── useVAD.ts
│   │   │   ├── useWebSocket.ts
│   │   │   └── useChat.ts
│   │   ├── lib/                       # 工具库
│   │   │   ├── api.ts
│   │   │   ├── audio.ts
│   │   │   ├── utils.ts
│   │   │   └── constants.ts
│   │   ├── types/                     # 类型定义
│   │   │   └── index.ts
│   │   └── styles/                    # 样式
│   │       └── globals.css
│   ├── public/                        # 静态资源
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.ts
│   ├── next.config.ts
│   └── .env.local                     # 环境变量
│
├── backend/                           # FastAPI 后端
│   ├── app/
│   │   ├── __init__.py
│   │   ├── main.py                    # 应用入口
│   │   ├── config.py                  # 配置管理
│   │   ├── routers/                   # 路由层
│   │   │   ├── __init__.py
│   │   │   ├── resume_router.py
│   │   │   ├── rag_router.py
│   │   │   ├── voice_router.py
│   │   │   ├── report_router.py
│   │   │   └── user_router.py
│   │   ├── services/                  # 业务层
│   │   │   ├── __init__.py
│   │   │   ├── resume_service.py
│   │   │   ├── rag_service.py
│   │   │   ├── voice_service.py
│   │   │   ├── asr_service.py
│   │   │   ├── tts_service.py
│   │   │   ├── llm_service.py
│   │   │   ├── cache_service.py
│   │   │   └── user_service.py
│   │   ├── core/                      # 核心层
│   │   │   ├── __init__.py
│   │   │   ├── dashscope_client.py
│   │   │   ├── chromadb_client.py
│   │   │   └── websocket_manager.py
│   │   ├── models/                    # 数据模型
│   │   │   ├── __init__.py
│   │   │   └── schemas.py
│   │   └── utils/                     # 工具函数
│   │       ├── __init__.py
│   │       ├── audio_processor.py
│   │       └── text_splitter.py
│   ├── data/                          # 数据存储
│   │   ├── chroma/                    # ChromaDB数据
│   │   ├── cache/                     # 语义缓存
│   │   └── uploads/                   # 上传文件
│   ├── tests/                         # 测试
│   │   ├── test_resume.py
│   │   ├── test_rag.py
│   │   └── test_voice.py
│   ├── requirements.txt
│   ├── pyproject.toml
│   └── .env                           # 环境变量
│
├── docs/                              # 文档
│   ├── DESIGN.md                      # 本文档
│   └── API.md                         # API文档
│
└── README.md
```

---

## 4. API接口设计

### 4.1 RESTful API

#### 简历模块 `/api/resume`

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/upload` | 上传简历文件（PDF/文本）|
| POST | `/optimize` | AI优化简历内容 |
| GET | `/{id}` | 获取简历详情 |
| POST | `/generate/start` | 开始AI对话生成简历 |
| POST | `/generate/chat` | 发送对话消息 |
| GET | `/generate/status/{session_id}` | 获取生成状态 |
| GET | `/generate/sessions` | 获取历史对话列表 |
| POST | `/export/pdf` | 导出简历为PDF |
| GET | `/export/pdf/{resume_id}` | 根据ID导出PDF |

**对话式生成流程：**

```typescript
// 1. 开始对话
// POST /api/resume/generate/start
{
  "target_position": "backend"
}

// Response
{
  "session_id": "abc123",
  "status": "in_progress",
  "message": "你好！我是你的简历顾问...请先告诉我你的姓名？"
}

// 2. 发送消息
// POST /api/resume/generate/chat
{
  "session_id": "abc123",
  "answer": "我叫张三"
}

// Response (进行中)
{
  "status": "in_progress",
  "message": "你好张三！请告诉我你的联系方式（邮箱或电话）？"
}

// Response (完成)
{
  "status": "completed",
  "message": "太好了！我已经为你生成了简历。",
  "resume": {
    "id": "resume_123",
    "content": "# 张三\n\n## 基本信息..."
  }
}
```

**优化简历：**

```typescript
// POST /api/resume/optimize
// Request
{
  "content": "原始简历文本...",
  "target_position": "后端开发工程师",
  "optimize_level": "star"
}

// Response
{
  "id": "resume_123",
  "original": "原始内容...",
  "optimized": "优化后内容（Markdown格式）...",
  "suggestions": [
    {
      "section": "项目经验",
      "original": "负责用户系统开发",
      "improved": "主导用户系统架构设计与开发，支撑日均10万+活跃用户",
      "reason": "使用STAR法则，突出成果量化"
    }
  ]
}
```

**历史对话列表：**

```typescript
// GET /api/resume/generate/sessions

// Response
[
  {
    "session_id": "abc123",
    "position": "后端开发工程师",
    "status": "completed",
    "message_count": 10,
    "has_resume": true,
    "created_at": "2024-01-15T10:30:00",
    "preview": "你好！我是你的简历顾问..."
  },
  {
    "session_id": "def456",
    "position": "前端开发工程师",
    "status": "in_progress",
    "message_count": 5,
    "has_resume": false,
    "created_at": "2024-01-15T11:00:00",
    "preview": "你好！我是你的简历顾问..."
  }
]
```

**PDF导出：**

```typescript
// POST /api/resume/export/pdf?content=简历内容
// Response: application/pdf (二进制流)

// GET /api/resume/export/pdf/{resume_id}
// Response: application/pdf (二进制流)
```

#### RAG问答模块 `/api/rag`

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/documents/upload` | 上传知识文档 |
| GET | `/documents` | 获取文档列表 |
| DELETE | `/documents/{id}` | 删除文档 |
| POST | `/query` | RAG问答查询 |
| GET | `/sources` | 获取知识源列表 |

**请求/响应示例：**

```typescript
// POST /api/rag/query
// Request
{
  "question": "Redis的持久化方式有哪些？",
  "top_k": 3,
  "use_cache": true
}

// Response
{
  "answer": "Redis提供两种持久化方式：RDB和AOF...",
  "sources": [
    {
      "document": "Redis核心原理.pdf",
      "page": 15,
      "chunk": "Redis持久化机制包括...",
      "relevance_score": 0.92
    }
  ],
  "cached": false,
  "tokens_used": 856
}
```

#### 语音面试模块 `/api/voice`（v2.2 升级）

| 方法 | 路径 | 描述 | 状态 |
|------|------|------|------|
| POST | `/tts` | 文本转语音（Edge TTS，返回 MP3） | v2.2 新增 |
| POST | `/asr` | 音频转文字（前端送 16kHz/16bit/mono PCM，后端 FunASR SenseVoiceSmall） | v2.3 新增 |
| POST | `/interview/start` | 启动面试（拉简历，LLM 出第 1 题） | v2.2 替换 `POST /sessions` |
| POST | `/interview/respond` | 提交回答（LLM 评分+出下一题） | v2.2 新增 |
| POST | `/interview/end` | 结束面试 | v2.2 替换 `POST /sessions/{id}/end` |
| GET | `/interview/{id}` | 会话状态 | v2.2 替换 `GET /sessions/{id}` |
| WS | `/ws/interview` | WebSocket 实时语音面试（保留，未来用） | 沿用（未启用） |

**WebSocket消息协议：**

```typescript
// 客户端 → 服务端
type ClientMessage = 
  | { type: "audio", data: ArrayBuffer }      // 音频数据
  | { type: "text", content: string }          // 文本消息
  | { type: "config", settings: InterviewConfig }  // 配置
  | { type: "ping" }                           // 心跳

// 服务端 → 客户端
type ServerMessage =
  | { type: "transcript", text: string, is_final: boolean }  // ASR结果
  | { type: "response", text: string }        // AI回复文本
  | { type: "audio", data: ArrayBuffer }      // AI回复音频
  | { type: "audio_start" }                   // 音频开始
  | { type: "audio_end" }                     // 音频结束
  | { type: "cache_hit" }                     // 缓存命中
  | { type: "error", message: string }        // 错误
  | { type: "pong" }                          // 心跳响应

// 面试配置
interface InterviewConfig {
  position: string           // 目标岗位
  difficulty: "easy" | "medium" | "hard"
  language: "zh" | "en"
  use_cache: boolean
  model_upgrade_trigger: boolean  // 是否启用模型升级
}
```

#### 评估报告模块 `/api/report`

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/generate/{session_id}` | 生成评估报告 |
| GET | `/{id}` | 获取报告详情 |
| GET | `/sessions/{session_id}` | 获取会话报告 |

**响应示例：**

```typescript
// GET /api/report/{id}
{
  "id": "report_123",
  "session_id": "session_456",
  "created_at": "2024-01-15T10:30:00Z",
  "overall_score": 78,
  "dimensions": {
    "technical_depth": 82,
    "communication": 75,
    "problem_solving": 80,
    "code_quality": 70,
    "system_design": 76
  },
  "highlights": [
    "对Redis缓存机制理解深入",
    "能够清晰表达技术方案"
  ],
  "weaknesses": [
    "系统设计经验有待加强",
    "代码规范性需要提升"
  ],
  "recommendations": [
    {
      "topic": "系统设计",
      "resource": "《系统设计面试精讲》第3章",
      "priority": "high"
    }
  ],
  "qa_pairs": [
    {
      "question": "请介绍一下Redis的持久化机制",
      "answer": "用户回答内容...",
      "score": 85,
      "feedback": "回答全面，但缺少实际应用场景"
    }
  ]
}
```

### 4.2 前端API客户端封装

```typescript
// lib/api.ts
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export const api = {
  resume: {
    upload: (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return fetch(`${API_BASE}/api/resume/upload`, {
        method: "POST",
        body: formData,
      }).then(res => res.json());
    },
    
    optimize: (data: OptimizeRequest) =>
      fetch(`${API_BASE}/api/resume/optimize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }).then(res => res.json()),
  },
  
  rag: {
    query: (question: string, topK: number = 3) =>
      fetch(`${API_BASE}/api/rag/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, top_k: topK }),
      }).then(res => res.json()),
      
    uploadDocument: (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return fetch(`${API_BASE}/api/rag/documents/upload`, {
        method: "POST",
        body: formData,
      }).then(res => res.json());
    },
  },
  
  voice: {
    createSession: (config: InterviewConfig) =>
      fetch(`${API_BASE}/api/voice/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      }).then(res => res.json()),
      
    connectWebSocket: (sessionId: string) =>
      new WebSocket(`${API_BASE.replace("http", "ws")}/api/voice/ws/interview?session=${sessionId}`),
  },
  
  report: {
    generate: (sessionId: string) =>
      fetch(`${API_BASE}/api/report/generate/${sessionId}`, {
        method: "POST",
      }).then(res => res.json()),
      
    get: (id: string) =>
      fetch(`${API_BASE}/api/report/${id}`).then(res => res.json()),
  },
};
```

---

## 5. 前端页面与组件设计

### 5.1 页面路由结构

```
/                     # 首页 - 功能导航
/resume               # 简历工坊
/qa                   # RAG问答
/interview            # 语音面试
/interview/[id]       # 面试会话
/report/[id]          # 评估报告
```

### 5.2 核心组件设计

#### 5.2.1 简历工坊 `/resume`

```tsx
// app/resume/page.tsx
export default function ResumePage() {
  return (
    <div className="grid grid-cols-2 gap-6 h-full">
      {/* 左侧：编辑区 */}
      <Card>
        <CardHeader>
          <CardTitle>简历编辑</CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="upload">
            <TabsList>
              <TabsTrigger value="upload">上传简历</TabsTrigger>
              <TabsTrigger value="paste">粘贴文本</TabsTrigger>
              <TabsTrigger value="github">GitHub导入</TabsTrigger>
            </TabsList>
            
            <TabsContent value="upload">
              <FileUploader accept=".pdf,.doc,.docx" />
            </TabsContent>
            
            <TabsContent value="paste">
              <Textarea placeholder="粘贴简历内容..." />
            </TabsContent>
            
            <TabsContent value="github">
              <Input placeholder="GitHub个人主页URL" />
            </TabsContent>
          </Tabs>
          
          <div className="mt-4">
            <Label>目标岗位</Label>
            <Select>
              <SelectTrigger>
                <SelectValue placeholder="选择岗位类型" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="frontend">前端开发</SelectItem>
                <SelectItem value="backend">后端开发</SelectItem>
                <SelectItem value="fullstack">全栈开发</SelectItem>
                <SelectItem value="ai">AI工程师</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Button className="mt-4 w-full">
            AI优化简历
          </Button>
        </CardContent>
      </Card>
      
      {/* 右侧：预览区 */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>预览</CardTitle>
            <Button variant="outline" size="sm">
              导出PDF
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <ResumePreview content={optimizedContent} />
        </CardContent>
      </Card>
    </div>
  );
}
```

#### 5.2.2 语音面试 `/interview`

```tsx
// app/interview/page.tsx
export default function InterviewPage() {
  const [status, setStatus] = useState<"idle" | "connecting" | "active" | "ended">("idle");
  const [transcript, setTranscript] = useState<string[]>([]);
  const [aiResponse, setAiResponse] = useState<string>("");
  
  return (
    <div className="flex flex-col h-full">
      {/* 顶部状态栏 */}
      <Card className="mb-4">
        <CardContent className="py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Badge variant={status === "active" ? "default" : "secondary"}>
                {status === "idle" && "准备就绪"}
                {status === "connecting" && "连接中..."}
                {status === "active" && "面试进行中"}
                {status === "ended" && "已结束"}
              </Badge>
              <span className="text-sm text-muted-foreground">
                后端开发工程师 · 中等难度
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Timer />
              <Button variant="destructive" size="sm">
                结束面试
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      
      {/* 主内容区 */}
      <div className="flex-1 grid grid-cols-3 gap-4">
        {/* 左侧：对话记录 */}
        <Card className="col-span-2">
          <CardHeader>
            <CardTitle>面试对话</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[500px]">
              {messages.map((msg, i) => (
                <ChatMessage key={i} {...msg} />
              ))}
            </ScrollArea>
          </CardContent>
        </Card>
        
        {/* 右侧：控制面板 */}
        <div className="space-y-4">
          {/* VAD状态 */}
          <Card>
            <CardHeader>
              <CardTitle>语音状态</CardTitle>
            </CardHeader>
            <CardContent>
              <VADIndicator />
              <div className="mt-4 text-center">
                <Mic className="h-12 w-12 mx-auto text-primary" />
                <p className="text-sm text-muted-foreground mt-2">
                  {isSpeaking ? "正在说话..." : "等待说话"}
                </p>
              </div>
            </CardContent>
          </Card>
          
          {/* 实时转写 */}
          <Card>
            <CardHeader>
              <CardTitle>实时转写</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm">{currentTranscript || "等待输入..."}</p>
            </CardContent>
          </Card>
          
          {/* 缓存状态 */}
          <Card>
            <CardContent className="py-3">
              <div className="flex items-center justify-between text-sm">
                <span>缓存命中</span>
                <Badge variant="outline">{cacheHits}次</Badge>
              </div>
              <div className="flex items-center justify-between text-sm mt-2">
                <span>本次成本</span>
                <Badge variant="outline">¥0.03</Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
```

### 5.3 自定义Hooks设计

```typescript
// hooks/useVAD.ts
import { useEffect, useRef, useState } from "react";

export function useVAD(options?: {
  onSpeechStart?: () => void;
  onSpeechEnd?: (audio: Float32Array) => void;
  threshold?: number;
}) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const vadRef = useRef<any>(null);
  
  useEffect(() => {
    // 初始化 @ricky0123/vad-web
    const initVAD = async () => {
      const { MicVAD } = await import("@ricky0123/vad-web");
      
      vadRef.current = await MicVAD.new({
        onSpeechStart: () => {
          setIsSpeaking(true);
          options?.onSpeechStart?.();
        },
        onSpeechEnd: (audio) => {
          setIsSpeaking(false);
          options?.onSpeechEnd?.(audio);
        },
        positiveSpeechThreshold: options?.threshold ?? 0.5,
      });
      
      vadRef.current.start();
    };
    
    initVAD();
    
    return () => {
      vadRef.current?.destroy();
    };
  }, []);
  
  return { isSpeaking, vad: vadRef.current };
}

// hooks/useWebSocket.ts
import { useEffect, useRef, useCallback } from "react";

export function useWebSocket(url: string) {
  const wsRef = useRef<WebSocket | null>(null);
  const listenersRef = useRef<Map<string, Set<Function>>>(new Map());
  
  useEffect(() => {
    const ws = new WebSocket(url);
    wsRef.current = ws;
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      const listeners = listenersRef.current.get(data.type);
      listeners?.forEach(fn => fn(data));
    };
    
    ws.onclose = () => {
      // 自动重连逻辑
      setTimeout(() => {
        wsRef.current = new WebSocket(url);
      }, 1000);
    };
    
    return () => ws.close();
  }, [url]);
  
  const send = useCallback((data: any) => {
    wsRef.current?.send(JSON.stringify(data));
  }, []);
  
  const on = useCallback((type: string, handler: Function) => {
    if (!listenersRef.current.has(type)) {
      listenersRef.current.set(type, new Set());
    }
    listenersRef.current.get(type)!.add(handler);
    
    return () => listenersRef.current.get(type)?.delete(handler);
  }, []);
  
  return { send, on };
}

// hooks/useAudio.ts
export function useAudio() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const queueRef = useRef<ArrayBuffer[]>([]);
  const isPlayingRef = useRef(false);
  
  const initContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext({ sampleRate: 24000 });
    }
    return audioContextRef.current;
  }, []);
  
  const playAudio = useCallback(async (data: ArrayBuffer) => {
    const ctx = initContext();
    queueRef.current.push(data);
    
    if (!isPlayingRef.current) {
      playNext();
    }
  }, []);
  
  const playNext = async () => {
    if (queueRef.current.length === 0) {
      isPlayingRef.current = false;
      return;
    }
    
    isPlayingRef.current = true;
    const data = queueRef.current.shift()!;
    const ctx = audioContextRef.current!;
    
    const audioBuffer = await ctx.decodeAudioData(data);
    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);
    
    source.onended = () => playNext();
    source.start();
  };
  
  const sendAudio = useCallback(async (audioData: Float32Array) => {
    // 转换为WAV格式并发送
    const wavBuffer = encodeWAV(audioData, 16000);
    return wavBuffer;
  }, []);
  
  return { playAudio, sendAudio };
}
```

---

## 6. 后端服务设计

### 6.1 LLM 服务 (`llm_service.py`)

LLM 服务封装了与 DashScope API 的交互，支持通用对话、流式输出和简历生成。

```python
# app/services/llm_service.py
class LLMService:
    """Service for LLM operations using DashScope API."""
    
    BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1"
    
    async def chat(self, messages, model, temperature, max_tokens) -> str:
        """发送对话请求，获取回复"""
        
    async def chat_stream(self, messages, model, temperature, max_tokens) -> AsyncGenerator:
        """流式对话"""
        
    async def generate_resume_question(self, position, collected_info, history) -> str:
        """生成简历收集的下一个问题"""
        
    async def generate_resume(self, position, collected_info, history) -> str:
        """根据收集的信息生成简历"""
        
    async def analyze_answer(self, user_answer, context) -> dict:
        """分析用户回答，提取关键信息"""
```

**对话式简历生成流程：**

```
用户选择岗位 → AI发送欢迎消息 → 用户回答问题
      ↓                              ↓
  创建会话                    LLM分析回答，提取信息
                                      ↓
                              生成下一个问题（动态）
                                      ↓
                              信息收集完成？
                              ↓是        ↓否
                         生成简历    继续对话
```

### 6.2 核心服务实现

```python
# app/services/voice_service.py
from typing import Optional
import asyncio
from ..core.dashscope_client import DashScopeClient
from ..core.chromadb_client import ChromaDBClient
from .asr_service import ASRService
from .tts_service import TTSService
from .llm_service import LLMService
from .cache_service import CacheService

class VoiceService:
    def __init__(self):
        self.asr = ASRService()
        self.tts = TTSService()
        self.llm = LLMService()
        self.cache = CacheService()
        self.sessions: dict[str, InterviewSession] = {}
    
    async def process_audio_chunk(
        self,
        session_id: str,
        audio_data: bytes,
        config: InterviewConfig
    ) -> AsyncGenerator[ServerMessage, None]:
        """处理音频块，返回响应流"""
        
        # 1. ASR转写
        yield {"type": "transcript", "text": "", "is_final": False}
        transcript = await self.asr.transcribe(audio_data)
        yield {"type": "transcript", "text": transcript, "is_final": True}
        
        # 2. 查询语义缓存
        cached = await self.cache.query(transcript)
        if cached:
            yield {"type": "cache_hit"}
            yield {"type": "response", "text": cached["text"]}
            yield {"type": "audio", "data": cached["audio"]}
            return
        
        # 3. LLM生成回答
        yield {"type": "response", "text": ""}
        session = self.sessions[session_id]
        
        # 判断是否需要升级模型
        model = "qwen-plus"
        if config.model_upgrade_trigger and self._need_deep_answer(transcript):
            model = "qwen-max"
        
        response_text = await self.llm.generate(
            prompt=self._build_prompt(transcript, session),
            model=model,
            stream=True
        )
        
        full_response = ""
        async for chunk in response_text:
            full_response += chunk
            yield {"type": "response", "text": chunk, "is_final": False}
        
        yield {"type": "response", "text": "", "is_final": True}
        
        # 4. TTS合成
        yield {"type": "audio_start"}
        audio_chunks = await self.tts.synthesize(full_response)
        
        full_audio = b""
        async for chunk in audio_chunks:
            full_audio += chunk
            yield {"type": "audio", "data": chunk}
        
        yield {"type": "audio_end"}
        
        # 5. 写入缓存
        await self.cache.store(transcript, {
            "text": full_response,
            "audio": full_audio
        })
        
        # 6. 更新会话历史
        session.add_qa(transcript, full_response)
    
    def _need_deep_answer(self, question: str) -> bool:
        """判断是否需要深度回答"""
        deep_keywords = ["原理", "底层", "为什么", "深入", "源码", "实现", "机制"]
        return any(kw in question for kw in deep_keywords)
    
    def _build_prompt(self, question: str, session: InterviewSession) -> str:
        """构建提示词"""
        return f"""你是一位专业的技术面试官，正在面试一位候选人。

面试背景：
- 目标岗位：{session.position}
- 候选人简历：{session.resume_content}

历史对话：
{session.get_history(limit=5)}

候选人刚才说：{question}

请作为面试官进行回应。要求：
1. 如果是技术问题，给出专业、准确的回答
2. 适当追问，深入考察候选人的理解深度
3. 保持友好、专业的语气
4. 回答简洁明了，控制在200字以内"""
```

### 6.2 ASR服务（v2.3：FunASR SenseVoiceSmall）

```python
# app/services/asr_service.py
import asyncio, os, re, tempfile, time
from pathlib import Path
from funasr import AutoModel

_SV_TOKEN_RE = re.compile(r"<\|[^|]+\|>")

class ASRService:
    """Local Chinese ASR via FunASR + SenseVoiceSmall (CER 4-6%, built-in VAD)."""

    def __init__(self, model_path=None):
        self.model_path = Path(model_path) if model_path else DEFAULT_MODEL_PATH
        self._model = None
        self._num_threads = max(1, min(8, os.cpu_count() or 2))

    def _ensure_loaded(self):
        if self._model is None:
            self._model = AutoModel(
                model=str(self.model_path), device="cpu",
                disable_update=True, trust_remote_code=True,
                ncpu=self._num_threads,
            )

    async def transcribe(self, pcm_bytes, sample_rate=16000) -> str:
        """Transcribe 16kHz/16-bit/mono PCM bytes to Chinese text."""
        await asyncio.get_event_loop().run_in_executor(None, self._ensure_loaded)
        # Write temp WAV → FunASR inference → strip special tokens
        import wave
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix=".wav")
        tmp_path = tmp.name; tmp.close()
        with wave.open(tmp_path, "wb") as wf:
            wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(sample_rate)
            wf.writeframes(pcm_bytes)
        try:
            result = self._model.generate(input=tmp_path, batch_size_s=60)
            raw = result[0].get("text", "") if result else ""
            return _SV_TOKEN_RE.sub("", raw).strip()
        finally:
            os.unlink(tmp_path)

asr_service = ASRService()  # Module-level singleton
```

### 6.3 语义缓存

```python
# app/services/cache_service.py
import chromadb
from sentence_transformers import SentenceTransformer

class CacheService:
    def __init__(self):
        self.client = chromadb.PersistentClient(path="./data/cache")
        self.collection = self.client.get_or_create_collection(
            name="semantic_cache",
            metadata={"hnsw:space": "cosine"}
        )
        self.threshold = 0.92  # 相似度阈值
    
    async def query(self, text: str) -> Optional[dict]:
        """查询语义缓存"""
        results = self.collection.query(
            query_texts=[text],
            n_results=1
        )
        
        if results["distances"][0] and results["distances"][0][0] < (1 - self.threshold):
            # 命中缓存
            return {
                "text": results["metadatas"][0][0]["response_text"],
                "audio": results["metadatas"][0][0]["audio_base64"]
            }
        return None
    
    async def store(self, question: str, response: dict):
        """存储到缓存"""
        import base64
        
        self.collection.add(
            documents=[question],
            metadatas=[{
                "response_text": response["text"],
                "audio_base64": base64.b64encode(response["audio"]).decode()
            }],
            ids=[f"cache_{hash(question)}"]
        )
```

---

## 7. 数据存储设计

### 7.1 ChromaDB集合设计

```python
# 知识库文档集合
knowledge_collection = {
    "name": "knowledge_base",
    "metadata": {
        "hnsw:space": "cosine",
        "hnsw:M": 16,
        "hnsw:ef_construction": 200
    },
    "schema": {
        "documents": ["文本内容"],
        "metadatas": [{
            "source": "文件名",
            "page": "页码",
            "chunk_index": "分块索引",
            "upload_time": "上传时间"
        }],
        "ids": ["唯一ID"]
    }
}

# 语义缓存集合
cache_collection = {
    "name": "semantic_cache",
    "metadata": {
        "hnsw:space": "cosine"
    },
    "schema": {
        "documents": ["用户问题"],
        "metadatas": [{
            "response_text": "AI回答",
            "audio_base64": "音频Base64",
            "created_at": "创建时间",
            "hit_count": "命中次数"
        }],
        "ids": ["cache_问题哈希"]
    }
}
```

### 7.2 SQLite数据库（会话记录）

```sql
-- 面试会话表
CREATE TABLE interview_sessions (
    id TEXT PRIMARY KEY,
    position TEXT NOT NULL,
    difficulty TEXT DEFAULT 'medium',
    resume_content TEXT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ended_at TIMESTAMP,
    status TEXT DEFAULT 'active'
);

-- 对话记录表
CREATE TABLE conversation_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    role TEXT NOT NULL,  -- 'user' | 'assistant'
    content TEXT NOT NULL,
    audio_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES interview_sessions(id)
);

-- 评估报告表
CREATE TABLE assessment_reports (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    overall_score INTEGER,
    dimensions_json TEXT,  -- JSON格式的各维度分数
    highlights TEXT,
    weaknesses TEXT,
    recommendations_json TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES interview_sessions(id)
);
```

---

## 8. 开发环境配置

### 8.1 前端环境

```json
// package.json
{
  "name": "interview-ai-frontend",
  "version": "1.0.0",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest"
  },
  "dependencies": {
    "next": "^14.0.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "typescript": "^5.3.0",
    "tailwindcss": "^3.4.0",
    "class-variance-authority": "^0.7.0",
    "clsx": "^2.1.0",
    "tailwind-merge": "^2.2.0",
    "lucide-react": "^0.300.0",
    "@radix-ui/react-*": "^1.0.0",
    "echarts": "^5.4.0",
    "echarts-for-react": "^3.0.0",
    "react-markdown": "^9.0.0",
    "date-fns": "^3.0.0",
    "zustand": "^4.4.0"
  },
  "devDependencies": {
    "@types/node": "^20.10.0",
    "@types/react": "^18.2.0",
    "autoprefixer": "^10.4.0",
    "postcss": "^8.4.0",
    "vitest": "^1.0.0",
    "@testing-library/react": "^14.0.0",
    "@testing-library/jest-dom": "^6.0.0"
  }
}
```

### 8.2 后端环境

```toml
# pyproject.toml
[project]
name = "interview-ai-backend"
version = "1.0.0"
requires-python = ">=3.10"

dependencies = [
    "fastapi>=0.108.0",
    "uvicorn[standard]>=0.25.0",
    "websockets>=12.0",
    "pydantic>=2.5.0",
    "python-multipart>=0.0.6",
    "dashscope>=1.14.0",
    "chromadb>=0.4.22",
    "langchain>=0.1.0",
    "langchain-community>=0.0.10",
    "pypdf>=3.17.0",
    "sentence-transformers>=2.3.0",
    "edge-tts>=6.1.0",
    "pydub>=0.25.1",
    "numpy>=1.26.0",
    "aiofiles>=23.2.0",
    "python-dotenv>=1.0.0",
    "httpx>=0.25.0",
    "pytest>=7.4.0",
    "pytest-asyncio>=0.23.0"
]

[project.optional-dependencies]
dev = [
    "ruff>=0.1.0",
    "mypy>=1.8.0",
    "black>=24.0.0"
]
```

### 8.3 环境变量配置

```bash
# backend/.env
# 阿里百炼配置
DASHSCOPE_API_KEY=your_api_key_here

# 模型配置
LLM_MODEL_DEFAULT=qwen-plus
LLM_MODEL_DEEP=qwen-max
LLM_MODEL_LONG=qwen-long
ASR_MODEL=funasr_sensevoicesmall  # 本地 FunASR SenseVoiceSmall
TTS_MODEL=edge-tts
EMBEDDING_MODEL=text-embedding-v3

# ChromaDB配置
CHROMA_PERSIST_DIR=./data/chroma
CHROMA_CACHE_DIR=./data/cache

# 语义缓存配置
CACHE_THRESHOLD=0.92
CACHE_MAX_SIZE=10000

# 服务配置
HOST=0.0.0.0
PORT=8000
DEBUG=true
CORS_ORIGINS=["http://localhost:3000"]
```

```bash
# frontend/.env.local
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_WS_URL=ws://localhost:8000
```

### 8.4 启动脚本

```bash
#!/bin/bash
# start.sh - 一键启动脚本

# 启动后端
echo "Starting backend..."
cd backend
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000 &
BACKEND_PID=$!

# 启动前端
echo "Starting frontend..."
cd ../frontend
npm install
npm run dev &
FRONTEND_PID=$!

echo "Backend PID: $BACKEND_PID"
echo "Frontend PID: $FRONTEND_PID"
echo "Access at: http://localhost:3000"

# 等待中断
wait
```

---

## 9. 测试策略

### 9.1 前端测试

```typescript
// __tests__/components/ResumeEditor.test.tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { ResumeEditor } from '@/components/resume/ResumeEditor';

describe('ResumeEditor', () => {
  it('renders upload area', () => {
    render(<ResumeEditor />);
    expect(screen.getByText('上传简历')).toBeInTheDocument();
  });
  
  it('handles file upload', async () => {
    const onUpload = vi.fn();
    render(<ResumeEditor onUpload={onUpload} />);
    
    const file = new File(['test'], 'resume.pdf', { type: 'application/pdf' });
    const input = screen.getByLabelText('上传文件');
    
    fireEvent.change(input, { target: { files: [file] } });
    
    expect(onUpload).toHaveBeenCalledWith(file);
  });
});
```

### 9.2 后端测试

```python
# tests/test_voice_service.py
import pytest
from app.services.voice_service import VoiceService
from app.models.schemas import InterviewConfig

@pytest.fixture
def voice_service():
    return VoiceService()

@pytest.mark.asyncio
async def test_process_audio_chunk(voice_service):
    config = InterviewConfig(
        position="后端开发",
        difficulty="medium",
        language="zh"
    )
    
    # Mock音频数据
    audio_data = b"mock_audio_data"
    
    messages = []
    async for msg in voice_service.process_audio_chunk(
        session_id="test_session",
        audio_data=audio_data,
        config=config
    ):
        messages.append(msg)
    
    assert len(messages) > 0
    assert any(m["type"] == "transcript" for m in messages)

@pytest.mark.asyncio
async def test_semantic_cache_hit(voice_service):
    # 先存储一条缓存
    await voice_service.cache.store(
        "什么是RESTful API",
        {"text": "RESTful API是...", "audio": b"audio_data"}
    )
    
    # 查询相似问题
    result = await voice_service.cache.query("请解释RESTful API")
    assert result is not None
```

### 9.3 集成测试

```python
# tests/test_integration.py
import pytest
from httpx import AsyncClient
from app.main import app

@pytest.mark.asyncio
async def test_full_interview_flow():
    async with AsyncClient(app=app, base_url="http://test") as client:
        # 1. 创建会话
        response = await client.post("/api/voice/sessions", json={
            "position": "后端开发",
            "difficulty": "medium"
        })
        assert response.status_code == 200
        session_id = response.json()["id"]
        
        # 2. 上传简历
        response = await client.post("/api/resume/upload", files={
            "file": ("resume.pdf", b"mock_pdf_content", "application/pdf")
        })
        assert response.status_code == 200
        
        # 3. WebSocket语音交互
        # ... 测试WebSocket连接和消息
        
        # 4. 生成报告
        response = await client.post(f"/api/report/generate/{session_id}")
        assert response.status_code == 200
        assert "overall_score" in response.json()
```

---

## 10. 部署与运行指南

### 10.1 本地开发

```bash
# 1. 克隆项目
git clone <repo_url>
cd interview-ai

# 2. 配置环境变量
cp backend/.env.example backend/.env
# 编辑 .env 填入 DASHSCOPE_API_KEY

# 3. 启动后端
cd backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# 4. 启动前端（新终端）
cd frontend
npm install
npm run dev

# 5. 访问应用
open http://localhost:3000
```

### 10.2 Docker部署

```dockerfile
# backend/Dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

```dockerfile
# frontend/Dockerfile
FROM node:20-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules

CMD ["npm", "start"]
```

```yaml
# docker-compose.yml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "8000:8000"
    volumes:
      - ./backend/data:/app/data
    env_file:
      - ./backend/.env
    
  frontend:
    build: ./frontend
    ports:
      - "3000:3000"
    environment:
      - NEXT_PUBLIC_API_URL=http://backend:8000
    depends_on:
      - backend
```

### 10.3 生产环境检查清单

- [ ] 配置HTTPS证书
- [ ] 设置CORS白名单
- [ ] 配置日志收集
- [ ] 设置监控告警
- [ ] 配置自动备份
- [ ] 优化ChromaDB索引
- [ ] 配置CDN加速静态资源
- [ ] 设置API限流

---

## 11. 开发任务分解

### Week 1：基础架构
- [ ] 初始化前后端项目
- [ ] 配置阿里百炼API
- [ ] 实现简历上传功能
- [ ] 实现AI简历优化
- [ ] Markdown渲染与PDF导出

### Week 2：RAG核心
- [ ] 实现PDF解析与分块
- [ ] 集成Embedding API
- [ ] 搭建ChromaDB
- [ ] 实现RAG问答API
- [ ] 前端问答界面

### Week 3：语音面试
- [ ] 集成VAD检测
- [ ] 实现WebSocket通信
- [ ] 集成ASR服务
- [ ] 实现语义缓存
- [ ] 集成TTS服务
- [ ] 音频播放队列

### Week 4：整合优化
- [ ] 生成评估报告
- [ ] UI美化
- [ ] 录制演示视频
- [ ] Bug修复与优化

---

## 12. 注意事项与最佳实践

### 12.1 性能优化
- 音频传输使用二进制协议，减少JSON解析开销
- ChromaDB索引使用HNSW算法，平衡检索速度与准确率
- 前端音频播放使用Web Audio API，实现无缝队列

### 12.2 成本控制
- 语义缓存阈值设为0.92，平衡命中率与准确性
- 默认使用qwen-plus，仅深度追问时升级qwen-max
- Edge TTS完全免费，替代付费TTS服务

### 12.3 错误处理
- WebSocket断线自动重连
- API调用失败有降级方案
- 音频播放错误自动跳过

### 12.4 安全考虑
- API Key存储在环境变量
- WebSocket连接验证来源
- 上传文件类型检查
- 输入内容长度限制
