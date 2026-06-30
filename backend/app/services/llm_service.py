"""LLM service - handles interactions with the LLM provider.

v2.2: Switched from DashScope to OpenRouter (Qwen quota exhausted). OpenRouter
exposes an OpenAI-compatible /chat/completions endpoint, so the HTTP call
shape is the same; only the base URL and model names change.
"""

from typing import AsyncGenerator
import httpx
from ..config import settings


class LLMService:
    """Service for LLM operations via OpenRouter (or any OpenAI-compatible API)."""

    def __init__(self):
        # v2.2: Use OpenRouter. Falls back to DashScope URL only if
        # OPENROUTER_API_KEY is missing AND DASHSCOPE_API_KEY is set
        # (legacy path). In practice the OpenRouter URL is always used.
        self.base_url = settings.OPENROUTER_BASE_URL or "https://dashscope.aliyuncs.com/compatible-mode/v1"
        self.api_key = settings.OPENROUTER_API_KEY or settings.DASHSCOPE_API_KEY
        self.default_model = settings.LLM_MODEL_DEFAULT
        self.deep_model = settings.LLM_MODEL_DEEP
        self.embedding_model = settings.EMBEDDING_MODEL

    async def chat(
        self,
        messages: list[dict],
        model: str | None = None,
        temperature: float = 0.7,
        max_tokens: int = 2000,
    ) -> str:
        """Send a chat request and get response."""
        model = model or self.default_model

        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": temperature,
                    "max_tokens": max_tokens,
                },
                timeout=120.0,
            )

            if response.status_code != 200:
                raise Exception(
                    f"LLM API error ({response.status_code}): {response.text[:500]}"
                )

            data = response.json()
            # Tolerate both OpenAI-style "content" and OpenRouter "reasoning"
            # fields; just take the content.
            return data["choices"][0]["message"]["content"]
    
    async def embedding(self, texts: list[str]) -> list[list[float]]:
        """Get embeddings for texts."""
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{self.BASE_URL}/embeddings",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self.embedding_model,
                    "input": texts,
                },
                timeout=60.0,
            )
            
            if response.status_code != 200:
                raise Exception(f"Embedding API error: {response.text}")
            
            data = response.json()
            return [item["embedding"] for item in data["data"]]
    
    async def chat_stream(
        self,
        messages: list[dict],
        model: str | None = None,
        temperature: float = 0.7,
        max_tokens: int = 2000,
    ) -> AsyncGenerator[str, None]:
        """Send a chat request and stream response."""
        model = model or self.default_model
        
        async with httpx.AsyncClient() as client:
            async with client.stream(
                "POST",
                f"{self.BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": temperature,
                    "max_tokens": max_tokens,
                    "stream": True,
                },
                timeout=120.0,
            ) as response:
                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        data = line[6:]
                        if data.strip() == "[DONE]":
                            break
                        try:
                            import json
                            chunk = json.loads(data)
                            if "choices" in chunk and len(chunk["choices"]) > 0:
                                delta = chunk["choices"][0].get("delta", {})
                                if "content" in delta:
                                    yield delta["content"]
                        except json.JSONDecodeError:
                            continue
    
    async def generate_resume_question(
        self,
        position: str,
        collected_info: dict,
        conversation_history: list[dict],
    ) -> str:
        """Generate the next question for resume building."""
        
        system_prompt = f"""你是一位专业的简历顾问，正在帮助用户创建一份{position}岗位的简历。

你的目标是通过对话收集以下信息：
1. 基本信息（姓名、联系方式、学历）
2. 技术栈和技能
3. 项目经验（至少1-2个核心项目）
4. 工作经验年限
5. 个人亮点和优势

已收集的信息：
{self._format_collected_info(collected_info)}

请根据已收集的信息，生成下一个自然的对话问题。
- 如果基本信息不完整，先询问基本信息
- 如果基本信息完整，询问技术栈或项目经验
- 问题要自然、友好，像朋友聊天一样
- 不要重复询问已收集的信息
- 每次只问一个问题
- 如果所有信息都收集完毕，回复"COLLECTION_COMPLETE"

注意：用中文回复，保持简洁。"""

        messages = [
            {"role": "system", "content": system_prompt},
            *conversation_history,
        ]
        
        return await self.chat(messages, temperature=0.8)
    
    async def generate_resume(
        self,
        position: str,
        collected_info: dict,
        conversation_history: list[dict],
    ) -> str:
        """Generate resume content based on collected information."""
        
        system_prompt = f"""你是一位专业的简历撰写专家。根据收集到的用户信息，生成一份专业的简历。

目标岗位：{position}

用户信息：
{self._format_collected_info(collected_info)}

要求：
1. 使用Markdown格式
2. 包含以下部分：基本信息、专业技能、项目经验、个人亮点
3. 项目经验使用STAR法则描述
4. 突出技术难点和业务价值
5. 语言专业、简洁
6. 直接输出简历内容，不要有多余的说明"""

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": "请根据以上信息生成简历。"},
        ]
        
        return await self.chat(messages, model=self.deep_model, temperature=0.6)
    
    async def analyze_answer(
        self,
        user_answer: str,
        context: str,
    ) -> dict:
        """Analyze user's answer and extract information."""
        
        system_prompt = f"""分析用户的回答，提取关键信息。

上下文：{context}

请以JSON格式返回提取的信息：
{{
    "info_type": "basic|skills|project|experience|highlights",
    "extracted_data": {{
        // 提取的键值对
    }},
    "is_complete": true/false,
    "next_action": "ask_followup|move_next|complete"
}}

只返回JSON，不要有其他内容。"""

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_answer},
        ]
        
        response = await self.chat(messages, temperature=0.3)
        
        try:
            import json
            # 提取JSON部分
            json_match = response.strip()
            if json_match.startswith("```"):
                json_match = json_match.split("\n", 1)[1]
                if json_match.endswith("```"):
                    json_match = json_match[:-3]
            return json.loads(json_match)
        except:
            return {
                "info_type": "unknown",
                "extracted_data": {},
                "is_complete": False,
                "next_action": "ask_followup",
            }
    
    def _format_collected_info(self, info: dict) -> str:
        """Format collected information for prompt."""
        if not info:
            return "暂无"
        
        parts = []
        for key, value in info.items():
            if value:
                parts.append(f"- {key}: {value}")
        
        return "\n".join(parts) if parts else "暂无"


llm_service = LLMService()
