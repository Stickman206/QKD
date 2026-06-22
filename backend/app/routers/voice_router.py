"""Voice router - handles voice interview API endpoints."""

import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException

from ..models.schemas import (
    InterviewConfig,
    InterviewSession,
    InterviewEndResponse,
)
from ..services.voice_service import voice_service

router = APIRouter()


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
