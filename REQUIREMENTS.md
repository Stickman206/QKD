# Interview AI - 需求文档

## 一、项目概述

Interview AI 是一个基于 RAG 技术的智能面试系统，通过 AI 对话帮助用户生成简历、匹配题库、进行针对性面试。

---

## 二、功能模块需求

### 2.1 简历工坊（需优化）

#### 问题描述
1. **UI混乱**：当前聊天界面布局不清晰，消息展示混乱
2. **无法提交项目**：用户不能提交自己的 GitHub 项目或本地项目

#### 需求改进

##### 2.1.1 UI优化
- **聊天界面重新设计**
  - 消息气泡样式优化，区分用户和AI消息
  - 添加消息时间戳
  - 优化滚动体验
  - 添加"正在输入"动画
  - 简历预览区域独立展示

- **布局优化**
  - 左侧：聊天对话区（70%）
  - 右侧：简历实时预览区（30%）
  - 底部：输入区域固定

##### 2.1.2 项目提交功能
- **GitHub项目导入**
  - 输入 GitHub 用户名或仓库 URL
  - 自动获取仓库列表
  - 选择要添加到简历的项目
  - 自动提取项目描述、技术栈、Stars等信息

- **本地项目提交**
  - 项目名称
  - 项目描述
  - 技术栈（多选标签）
  - 个人角色
  - 主要成果
  - 项目链接（可选）

- **项目展示**
  - 项目卡片展示
  - 支持编辑和删除
  - 拖拽排序

#### 对话流程优化

```
开始 → 选择岗位 → 基本信息收集 → 技能收集 → 项目收集 → 生成简历
                              ↓
                    ┌─────────────────┐
                    │  项目来源选择：  │
                    │  1. GitHub仓库  │
                    │  2. 本地项目    │
                    │  3. 手动输入    │
                    └─────────────────┘
```

---

### 2.2 RAG智能题库（需重构）

#### 问题描述
当前设计是用户上传题目文档到RAG，这是错误的。

#### 正确设计

**核心思路**：用户上传的是**简历和目标岗位信息**，系统根据这些信息**匹配**内置题库。

#### 数据流

```
用户简历 + 目标岗位 → RAG知识库 → 匹配相关题目 → 生成练习集
        ↓
    岗位要求分析
        ↓
    技能匹配
        ↓
    题目推荐
```

#### 功能需求

##### 2.2.1 用户信息上传
- **简历信息**
  - 基本信息（姓名、学历、经验）
  - 技能列表
  - 项目经验
  - 工作经历

- **目标岗位**
  - 岗位类型（前端/后端/全栈/AI）
  - 岗位级别（初级/中级/高级）
  - 目标公司（可选）

##### 2.2.2 题库匹配逻辑
- **技能匹配**
  - 用户技能 → 相关技术题目
  - 岗位要求 → 岗位专项题目
  - 项目经验 → 项目相关题目

- **难度匹配**
  - 初级岗位 → 基础题为主
  - 中级岗位 → 进阶题为主
  - 高级岗位 → 深度题为主

##### 2.2.3 题目类型
- **八股文**
  - 技术概念题
  - 原理分析题
  - 对比分析题

- **编程题**
  - 算法题
  - 设计题
  - 场景题

- **项目题**
  - 项目设计
  - 技术选型
  - 难点攻克

##### 2.2.4 题目展示
- **练习模式**
  - 按技能分类
  - 按难度分类
  - 按岗位分类

- **答题界面**
  - 题目展示
  - 答案输入
  - AI评分
  - 参考答案

---

### 2.3 语音面试（需增强）

#### 需求描述
根据用户的简历和RAG知识库，进行**针对性**的语音面试。

#### 面试流程

```
用户信息 → RAG分析 → 生成面试题 → 语音问答 → 评分反馈
    ↓
岗位分析
    ↓
技能评估
    ↓
题目生成
```

#### 功能需求

##### 2.3.1 面试准备
- **选择面试类型**
  - 技术面试（按技能）
  - 项目面试（按项目经验）
  - 综合面试（全面评估）

- **难度设置**
  - 初级（基础概念）
  - 中级（深入原理）
  - 高级（架构设计）

##### 2.3.2 面试过程
- **题目生成**
  - 根据用户简历生成
  - 根据目标岗位生成
  - 根据技能匹配生成

- **语音交互**
  - AI提问
  - 用户回答
  - AI追问
  - AI评分

- **实时反馈**
  - 回答评分
  - 改进建议
  - 知识点提示

##### 2.3.3 面试报告
- **评分维度**
  - 技术深度
  - 表达能力
  - 逻辑思维
  - 问题解决

- **改进建议**
  - 薄弱技能
  - 推荐学习资源
  - 练习题目

---

## 三、数据模型设计

### 3.1 用户画像

