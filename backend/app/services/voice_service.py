"""Voice service - handles real-time voice interview."""

import uuid
from datetime import datetime
from typing import AsyncGenerator

import edge_tts

from ..config import settings
from ..models.schemas import (
    InterviewConfig,
    InterviewSession,
    ConversationMessage,
    MessageRole,
)


class VoiceService:
    """Service for voice interview operations."""

    def __init__(self):
        self._sessions: dict[str, dict] = {}
        self._messages: dict[str, list[dict]] = {}

    async def synthesize_speech(
        self,
        text: str,
        voice: str | None = None,
        rate: str | None = None,
        pitch: str | None = None,
    ) -> bytes:
        """Synthesize text to speech using edge-tts. Returns MP3 bytes.

        Args:
            text: The text to synthesize.
            voice: Edge-tts voice name (e.g. "zh-CN-XiaoxiaoNeural"). Defaults to settings.TTS_VOICE.
            rate: Speech rate adjustment, e.g. "+5%", "-10%". Defaults to settings.TTS_RATE.
            pitch: Pitch adjustment, e.g. "+2Hz", "-3Hz". Defaults to settings.TTS_PITCH.
        """
        voice = voice or settings.TTS_VOICE
        rate = rate or settings.TTS_RATE
        pitch = pitch or settings.TTS_PITCH

        communicate = edge_tts.Communicate(text, voice=voice, rate=rate, pitch=pitch)
        chunks: list[bytes] = []
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio":
                chunks.append(chunk["data"])
        return b"".join(chunks)

    async def create_session(self, config: InterviewConfig) -> InterviewSession:
        """Create a new interview session."""
        session_id = str(uuid.uuid4())[:8]
        session = {
            "id": session_id,
            "position": config.position,
            "difficulty": config.difficulty,
            "started_at": datetime.now(),
            "ended_at": None,
            "status": "active",
            "resume_content": "",
        }
        self._sessions[session_id] = session
        self._messages[session_id] = []
        return InterviewSession(**session)
    
    async def get_session(self, session_id: str) -> InterviewSession | None:
        """Get session by ID."""
        session = self._sessions.get(session_id)
        if session:
            return InterviewSession(**session)
        return None
    
    async def end_session(self, session_id: str) -> dict:
        """End an interview session."""
        if session_id not in self._sessions:
            return None
        
        session = self._sessions[session_id]
        session["status"] = "ended"
        session["ended_at"] = datetime.now()
        
        duration = (session["ended_at"] - session["started_at"]).seconds
        
        return {
            "session_id": session_id,
            "duration_seconds": duration,
            "message_count": len(self._messages.get(session_id, [])),
            "message": "面试已结束",
        }
    
    async def add_message(self, session_id: str, role: MessageRole, content: str):
        """Add a message to session history."""
        if session_id not in self._messages:
            self._messages[session_id] = []
        
        self._messages[session_id].append({
            "role": role,
            "content": content,
            "created_at": datetime.now(),
        })
    
    async def get_history(self, session_id: str, limit: int = 10) -> list[dict]:
        """Get conversation history."""
        messages = self._messages.get(session_id, [])
        return messages[-limit:]
    
    async def process_audio(
        self,
        session_id: str,
        audio_data: bytes,
        config: InterviewConfig,
    ) -> AsyncGenerator[dict, None]:
        """Process audio chunk and yield responses."""
        
        # Step 1: Mock ASR - simulate transcription
        yield {"type": "transcript", "text": "", "is_final": False}
        
        # Mock: pretend we transcribed something
        transcript = "请介绍一下Redis的持久化机制"
        yield {"type": "transcript", "text": transcript, "is_final": True}
        
        # Step 2: Check cache (mock)
        cached = False  # In production, check semantic cache
        if cached:
            yield {"type": "cache_hit"}
            yield {"type": "response", "text": "缓存的回答..."}
            return
        
        # Step 3: Generate response (mock)
        yield {"type": "response", "text": "", "is_final": False}
        
        response_text = """Redis提供两种持久化方式：

1. **RDB（Redis Database）**
   - 定时将内存数据快照写入磁盘
   - 适合备份和灾难恢复
   - 可能丢失最后一次快照后的数据

2. **AOF（Append Only File）**
   - 记录每个写操作命令
   - 数据更完整，但文件较大
   - 支持三种同步策略：always、everysec、no

生产环境建议同时开启两种方式，AOF用于数据恢复，RDB用于冷备份。"""
        
        # Simulate streaming
        for char in response_text:
            yield {"type": "response", "text": char, "is_final": False}
        
        yield {"type": "response", "text": "", "is_final": True}
        
        # Step 4: Mock TTS
        yield {"type": "audio_start"}
        # In production, generate audio bytes
        yield {"type": "audio_end"}
        
        # Save to history
        await self.add_message(session_id, MessageRole.USER, transcript)
        await self.add_message(session_id, MessageRole.ASSISTANT, response_text)


voice_service = VoiceService()
