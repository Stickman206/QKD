"""User service - handles user profile management and RAG integration."""

import uuid
from datetime import datetime

from ..models.schemas import (
    UserProfile,
    UserProfileCreate,
    UserProfileUpdate,
    UserProject,
    Position,
)


class UserService:
    """Service for user profile operations."""
    
    def __init__(self):
        self._profiles: dict[str, dict] = {}
        self._user_projects: dict[str, list[dict]] = {}
    
    async def create_profile(self, data: UserProfileCreate) -> UserProfile:
        """Create a new user profile."""
        profile_id = str(uuid.uuid4())[:8]
        
        profile = {
            "id": profile_id,
            "name": data.name,
            "email": data.email,
            "phone": data.phone,
            "education": data.education,
            "target_position": data.target_position,
            "experience_years": data.experience_years,
            "skills": data.skills,
            "projects": [],
            "github_url": data.github_url,
            "highlights": data.highlights,
            "resume_id": None,
            "created_at": datetime.now(),
            "updated_at": datetime.now(),
        }
        
        self._profiles[profile_id] = profile
        self._user_projects[profile_id] = []
        
        return UserProfile(**profile)
    
    async def get_profile(self, profile_id: str) -> UserProfile | None:
        """Get user profile by ID."""
        profile = self._profiles.get(profile_id)
        if profile:
            return UserProfile(**profile)
        return None
    
    async def get_all_profiles(self) -> list[UserProfile]:
        """Get all user profiles."""
        return [UserProfile(**p) for p in self._profiles.values()]
    
    async def update_profile(self, profile_id: str, data: UserProfileUpdate) -> UserProfile | None:
        """Update user profile."""
        profile = self._profiles.get(profile_id)
        if not profile:
            return None
        
        update_data = data.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            if value is not None:
                profile[key] = value
        
        profile["updated_at"] = datetime.now()
        
        return UserProfile(**profile)
    
    async def add_project(self, profile_id: str, project: UserProject) -> dict:
        """Add a project to user profile."""
        if profile_id not in self._user_projects:
            self._user_projects[profile_id] = []
        
        project_data = project.model_dump()
        project_data["id"] = str(uuid.uuid4())[:8]
        project_data["added_at"] = datetime.now()
        
        self._user_projects[profile_id].append(project_data)
        
        # Update profile projects list
        if profile_id in self._profiles:
            self._profiles[profile_id]["projects"] = self._user_projects[profile_id]
            self._profiles[profile_id]["updated_at"] = datetime.now()
        
        return project_data
    
    async def get_projects(self, profile_id: str) -> list[dict]:
        """Get all projects for a user."""
        return self._user_projects.get(profile_id, [])
    
    async def generate_user_summary(self, profile_id: str) -> str:
        """Generate a text summary of user profile for RAG storage."""
        profile = self._profiles.get(profile_id)
        if not profile:
            return ""
        
        projects = self._user_projects.get(profile_id, [])
        
        # Build summary text
        summary_parts = [
            f"# 用户画像：{profile['name']}",
            "",
            "## 基本信息",
            f"- 姓名：{profile['name']}",
            f"- 邮箱：{profile.get('email', '未填写')}",
            f"- 电话：{profile.get('phone', '未填写')}",
            f"- 学历：{profile.get('education', '未填写')}",
            f"- 目标岗位：{self._get_position_name(profile['target_position'])}",
            f"- 工作经验：{profile.get('experience_years', '未填写')}",
            "",
            "## 技术栈",
            ", ".join(profile.get("skills", [])) or "未填写",
            "",
            "## 个人亮点",
            profile.get("highlights", "未填写"),
            "",
        ]
        
        if projects:
            summary_parts.append("## 项目经验")
            for i, proj in enumerate(projects, 1):
                summary_parts.extend([
                    f"",
                    f"### 项目 {i}：{proj.get('name', '未命名')}",
                    f"- 描述：{proj.get('description', '无')}",
                    f"- 技术栈：{proj.get('tech_stack', '无')}",
                    f"- 角色：{proj.get('role', '无')}",
                    f"- 成果：{proj.get('achievements', '无')}",
                ])
        
        if profile.get("github_url"):
            summary_parts.extend([
                "",
                "## GitHub",
                f"- 主页：{profile['github_url']}",
            ])
        
        return "\n".join(summary_parts)
    
    async def find_profile_by_name(self, name: str) -> UserProfile | None:
        """Find user profile by name."""
        for profile in self._profiles.values():
            if profile["name"] == name:
                return UserProfile(**profile)
        return None
    
    def _get_position_name(self, position: str) -> str:
        """Get position display name."""
        names = {
            "frontend": "前端开发工程师",
            "backend": "后端开发工程师",
            "fullstack": "全栈开发工程师",
            "ai": "AI工程师",
        }
        return names.get(position, position)


user_service = UserService()