```typescript
interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  education: string;
  experience_years: number;
  target_position: Position;
  target_level: Level;
  skills: Skill[];
  projects: Project[];
  created_at: Date;
  updated_at: Date;
}
```

### 3.2 技能

```typescript
interface Skill {
  name: string;
  level: "beginner" | "intermediate" | "advanced";
  years: number;
}
```

### 3.3 项目

```typescript
interface Project {
  name: string;
  description: string;
  tech_stack: string[];
  role: string;
  achievements: string[];
  github_url?: string;
  demo_url?: string;
}
```

### 3.4 题目

```typescript
interface Question {
  id: string;
  type: "concept" | "coding" | "project" | "scenario";
  category: string;  // 技能类别
  difficulty: "easy" | "medium" | "hard";
  title: string;
  content: string;
  answer: string;
  tags: string[];
  position: Position[];  // 适用岗位
}
```

### 3.5 面试会话

```typescript
interface InterviewSession {
  id: string;
  user_id: string;
  type: "technical" | "project" | "comprehensive";
  position: Position;
  difficulty: Difficulty;
  questions: InterviewQuestion[];
  score: number;
  feedback: string;
  started_at: Date;
  ended_at: Date;
}
```

---

## 四、API设计

### 4.1 简历模块

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/resume/generate/start` | 开始对话生成 |
| POST | `/api/resume/generate/chat` | 发送消息 |
| GET | `/api/resume/generate/sessions` | 历史会话列表 |
| POST | `/api/resume/projects/github` | 导入GitHub项目 |
| POST | `/api/resume/projects/local` | 添加本地项目 |
| GET | `/api/resume/projects` | 获取项目列表 |
| POST | `/api/resume/export/pdf` | 导出PDF |

### 4.2 题库模块

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/qa/match` | 根据用户信息匹配题目 |
| GET | `/api/qa/categories` | 获取题目分类 |
| GET | `/api/qa/questions` | 获取题目列表 |
| POST | `/api/qa/answer` | 提交答案并评分 |
| GET | `/api/qa/recommend` | 获取推荐题目 |

### 4.3 面试模块

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | `/api/interview/start` | 开始面试 |
| POST | `/api/interview/answer` | 提交答案 |
| GET | `/api/interview/questions` | 获取面试题 |
| GET | `/api/interview/report` | 获取面试报告 |
| WS | `/api/interview/ws` | WebSocket语音面试 |

---

## 五、页面设计

### 5.1 简历工坊页面

```
┌─────────────────────────────────────────────────────────────┐
│  简历工坊                                      [历史对话]   │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  │
│  │                         │  │                         │  │
│  │      聊天对话区         │  │     简历实时预览        │  │
│  │                         │  │                         │  │
│  │  AI: 你好！请告诉我    │  │  # 张三                 │  │
│  │      你的姓名？        │  │                         │  │
│  │                         │  │  ## 基本信息            │  │
│  │  用户: 我叫张三        │  │  - 邮箱: ...            │  │
│  │                         │  │                         │  │
│  │  AI: 很好！请告诉      │  │  ## 专业技能            │  │
│  │      我你的技能...     │  │  - Python               │  │
│  │                         │  │  - FastAPI              │  │
│  ├─────────────────────────┤  │                         │  │
│  │ [输入框]           [发送]│  │  ## 项目经验            │  │
│  └─────────────────────────┘  │  ...                    │  │
│                               └─────────────────────────┘  │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  项目提交区                                          │   │
│  │  [GitHub导入]  [添加本地项目]                        │   │
│  │                                                     │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐               │   │
│  │  │项目1    │ │项目2    │ │项目3    │               │   │
│  │  │Python   │ │React    │ │Docker   │               │   │
│  │  └─────────┘ └─────────┘ └─────────┘               │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 5.2 题库页面

```
┌─────────────────────────────────────────────────────────────┐
│  智能题库                                                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  用户信息卡片                                        │   │
│  │  姓名: 张三 | 岗位: 后端开发 | 经验: 3年            │   │
│  │  技能: Python, FastAPI, Redis, MySQL                 │   │
│  │  [更新简历] [选择岗位]                                │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  推荐题目                                            │   │
│  │                                                     │   │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │   │
│  │  │Python   │ │FastAPI  │ │Redis    │ │MySQL    │   │   │
│  │  │基础     │ │进阶     │ │高级     │ │基础     │   │   │
│  │  │10题     │ │8题      │ │5题      │ │12题     │   │   │
│  │  └─────────┘ └─────────┘ └─────────┘ └─────────┘   │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  练习模式                                            │   │
│  │  [按技能] [按难度] [按岗位] [随机练习]                │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

### 5.3 面试页面

