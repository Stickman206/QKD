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

- **简历工坊**: 上传简历，AI优化
- **RAG题库**: 文档知识库问答
- **语音面试**: 实时语音交互
- **评估报告**: 多维评分分析

## 技术栈

- 前端: Next.js + TypeScript + Tailwind CSS
- 后端: Python FastAPI
- AI: 阿里百炼 DashScope (需配置API Key)

## 配置

编辑 `backend/.env` 填入API Key:

```
DASHSCOPE_API_KEY=your_api_key_here
```
