# 全栈 RAG + 实时语音面试系统 落地方案与排期

## 一、 核心技术栈选型
*(兼顾前沿技术学习与 1 个月极速交付)*

- **前端框架**：Next.js (App Router) + TypeScript
- **UI 组件库**：Tailwind CSS + shadcn/ui (极速构建专业 SaaS 级界面)
- **后端框架**：Python FastAPI (专门处理 RAG 链路、WebSocket 音频流转发，生态最完善)
- **AI 引擎 (阿里百炼 DashScope)**：
  - **大脑 (LLM)**：主力 `qwen-plus` (性价比之王，成本仅 qwen-max 的 ~1/10，面试官角色完全够用)；仅「深度技术追问」时按需升级 `qwen-max`
  - **长文本处理**：`qwen-long` (用于一次性读取并解析长篇简历或 JD)
  - **耳朵 (ASR)**：`paraformer-realtime-v2` (流式，仅作高质量/可选模式) / **默认 `SenseVoice` 非流式** (前端 VAD 切片后整句识别，单价更低、静音不计费)
  - **嘴巴 (TTS)**：**默认 Edge TTS (`edge-tts`，免费、中文质量好)**；`cosyvoice-v1` / `sambert-zhichu-v1` 仅作「高质量模式」可选项
  - **记忆 (Embedding)**：`text-embedding-v3` (业界顶级的向量化模型，同时复用作语义缓存索引)
- **语音活动检测 (VAD)**：`@ricky0123/vad-web` (纯前端、免费、免部署，自动检测说话起止，替代「按住麦克风」)
- **向量数据库**：ChromaDB (纯 Python 库，`pip install` 即可运行，无需额外部署服务器，最适合速成)

---

## 二、 系统四大核心模块

### 模块 A：智能简历工坊 (Smart Resume Builder)
- **功能**：支持上传 PDF 简历或粘贴 GitHub 个人主页链接/旧简历文本。
- **AI 动作**：调用 `qwen-long`，基于 STAR 法则（情境、任务、行动、结果）自动提取、润色项目经验，突出技术难点和业务价值。
- **成果展示**：前端实时渲染 Markdown 简历，并提供“一键导出 PDF”功能。

### 模块 B：RAG 赋能的八股文智能题库 (核心差异化)
- **功能**：用户/管理员可上传本地技术文档（如《Java并发编程实战.pdf》、面经合集）。
- **工作流 (ETL)**：
  1. **Extract**：后端使用 `pypdf` 解析 PDF 文本。
  2. **Transform**：使用 LangChain 的 `RecursiveCharacterTextSplitter` 将长文档切分成 500 Token 的 Chunk，并保留 Overlap 保持上下文连贯。
  3. **Load**：调用阿里百炼 `text-embedding-v3` API 将文本块转化为向量，存入本地 ChromaDB。
  4. **Retrieve & Generate**：用户提问时，先检索 Top-3 最相关的文档片段，将其作为 Context 连同问题发给 `qwen-max`，生成精准且带**原文溯源**的答案。

### 模块 C：实时语音模拟面试 (王炸亮点 · 降本版)
- **功能**：用户选择目标岗位，系统加载其简历作为 Context，点击"开始面试"。
- **🆕 v2.2 设计升级：LLM 实时生成问题（取代静态题库）**
  - **不是从题库取固定题**，而是由 `qwen-max` 担任面试官，根据候选人简历 + 岗位 + 难度 + 对话历史，**实时生成下一题**。
  - 简历中的项目/技术点会被自动提取并深挖 1-2 轮（例如"你提到在 XX 公司做过 YY，请讲讲具体怎么做的"）。
  - 常规追问 2-3 个核心技能点，偶尔穿插综合题。
  - 总共 6 道题左右，LLM 决定何时收尾。
  - **新服务**：`backend/app/services/interview_service.py`（详见 §6.2）。
  - **新端点**：`/api/voice/interview/{start,respond,end}`。
  - **题库降级为兜底**：当 LLM 调用失败（限流/网络）时，回退到 `rag_service.get_questions`（带 position/skills 过滤）拉 1 道通用题保底。
- **🎯 降本核心思路**：实时性 ≠ 全程流式。用「前端 VAD 自动切片 + 非流式整句识别 + 语义缓存 + 模型降级」替代「全程流式」，**单次面试成本可降至原方案的 1/10~1/20**，体验反而更自然（自动断句，无需点按）。
- **🆕 v2.3 本地 ASR (FunASR + SenseVoiceSmall)**：
  - **完全免费、零 API 成本** — 摆脱对 DashScope ASR 的依赖
  - 前端 `AudioContext + ScriptProcessor` 采 16kHz/16bit/mono PCM 裸流 → 后端 `FunASR SenseVoiceSmall`（~234MB，中文 AISHELL 训练）转写
  - 模型加载一次（`AutoModel`），常驻内存，预温后单次转写 <0.5s
  - **中文 CER 4-6%** 远高于 Whisper tiny（~22%），对技术术语友好
  - 内置 VAD + 语言 ID + 情感 + 音频事件检测
  - **trade-off**: 丢实时性 — 用户说完整段后才能看到文字（按下 mic → 说 → 松手 → "说完了" → 等 <0.5s 出文字）
