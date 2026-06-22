"""Report service - handles assessment report generation."""

import uuid
from datetime import datetime

from ..models.schemas import (
    AssessmentReport,
    DimensionScores,
    Recommendation,
    QAPair,
)


class ReportService:
    """Service for assessment report operations."""
    
    def __init__(self):
        self._reports: dict[str, dict] = {}
    
    async def generate(self, session_id: str, messages: list[dict]) -> AssessmentReport:
        """Generate assessment report from interview session."""
        report_id = str(uuid.uuid4())[:8]
        
        # Mock scoring - in production, use AI to analyze
        dimensions = DimensionScores(
            technical_depth=78,
            communication=82,
            problem_solving=75,
            code_quality=70,
            system_design=76,
        )
        
        overall_score = int(
            (dimensions.technical_depth + dimensions.communication + 
             dimensions.problem_solving + dimensions.code_quality + 
             dimensions.system_design) / 5
        )
        
        # Mock Q&A pairs
        qa_pairs = [
            QAPair(
                question="请介绍一下Redis的持久化机制",
                answer="用户回答了RDB和AOF两种方式...",
                score=85,
                feedback="回答全面，涵盖了两种持久化方式的核心原理",
            ),
            QAPair(
                question="如何优化数据库查询性能？",
                answer="用户提到了索引优化和查询重构...",
                score=72,
                feedback="回答基本正确，但缺少具体案例说明",
            ),
        ]
        
        report = AssessmentReport(
            id=report_id,
            session_id=session_id,
            created_at=datetime.now(),
            overall_score=overall_score,
            dimensions=dimensions,
            highlights=[
                "对Redis持久化机制理解深入",
                "能够清晰表达技术方案",
                "具备良好的问题分析能力",
            ],
            weaknesses=[
                "系统设计经验有待加强",
                "代码规范性需要提升",
                "需要更多实际项目经验",
            ],
            recommendations=[
                Recommendation(
                    topic="系统设计",
                    resource="《系统设计面试精讲》第3章",
                    priority="high",
                ),
                Recommendation(
                    topic="Redis深度学习",
                    resource="《Redis设计与实现》持久化章节",
                    priority="medium",
                ),
                Recommendation(
                    topic="代码规范",
                    resource="Google代码规范指南",
                    priority="low",
                ),
            ],
            qa_pairs=qa_pairs,
        )
        
        self._reports[report_id] = report.model_dump()
        return report
    
    async def get(self, report_id: str) -> AssessmentReport | None:
        """Get report by ID."""
        report_data = self._reports.get(report_id)
        if report_data:
            return AssessmentReport(**report_data)
        return None
    
    async def get_by_session(self, session_id: str) -> AssessmentReport | None:
        """Get report by session ID."""
        for report_data in self._reports.values():
            if report_data["session_id"] == session_id:
                return AssessmentReport(**report_data)
        return None


report_service = ReportService()
