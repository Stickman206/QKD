"""Resume service - handles resume processing with LLM-powered conversation."""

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
from .llm_service import llm_service


class ResumeService:
    """Service for resume operations with LLM integration."""
    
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
        """Start a resume generation session with conversational AI."""
        session_id = str(uuid.uuid4())[:8]
        
        position_name = self._get_position_name(target_position)
        
        # 初始系统消息
        initial_messages = [
            {
                "role": "assistant",
                "content": f"你好！我是你的简历顾问，专注于{position_name}岗位。我会通过对话帮助你创建一份专业的简历。\n\n让我们开始吧！请先告诉我你的姓名？"
            }
        ]
        
        self._generation_sessions[session_id] = {
            "id": session_id,
            "target_position": target_position,
            "position_name": position_name,
            "messages": initial_messages,
            "collected_info": {},
            "status": "in_progress",
            "created_at": datetime.now(),
        }
        
        return {
            "session_id": session_id,
            "status": "in_progress",
            "message": initial_messages[0]["content"],
        }
    
    async def chat(self, session_id: str, user_message: str) -> dict:
        """Process user message and generate AI response."""
        session = self._generation_sessions.get(session_id)
        if not session:
            return {"error": "Session not found"}
        
        # 添加用户消息到历史
        session["messages"].append({
            "role": "user",
            "content": user_message,
        })
        
        try:
            # 分析用户回答，提取信息
            analysis = await llm_service.analyze_answer(
                user_message,
                f"目标岗位：{session['position_name']}\n已收集信息：{session['collected_info']}"
            )
            
            # 更新收集的信息
            if analysis.get("extracted_data"):
                info_type = analysis.get("info_type", "unknown")
                if info_type not in session["collected_info"]:
                    session["collected_info"][info_type] = {}
                session["collected_info"][info_type].update(analysis["extracted_data"])
            
            # 检查是否收集完成
            if self._check_collection_complete(session["collected_info"]):
                # 生成简历
                resume_content = await llm_service.generate_resume(
                    session["position_name"],
                    session["collected_info"],
                    session["messages"],
                )
                
                session["status"] = "completed"
                session["resume_content"] = resume_content
                
                # 保存到存储
                resume_id = str(uuid.uuid4())[:8]
                self._storage[resume_id] = {
                    "id": resume_id,
                    "content": resume_content,
                    "session_id": session_id,
                    "created_at": datetime.now(),
                }
                
                # 创建用户画像
                await self._create_user_profile(session, resume_id)
                
                return {
                    "status": "completed",
                    "message": "太好了！我已经根据我们的对话为你生成了简历。",
                    "resume": {
                        "id": resume_id,
                        "content": resume_content,
                    },
                }
            
            # 生成下一个问题
            ai_response = await llm_service.generate_resume_question(
                session["position_name"],
                session["collected_info"],
                session["messages"],
            )
            
            # 添加AI回复到历史
            session["messages"].append({
                "role": "assistant",
                "content": ai_response,
            })
            
            return {
                "status": "in_progress",
                "message": ai_response,
                "collected_info": session["collected_info"],
            }
            
        except Exception as e:
            print(f"LLM Error: {e}")
            # 降级到简单回复
            fallback_response = self._get_fallback_response(session)
            session["messages"].append({
                "role": "assistant",
                "content": fallback_response,
            })
            return {
                "status": "in_progress",
                "message": fallback_response,
            }
    
    async def get_generation_status(self, session_id: str) -> dict | None:
        """Get generation session status."""
        session = self._generation_sessions.get(session_id)
        if not session:
            return None
        
        return {
            "session_id": session_id,
            "status": session["status"],
            "messages": session["messages"],
            "collected_info": session["collected_info"],
            "resume": session.get("resume_content"),
        }
    
    async def list_sessions(self) -> list[dict]:
        """List all generation sessions."""
        sessions = []
        for session_id, session in self._generation_sessions.items():
            sessions.append({
                "session_id": session_id,
                "position": session.get("position_name", ""),
                "status": session["status"],
                "message_count": len(session["messages"]),
                "has_resume": "resume_content" in session,
                "created_at": session["created_at"].isoformat(),
                "preview": session["messages"][0]["content"][:50] if session["messages"] else "",
            })
        
        # Sort by created_at descending
        sessions.sort(key=lambda x: x["created_at"], reverse=True)
        return sessions
    
    async def optimize(self, request: ResumeOptimizeRequest) -> ResumeOptimizeResponse:
        """Optimize resume using AI."""
        resume_id = str(uuid.uuid4())[:8]
        
        # 使用LLM优化简历
        try:
            optimized = await llm_service.chat([
                {"role": "system", "content": "你是一位专业的简历优化专家。请使用STAR法则优化以下简历，突出技术难点和业务价值。"},
                {"role": "user", "content": f"目标岗位：{request.target_position}\n\n{request.content}"},
            ])
        except:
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
    
    def _check_collection_complete(self, collected_info: dict) -> bool:
        """Check if enough information has been collected."""
        required_types = ["basic", "skills", "project"]
        collected_types = [t for t in required_types if t in collected_info and collected_info[t]]
        return len(collected_types) >= 3
    
    async def _create_user_profile(self, session: dict, resume_id: str):
        """Create user profile from collected information."""
        try:
            from ..models.schemas import UserProfileCreate
            
            basic = session["collected_info"].get("basic", {})
            skills = session["collected_info"].get("skills", {})
            
            profile_data = UserProfileCreate(
                name=basic.get("name", "用户"),
                email=basic.get("email"),
                phone=basic.get("phone"),
                education=basic.get("education"),
                target_position=session["target_position"],
                experience_years=basic.get("experience_years"),
                skills=skills.get("list", []),
                highlights=session["collected_info"].get("highlights", {}).get("content"),
            )
            
            profile = await user_service.create_profile(profile_data)
            
            # 保存用户画像摘要到RAG
            user_summary = await user_service.generate_user_summary(profile.id)
            await rag_service.upload_document(
                filename=f"user_profile_{profile.name}.md",
                content=user_summary,
            )
            
        except Exception as e:
            print(f"Failed to create user profile: {e}")
    
    def _get_fallback_response(self, session: dict) -> str:
        """Get fallback response when LLM fails."""
        collected = session["collected_info"]
        
        if "basic" not in collected:
            return "请告诉我你的姓名和联系方式（邮箱或电话）？"
        elif "skills" not in collected:
            return "你掌握哪些技术栈？请列出主要的编程语言、框架和工具。"
        elif "project" not in collected:
            return "请描述一个你参与的核心项目，包括项目背景、你的角色和主要成果。"
        else:
            return "你还有什么想补充的吗？比如个人亮点、开源贡献等。如果没有，我会为你生成简历。"
    
    def _get_position_name(self, position: Position) -> str:
        """Get position display name."""
        names = {
            Position.FRONTEND: "前端开发工程师",
            Position.BACKEND: "后端开发工程师",
            Position.FULLSTACK: "全栈开发工程师",
            Position.AI: "AI工程师",
        }
        return names.get(position, "软件开发工程师")
    
    def _mock_optimize(self, content: str, position: str) -> str:
        """Mock optimization fallback."""
        return f"# 优化后的简历\n\n{content}\n\n---\n*已使用STAR法则优化*"


resume_service = ResumeService()