- **AI 动作 (VAD 切片 + 按需调用)**：
  1. 前端用 `vad-web` 实时检测说话起止，**只把含人声的音频片段**通过 WebSocket 发给后端（静音不上传 = 不计费）。
  2. 后端对每个语音片段调用 **`FunASR SenseVoiceSmall` 本地 ASR** 整句转写（免费，CER 4-6%，内置 VAD）。🆕 v2.2 起，前端用 `AudioContext + ScriptProcessor` 采 16kHz/16bit 单声道 PCM 裸流替代 WebM/Opus，避免格式兼容问题。
  3. 转写文本送 `interview_service.process_response()`，LLM 评分 + 出下一题：
     - 解析 LLM 输出的 JSON（score, feedback, next_question, next_question_type）。
     - 评分：基于简历 + 候选人回答的完整上下文。
     - 下一题：可以是"对刚才项目深挖"、"转向另一技能点"、"综合场景题"，或 `[INTERVIEW_COMPLETE]`。
  4. 将 LLM 生成的下一题文本送 **Edge TTS** 合成音频（免费）。
  5. 后端通过 WebSocket / HTTP 推回前端，`Web Audio API` / `<audio>` 元素播放。
- **交互模式**：**VAD 自动断句的半双工**（说完一句自动停顿→自动触发下一轮），替代原「点击麦克风开始/结束」对讲机模式，更自然、Demo 更好看。
- **模型分级 (省着花)**：常规对话走 `qwen-plus`；**v2.2 起，面试生成 / 评分 / 追问 统一用 `qwen-max` 以获得更好的指令遵循**；仅在简历内容很长 (> 3k 字) 时升级 `qwen-long`。
- **成本对比（单次面试，量级估算）**：

  | 环节 | 原方案 | 降本版 (v2.2) | 节省 |
  |---|---|---|---|
  | LLM 出题+评分 | 静态题库 + qwen-plus 评分 | qwen-max 实时生成+评分 | 持平（题库构建成本→LLM 推理成本） |
  | ASR | paraformer 流式（含静音计时） | FunASR SenseVoiceSmall 本地 + VAD 去静音 | 100%（免费） |
  | TTS | cosyvoice 按字符 | Edge TTS 免费 | 100% |

### 模块 D：智能评估与学习闭环
- **功能**：面试结束后，AI 综合历史对话记录，生成结构化的《面试评估报告》。
- **成果展示**：前端使用 ECharts 或 shadcn 组件渲染多维评分雷达图（技术深度、表达逻辑等），并针对薄弱点，自动从 RAG 知识库中推荐复习材料（如：“建议复习《RabbitMQ核心原理.pdf》第 15 页”）。

---

## 三、 1 个月极限开发排期表 (严格执行)

### 📅 Week 1：搭架子，通 API (保底工程)
- [ ] 初始化 Next.js 前端和 FastAPI 后端项目。
- [ ] 在阿里百炼控制台开通服务，获取并配置 API Key。
- [ ] 完成 **模块 A**：实现简历文本上传，调用 `qwen-max` 进行 STAR 法则重写，并在前端成功展示 Markdown 渲染结果。
- **本周目标**：确保即使后续模块延期，也有一个具备基础 AI 功能的完整系统保底。

### 📅 Week 2：攻克 RAG 核心链路 (学到真本事)
- [ ] 完成 **模块 B**：编写 Python 脚本，使用 LangChain 实现 PDF 解析、文本分块、调用百炼 Embedding，并存入本地 ChromaDB。
- [ ] 实现基于向量检索的 RAG 问答 API。
- [ ] 前端实现带“引用溯源”高亮显示的问答界面。
- **本周目标**：跑通完整的 RAG (检索增强生成) 链路，理解 Embedding 和向量检索原理。

### 📅 Week 3：死磕实时语音面试 (核心亮点 · 降本版)
- [ ] **前端**：集成 `@ricky0123/vad-web`，实现 VAD 自动检测说话起止，仅上传人声片段到 WebSocket（替代按住麦克风）。
- [ ] **后端**：编写 FastAPI WebSocket 路由，串联 `FunASR SenseVoiceSmall(本地 ASR)` → `语义缓存查询` → `qwen-plus(LLM)` → `Edge TTS` 的按需处理链路。
- [ ] **缓存层**：用 ChromaDB 落地语义缓存（相似度阈值 0.92），命中直接回放音频，跳过 LLM/TTS。
- [ ] **模型分级**：实现「深度追问」关键词规则，命中时升级 `qwen-max`。
- [ ] **前端**：使用 `Web Audio API` 实现接收到的音频流的无缝队列播放，消除机械卡顿感。
- **本周目标**：实现对着电脑说话，能听到 AI 语音回复的完整闭环（哪怕界面暂时简陋），且单次成本降至原方案 1/10 以下。

### 📅 Week 4：系统整合、打磨与答辩准备
- [ ] 将语音模块与简历数据、RAG 知识库彻底打通，形成业务闭环。
- [ ] 美化 UI：统一配色，增加 Loading 动画、打字机输出效果。
- [ ] **重中之重**：录制 3 分钟的高清演示视频（包含：上传简历 -> RAG 问答 -> 实时语音面试 -> 生成报告的全流程）。
- **本周目标**：修复边界 Bug，准备好完美的答辩演示视频（作为现场网络或设备翻车时的终极备用方案）。