```
┌─────────────────────────────────────────────────────────────┐
│  语音面试                                                    │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  面试准备                                            │   │
│  │                                                     │   │
│  │  面试类型: [技术面试] [项目面试] [综合面试]          │   │
│  │  难度: [初级] [中级] [高级]                          │   │
│  │                                                     │   │
│  │  [开始面试]                                          │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  面试对话区                                          │   │
│  │                                                     │   │
│  │  AI: 请介绍一下你使用Redis的场景？                   │   │
│  │                                                     │   │
│  │  用户: (语音转文字) 我在项目中使用Redis作为缓存...   │   │
│  │                                                     │   │
│  │  AI: 很好！那Redis的持久化机制你了解吗？             │   │
│  │                                                     │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  [🎤 按住说话]                          [结束面试]  │   │
│  └─────────────────────────────────────────────────────┘   │
│                                                             │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  实时评分                                            │   │
│  │  技术深度: ████████░░ 80%                           │   │
│  │  表达能力: ██████░░░░ 60%                           │   │
│  │  逻辑思维: ███████░░░ 70%                           │   │
│  └─────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

---

## 六、技术实现要点

### 6.1 RAG知识库设计

#### 内置题库结构
```
knowledge_base/
├── python/
│   ├── basics.md
│   ├── advanced.md
│   └── interview_questions.md
├── java/
│   ├── basics.md
│   └── ...
├── frontend/
│   ├── react.md
│   ├── vue.md
│   └── ...
├── backend/
│   ├── database.md
│   ├── cache.md
│   └── ...
└── system_design/
    ├── distributed.md
    └── ...
```

#### 匹配算法
1. **用户技能提取**：从简历中提取技能关键词
2. **岗位要求分析**：分析目标岗位的技术要求
3. **题目匹配**：根据技能和岗位匹配相关题目
4. **难度调整**：根据用户经验调整题目难度

### 6.2 面试题目生成

```python
async def generate_interview_questions(
    user_profile: UserProfile,
    interview_type: str,
    difficulty: str,
    count: int = 10
) -> List[Question]:
    """根据用户信息生成面试题目"""
    
    # 1. 提取用户技能
    skills = user_profile.skills
    
    # 2. 分析岗位要求
    position_requirements = get_position_requirements(user_profile.target_position)
    
    # 3. 从RAG检索相关题目
    questions = []
    for skill in skills:
        skill_questions = await rag_service.query(
            f"{skill.name} {interview_type} interview questions"
        )
        questions.extend(skill_questions)
    
    # 4. 筛选和排序
    filtered_questions = filter_by_difficulty(questions, difficulty)
    selected_questions = select_questions(filtered_questions, count)
    
    return selected_questions
```

### 6.3 语音面试流程

```python
async def conduct_interview(session_id: str, audio_data: bytes):
    """进行语音面试"""
    
    # 1. 语音转文字
    transcript = await asr_service.transcribe(audio_data)
    
    # 2. 获取当前问题
    current_question = get_current_question(session_id)
    
    # 3. 评估答案
    evaluation = await evaluate_answer(
        question=current_question,
        answer=transcript,
        user_profile=get_user_profile(session_id)
    )
    
    # 4. 生成追问或下一题
    if evaluation.need_followup:
        response = generate_followup_question(evaluation)
    else:
        response = generate_next_question(session_id)
    
    # 5. 语音合成
    audio = await tts_service.synthesize(response)
    
    return {
        "transcript": transcript,
        "evaluation": evaluation,
        "response": response,
        "audio": audio
    }
```

---

## 七、开发计划

### Phase 1：简历工坊优化（1周）
- [ ] UI重新设计
- [ ] 项目提交功能
- [ ] GitHub项目导入
- [ ] 简历实时预览

### Phase 2：题库重构（1周）
- [ ] 内置题库建设
- [ ] 用户信息匹配
- [ ] 题目推荐算法
- [ ] 练习模式

### Phase 3：面试增强（1周）
- [ ] 面试题生成
- [ ] 语音面试优化
- [ ] 实时评分
- [ ] 面试报告

### Phase 4：整合测试（1周）
- [ ] 功能联调
- [ ] 性能优化
- [ ] 用户测试
- [ ] Bug修复

---

## 八、验收标准

### 8.1 简历工坊
- ✅ UI清晰，无混乱
- ✅ 支持GitHub项目导入
- ✅ 支持本地项目提交
- ✅ 简历实时预览
- ✅ 导出PDF/MD功能

### 8.2 题库
- ✅ 根据用户简历匹配题目
- ✅ 根据目标岗位推荐题目
- ✅ 支持多种练习模式
- ✅ 答案评分功能

### 8.3 面试
- ✅ 根据简历生成面试题
- ✅ 语音交互流畅
- ✅ 实时评分反馈
- ✅ 面试报告生成

---

*文档版本：v1.0*
*更新日期：2024-01-15*
