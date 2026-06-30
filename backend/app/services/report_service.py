"""Report service - handles assessment report generation."""

import uuid
import json
from datetime import datetime

from ..models.schemas import (
    AssessmentReport,
    DimensionScores,
    Recommendation,
    QAPair,
)
from .llm_service import llm_service


class ReportService:
    """Service for assessment report operations."""

    def __init__(self):
        self._reports: dict[str, dict] = {}

    async def generate(self, session_id: str, messages: list[dict]) -> AssessmentReport:
        """Generate assessment report from interview session using LLM.
        Falls back to mock report if LLM is unavailable."""
        report_id = str(uuid.uuid4())[:8]

        # Build conversation text for LLM analysis
        conversation_text = self._format_conversation(messages)

        # Try LLM-based report generation (§7.4 prompt)
        try:
            llm_result = await self._generate_with_llm(conversation_text)
            report = AssessmentReport(
                id=report_id,
                session_id=session_id,
                created_at=datetime.now(),
                overall_score=llm_result["overall_score"],
                dimensions=DimensionScores(**llm_result["dimensions"]),
                highlights=llm_result["highlights"],
                weaknesses=llm_result["weaknesses"],
                recommendations=[
                    Recommendation(**r) for r in llm_result["recommendations"]
                ],
                qa_pairs=[QAPair(**qa) for qa in llm_result["qa_pairs"]],
            )
        except Exception as e:
            print(f"LLM report generation failed, using mock: {e}")
            report = self._generate_mock(report_id, session_id, messages)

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

    async def get_recent_reports(self, limit: int = 10) -> list[AssessmentReport]:
        """Get recent reports ordered by creation time (newest first)."""
        sorted_reports = sorted(
            self._reports.values(),
            key=lambda r: r.get("created_at", datetime.min),
            reverse=True,
        )
        return [AssessmentReport(**r) for r in sorted_reports[:limit]]

    # ===== Private helpers =====

    def _format_conversation(self, messages: list[dict]) -> str:
        """Format conversation messages into text for LLM analysis."""
        if not messages:
            return "（无对话记录）"

        lines = []
        for msg in messages:
            role = msg.get("role", "unknown")
            content = msg.get("content", "")
            role_label = "面试官" if role == "assistant" else "候选人"
            lines.append(f"{role_label}：{content}")
        return "\n\n".join(lines)

    async def _generate_with_llm(self, conversation_text: str) -> dict:
        """Generate report using LLM (§7.4 prompt)."""
        system_prompt = """你是一位资深技术面试评估专家。请根据面试对话记录，生成一份结构化的面试评估报告。

评估维度（每项0-100分）：
1. technical_depth（技术深度）：对技术原理的理解程度
2. communication（沟通表达）：表达的清晰度和逻辑性
3. problem_solving（问题解决）：分析和解决问题的能力
4. code_quality（代码质量）：代码规范性和最佳实践意识
5. system_design（系统设计）：架构设计和系统思维

请按以下JSON格式返回（只返回JSON，不要有其他内容）：
{
    "overall_score": <0-100整数，综合评分>,
    "dimensions": {
        "technical_depth": <0-100>,
        "communication": <0-100>,
        "problem_solving": <0-100>,
        "code_quality": <0-100>,
        "system_design": <0-100>
    },
    "highlights": ["亮点1", "亮点2", "亮点3"],
    "weaknesses": ["不足1", "不足2", "不足3"],
    "recommendations": [
        {"topic": "主题", "resource": "推荐资源", "priority": "high/medium/low"}
    ],
    "qa_pairs": [
        {"question": "面试问题", "answer": "候选人回答摘要", "score": <0-100>, "feedback": "反馈"}
    ]
}

要求：
- 评分要客观公正，基于对话内容
- highlights和weaknesses各3条
- recommendations至少2条
- qa_pairs选取2-3个关键问答
- 所有文本用中文"""

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"以下是面试对话记录：\n\n{conversation_text}"},
        ]

        response = await llm_service.chat(messages, model=llm_service.deep_model, temperature=0.4)

        # Parse JSON response
        text = response.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[1] if "\n" in text else text[3:]
            if text.endswith("```"):
                text = text[:-3]

        return json.loads(text)

    def _generate_mock(self, report_id: str, session_id: str, messages: list[dict]) -> AssessmentReport:
        """Generate a mock report as fallback."""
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

        return AssessmentReport(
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


report_service = ReportService()
