"""Resume service - handles resume processing, generation, and RAG integration."""

import uuid
from datetime import datetime

from ..models.schemas import (
    ResumeOptimizeRequest,
    ResumeOptimizeResponse,
    ResumeSuggestion,
    Position,
)
from .user_service import user_service
from .rag_service import rag_service


class ResumeService:
    """Service for resume operations."""
    
    def __init__(self):
        self._storage: dict[str, dict] = {}
        self._generation_sessions: dict[str, dict] = {}
    
    async def upload(self, content: str, filename: str) -> dict:
        """Upload and store resume content."""
        resume_id = str(uuid.uuid4())[:8]
        self._storage[resume_id] = {
            "id": resume_id,
            "filename": filename,
            "content": content,
            "created_at": datetime.now(),
        }
        return self._storage[resume_id]
    
    async def start_generation(self, target_position: Position) -> dict:
        """Start a resume generation session with Q&A flow."""
        session_id = str(uuid.uuid4())[:8]
        
        # Define questions based on target position
        questions = self._get_questions_for_position(target_position)
        
        self._generation_sessions[session_id] = {
            "id": session_id,
            "target_position": target_position,
            "questions": questions,
            "current_step": 0,
            "answers": {},
            "user_profile_id": None,
            "github_url": None,
            "projects": [],
            "status": "in_progress",
            "created_at": datetime.now(),
        }
        
        return {
            "session_id": session_id,
            "total_steps": len(questions),
            "current_step": 0,
            "current_question": questions[0],
        }
    
    async def get_generation_status(self, session_id: str) -> dict | None:
        """Get generation session status."""
        session = self._generation_sessions.get(session_id)
        if not session:
            return None
        
        if session["status"] == "completed":
            return {
                "session_id": session_id,
                "status": "completed",
                "current_step": session["current_step"],
                "total_steps": len(session["questions"]),
                "resume": session.get("resume"),
                "user_profile_id": session.get("user_profile_id"),
            }
        
        return {
            "session_id": session_id,
            "status": "in_progress",
            "current_step": session["current_step"],
            "total_steps": len(session["questions"]),
            "current_question": session["questions"][session["current_step"]],
        }
    
    async def answer_question(self, session_id: str, answer: str) -> dict:
        """Answer a question in the generation flow."""
        session = self._generation_sessions.get(session_id)
        if not session:
            return {"error": "Session not found"}
        
        current_step = session["current_step"]
        questions = session["questions"]
        current_question = questions[current_step]
        
        # Save answer
        session["answers"][current_question["key"]] = answer
        
        # Special handling for project_source
        if current_question["key"] == "project_source":
            if answer == "GitHub仓库":
                return {
                    "status": "need_github",
                    "message": "请提供GitHub仓库URL",
                }
            elif answer == "本地项目描述":
                return {
                    "status": "need_project_info",
                    "message": "请描述您的项目信息",
                }
        
        # Move to next step
        session["current_step"] += 1
        
        if session["current_step"] >= len(questions):
            # All questions answered, generate resume
            session["status"] = "completed"
            result = await self._generate_resume_and_profile(session)
            return result
        else:
            # Return next question
            return {
                "status": "in_progress",
                "current_step": session["current_step"],
                "total_steps": len(questions),
                "current_question": questions[session["current_step"]],
            }
    
    async def set_github_url(self, session_id: str, github_url: str) -> dict:
        """Set GitHub URL for project analysis."""
        session = self._generation_sessions.get(session_id)
        if not session:
            return {"error": "Session not found"}
        
        session["github_url"] = github_url
        session["answers"]["github_url"] = github_url
        
        # Mock: analyze GitHub repos
        projects = self._mock_analyze_github(github_url)
        session["projects"] = projects
        
        return {
            "status": "success",
            "projects": projects,
            "message": f"找到 {len(projects)} 个项目，请选择要添加到简历的项目",
        }
    
    async def add_project_from_github(self, session_id: str, project_name: str) -> dict:
        """Add a GitHub project to the session."""
        session = self._generation_sessions.get(session_id)
        if not session:
            return {"error": "Session not found"}
        
        # Find project in analyzed list
        project = next(
            (p for p in session["projects"] if p["name"] == project_name),
            None
        )
        
        if not project:
            return {"error": "Project not found"}
        
        # Add to answers
        if "selected_projects" not in session["answers"]:
            session["answers"]["selected_projects"] = []
        
        session["answers"]["selected_projects"].append(project)
        
        return {
            "status": "success",
            "message": f"已添加项目：{project_name}",
            "selected_projects": session["answers"]["selected_projects"],
        }
    
    async def set_local_project(self, session_id: str, project_info: dict) -> dict:
        """Set local project information."""
        session = self._generation_sessions.get(session_id)
        if not session:
            return {"error": "Session not found"}
        
        session["answers"]["local_project"] = project_info
        
        return {
            "status": "success",
            "message": "项目信息已记录",
        }
    
    async def optimize(self, request: ResumeOptimizeRequest) -> ResumeOptimizeResponse:
        """Optimize resume using AI (mock implementation)."""
        resume_id = str(uuid.uuid4())[:8]
        
        # Mock optimization - in production, call qwen-max
        optimized = self._mock_optimize(request.content, request.target_position)
        
        suggestions = [
            ResumeSuggestion(
                "项目经验",
                "负责用户系统开发",
                "主导用户系统架构设计与开发，支撑日均10万+活跃用户",
                "使用STAR法则，突出成果量化"
            ),
            ResumeSuggestion(
                "技术栈",
                "熟悉Redis",
                "深入理解Redis持久化机制与缓存策略，优化查询性能提升40%",
                "展示深度理解与实际成果"
            ),
        ]
        
        return ResumeOptimizeResponse(
            id=resume_id,
            original=request.content,
            optimized=optimized,
            suggestions=suggestions,
        )
    
    async def get(self, resume_id: str) -> dict | None:
        """Get resume by ID."""
        return self._storage.get(resume_id)
    
    def _get_questions_for_position(self, position: Position) -> list[dict]:
        """Get Q&A questions based on target position."""
        base_questions = [
            {
                "key": "name",
                "question": "请告诉我你的姓名",
                "type": "text",
                "placeholder": "例如：张三",
            },
            {
                "key": "email",
                "question": "你的邮箱地址是？",
                "type": "text",
                "placeholder": "例如：zhangsan@example.com",
            },
            {
                "key": "phone",
                "question": "你的手机号码是？",
                "type": "text",
                "placeholder": "例如：13800138000",
            },
            {
                "key": "education",
                "question": "请告诉我你的学历和毕业院校",
                "type": "text",
                "placeholder": "例如：本科/北京大学/计算机科学与技术",
            },
            {
                "key": "experience_years",
                "question": "你有多少年工作经验？",
                "type": "select",
                "options": ["应届生", "1-3年", "3-5年", "5-10年", "10年以上"],
            },
            {
                "key": "project_source",
                "question": "请选择项目来源",
                "type": "select",
                "options": ["GitHub仓库", "本地项目描述", "手动输入"],
            },
            {
                "key": "skills",
                "question": f"请列出你掌握的{self._get_position_skills(position)}相关技术栈",
                "type": "textarea",
                "placeholder": self._get_skills_placeholder(position),
            },
            {
                "key": "project_description",
                "question": "请描述一个你参与的核心项目",
                "type": "textarea",
                "placeholder": "请描述项目背景、你的角色、使用的技术、取得的成果...",
            },
            {
                "key": "highlights",
                "question": "你认为自己最大的亮点是什么？",
                "type": "textarea",
                "placeholder": "例如：性能优化专家、高并发系统设计、开源贡献...",
            },
        ]
        
        return base_questions
    
    def _get_position_skills(self, position: Position) -> str:
        """Get skill keywords for position."""
        skills_map = {
            Position.FRONTEND: "前端",
            Position.BACKEND: "后端",
            Position.FULLSTACK: "全栈",
            Position.AI: "AI/机器学习",
        }
        return skills_map.get(position, "技术")
    
    def _get_skills_placeholder(self, position: Position) -> str:
        """Get skills placeholder based on position."""
        placeholders = {
            Position.FRONTEND: "例如：React, Vue, TypeScript, Next.js, Tailwind CSS...",
            Position.BACKEND: "例如：Python, Java, Go, Redis, MySQL, Docker, K8s...",
            Position.FULLSTACK: "例如：React, Node.js, Python, PostgreSQL, AWS...",
            Position.AI: "例如：Python, PyTorch, TensorFlow, Transformer, LLM...",
        }
        return placeholders.get(position, "请列出你的技术栈")
    
    def _mock_analyze_github(self, github_url: str) -> list[dict]:
        """Mock GitHub project analysis."""
        return [
            {
                "name": "awesome-project",
                "description": "A full-stack web application with React and Node.js",
                "language": "TypeScript",
                "stars": 42,
                "topics": ["react", "nodejs", "postgresql"],
            },
            {
                "name": "ml-toolkit",
                "description": "Machine learning utilities and tools",
                "language": "Python",
                "stars": 15,
                "topics": ["machine-learning", "data-science"],
            },
            {
                "name": "api-gateway",
                "description": "High-performance API gateway service",
                "language": "Go",
                "stars": 28,
                "topics": ["microservices", "api", "gateway"],
            },
        ]
    
    async def _generate_resume_and_profile(self, session: dict) -> dict:
        """Generate resume and create user profile."""
        answers = session["answers"]
        position = session["target_position"]
        
        # Parse skills
        skills_text = answers.get("skills", "")
        skills = [s.strip() for s in skills_text.split(",") if s.strip()]
        
        # Create user profile
        from ..models.schemas import UserProfileCreate
        
        profile_data = UserProfileCreate(
            name=answers.get("name", ""),
            email=answers.get("email"),
            phone=answers.get("phone"),
            education=answers.get("education"),
            target_position=position,
            experience_years=answers.get("experience_years"),
            skills=skills,
            github_url=answers.get("github_url"),
            highlights=answers.get("highlights"),
        )
        
        profile = await user_service.create_profile(profile_data)
        session["user_profile_id"] = profile.id
        
        # Add projects if available
        selected_projects = answers.get("selected_projects", [])
        local_project = answers.get("local_project")
        
        if selected_projects:
            for proj in selected_projects:
                from ..models.schemas import UserProject
                project = UserProject(
                    name=proj["name"],
                    description=proj["description"],
                    tech_stack=", ".join(proj.get("topics", [])),
                    role="开发者",
                    achievements=f"获得 {proj.get('stars', 0)} stars",
                    github_url=f"https://github.com/{proj['name']}",
                )
                await user_service.add_project(profile.id, project)
        
        if local_project:
            from ..models.schemas import UserProject
            project = UserProject(**local_project)
            await user_service.add_project(profile.id, project)
        
        # Generate resume content
        resume_content = self._mock_generate_resume(answers, position)
        
        resume_id = str(uuid.uuid4())[:8]
        self._storage[resume_id] = {
            "id": resume_id,
            "content": resume_content,
            "answers": answers,
            "position": position,
            "user_profile_id": profile.id,
            "created_at": datetime.now(),
        }
        
        session["resume"] = {
            "id": resume_id,
            "content": resume_content,
        }
        
        # Store user profile summary to RAG knowledge base
        user_summary = await user_service.generate_user_summary(profile.id)
        await rag_service.upload_document(
            filename=f"user_profile_{profile.name}.md",
            content=user_summary,
        )
        
        return {
            "status": "completed",
            "current_step": session["current_step"],
            "total_steps": len(session["questions"]),
            "resume": {
                "id": resume_id,
                "content": resume_content,
            },
            "user_profile_id": profile.id,
            "message": "简历已生成，用户画像已保存到知识库",
        }
    
    def _mock_generate_resume(self, answers: dict, position: str) -> str:
        """Mock resume generation."""
        name = answers.get("name", "候选人")
        email = answers.get("email", "")
        phone = answers.get("phone", "")
        education = answers.get("education", "")
        skills = answers.get("skills", "")
        project = answers.get("project_description", "")
        highlights = answers.get("highlights", "")
        
        position_title = {
            "frontend": "前端开发工程师",
            "backend": "后端开发工程师",
            "fullstack": "全栈开发工程师",
            "ai": "AI工程师",
        }.get(position, "软件开发工程师")
        
        # Format skills as list
        skills_list = [s.strip() for s in skills.split(",") if s.strip()]
        skills_formatted = "\n".join([f"- {skill}" for skill in skills_list])
        
        return f"""# {name}

## 基本信息

| 项目 | 内容 |
|------|------|
| **姓名** | {name} |
| **邮箱** | {email} |
| **电话** | {phone} |
| **学历** | {education} |
| **求职意向** | {position_title} |

## 专业技能

{skills_formatted}

## 项目经验

{project}

## 个人亮点

{highlights}

---

> 本简历由 Interview AI 基于您的回答自动生成，可根据实际情况调整
"""
    
    def _mock_optimize(self, content: str, position: str) -> str:
        """Mock optimization - replace with actual AI call."""
        return f"""# 优化后的简历

## 基本信息
{content[:100]}...

## 专业技能
- 精通后端开发，具备丰富的系统架构设计经验
- 熟悉分布式系统设计，有高并发场景优化经验

## 项目经验

### 项目名称：XXX系统
**角色**：核心开发工程师
**成果**：
- 主导系统架构重构，QPS从1000提升至5000
- 设计并实现缓存方案，接口响应时间降低60%
- 带领3人小组完成核心模块开发，按时交付

## 教育背景
（根据原始内容自动填充）
"""


resume_service = ResumeService()
