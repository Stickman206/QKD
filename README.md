# Interview AI

RAG + 实时语音面试系统

## 快速开始

### 1. 启动后端

```bash
cd backend

# 创建虚拟环境
python -m venv venv

# 激活虚拟环境
# Windows
venv\Scripts\activate
# Linux/Mac
source venv/bin/activate

# 安装依赖
pip install -r requirements.txt

# 启动服务
uvicorn app.main:app --reload --port 8000
```

### 2. 启动前端

```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

### 3. 访问应用

- 前端: http://localhost:3000
- 后端API: http://localhost:8000
- API文档: http://localhost:8000/docs

## 功能模块

### 简历工坊
- **AI对话生成**: 通过自然对话收集信息，AI动态生成问题
- **简历优化**: 上传现有简历，AI使用STAR法则优化
- **用户画像**: 自动创建用户画像，保存到RAG知识库
- **历史对话**: 查看和继续之前的简历生成对话
- **导出功能**: 支持导出 Markdown 和 PDF 格式

### RAG题库
- 上传技术文档构建知识库
- 向量化检索，精准问答
- 答案带原文溯源

### 语音面试
- **LLM 实时生成问题**：基于候选人简历 + 岗位 + 难度，LLM 动态出题（不再从静态题库取）
- **简历个性化追问**：从用户简历项目经历中提取亮点，深挖 1-2 轮
- **追问/换题由 LLM 决定**：每轮回答后 LLM 评分并决定是追问细节、转向新技能、还是收尾
- **本地 ASR (FunASR + SenseVoiceSmall)**：用浏览器 AudioContext 采 16kHz/16bit/mono PCM → 后端 FunASR SenseVoiceSmall 转写，中文词错率（CER）仅 4-6%，内置 VAD 自动检测人声起止
- Edge TTS 高质量合成语音（zh-CN-XiaoxiaoNeural）
- 题库仅作 LLM 失败时的兜底

### 评估报告
- 多维评分雷达图
- 针对性学习推荐
- 问答详情分析

## 技术栈

- 前端: Next.js + TypeScript + Tailwind CSS
- 后端: Python FastAPI
- AI: 阿里百炼 DashScope (需配置API Key) / OpenRouter 备用 LLM

## 配置

编辑 `backend/.env` 填入API Key:

```
DASHSCOPE_API_KEY=your_dashscope_api_key_here
OPENROUTER_API_KEY=your_openrouter_api_key_here
```
