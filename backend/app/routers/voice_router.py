"""Voice router - handles voice interview API endpoints."""

import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException, UploadFile, File
from fastapi.responses import Response
from pydantic import BaseModel, Field

from ..models.schemas import (
    InterviewConfig,
    InterviewSession,
    InterviewEndResponse,
)
from ..services.voice_service import voice_service
from ..services.asr_service import asr_service

router = APIRouter()


class TTSRequest(BaseModel):
    """Request body for text-to-speech synthesis."""
    text: str = Field(..., min_length=1, max_length=5000)
    voice: str | None = None  # e.g. "zh-CN-XiaoxiaoNeural"; defaults to settings.TTS_VOICE
    rate: str | None = None   # e.g. "+5%" or "-10%"; defaults to settings.TTS_RATE
    pitch: str | None = None  # e.g. "+2Hz" or "-3Hz"; defaults to settings.TTS_PITCH


@router.post("/asr")
async def speech_to_text(audio: UploadFile = File(...)):
    """Transcribe 16kHz/16-bit/mono PCM bytes to text.

    Accepts a multipart/form-data upload with field name `audio`. The audio
    must be raw little-endian 16-bit signed PCM at 16kHz mono (exactly what
    the browser's AudioContext + ScriptProcessor produces).

    The ASR engine runs locally via sherpa-onnx (Whisper tiny multilingual).
    First call takes ~0.5s to load the model into memory; subsequent calls
    are <1s for short utterances.
    """
    pcm_bytes = await audio.read()
    if len(pcm_bytes) < 2:
        return Response(
            content=b'{"text": ""}',
            media_type="application/json",
        )
    # asr_service.transcribe() catches its own errors and returns "" on
    # failure (we don't want 500s; the frontend will show a friendly error).
    text = await asr_service.transcribe(pcm_bytes, sample_rate=16000)
    import json as _json
    return Response(
        content=_json.dumps({"text": text}, ensure_ascii=False),
        media_type="application/json",
    )


@router.post("/tts")
async def text_to_speech(request: TTSRequest):
    """Synthesize text to MP3 speech using edge-tts.

    Returns audio/mpeg binary. Frontend should create a Blob URL and play via <audio>.
    """
    try:
        audio_bytes = await voice_service.synthesize_speech(
            text=request.text,
            voice=request.voice,
            rate=request.rate,
            pitch=request.pitch,
        )
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"TTS service error: {e}")
    if not audio_bytes:
        raise HTTPException(status_code=502, detail="TTS service returned empty audio")
    return Response(content=audio_bytes, media_type="audio/mpeg")


@router.post("/sessions", response_model=InterviewSession)
async def create_session(config: InterviewConfig):
    """Create a new interview session."""
    return await voice_service.create_session(config)


@router.get("/sessions/{session_id}", response_model=InterviewSession)
async def get_session(session_id: str):
    """Get session details."""
    session = await voice_service.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.post("/sessions/{session_id}/end")
async def end_session(session_id: str):
    """End an interview session."""
    result = await voice_service.end_session(session_id)
    if not result:
        raise HTTPException(status_code=404, detail="Session not found")
    return result


@router.websocket("/ws/interview")
async def websocket_interview(websocket: WebSocket):
    """WebSocket endpoint for real-time voice interview."""
    await websocket.accept()
    
    session_id = websocket.query_params.get("session")
    if not session_id:
        await websocket.close(code=4000, reason="Missing session ID")
        return
    
    session = await voice_service.get_session(session_id)
    if not session:
        await websocket.close(code=4001, reason="Session not found")
        return
    
    config = InterviewConfig(
        position=session.position,
        difficulty=session.difficulty,
    )
    
    try:
        while True:
            # Receive message
            data = await websocket.receive()
            
            if data["type"] == "websocket.receive":
                if "bytes" in data:
                    # Audio data
                    async for message in voice_service.process_audio(
                        session_id=session_id,
                        audio_data=data["bytes"],
                        config=config,
                    ):
                        await websocket.send_json(message)
                        
                elif "text" in data:
                    # Text message
                    msg = json.loads(data["text"])
                    
                    if msg.get("type") == "ping":
                        await websocket.send_json({"type": "pong"})
                    
                    elif msg.get("type") == "text":
                        # Text-based interview
                        content = msg.get("content", "")
                        await voice_service.add_message(
                            session_id, "user", content
                        )
                        
                        # Mock response
                        response = f"收到您的消息：{content}。这是一个模拟回复，实际系统会调用AI生成回答。"
                        await websocket.send_json({
                            "type": "response",
                            "text": response,
                            "is_final": True,
                        })
                        await voice_service.add_message(
                            session_id, "assistant", response
                        )
                        
    except WebSocketDisconnect:
        print(f"Client disconnected: {session_id}")
    except Exception as e:
        print(f"WebSocket error: {e}")
        await websocket.close(code=4002, reason=str(e))
