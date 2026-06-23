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
- VAD自动断句，自然交互
- 语义缓存降低成本
- 实时语音对话

### 评估报告
- 多维评分雷达图
- 针对性学习推荐
- 问答详情分析

## 技术栈

- 前端: Next.js + TypeScript + Tailwind CSS
- 后端: Python FastAPI
- AI: 阿里百炼 DashScope (需配置API Key)

## 配置

编辑 `backend/.env` 填入API Key:

```
DASHSCOPE_API_KEY=your_api_key_here
```
