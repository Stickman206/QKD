"""RAG router - handles RAG API endpoints."""

from fastapi import APIRouter, UploadFile, File, HTTPException

from ..models.schemas import (
    DocumentUploadResponse,
    DocumentInfo,
    RAGQueryRequest,
    RAGQueryResponse,
)
from ..services.rag_service import rag_service

router = APIRouter()


@router.post("/documents/upload", response_model=DocumentUploadResponse)
async def upload_document(file: UploadFile = File(...)):
    """Upload a document for indexing."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file provided")
    
    content = await file.read()
    text = content.decode("utf-8", errors="ignore")
    
    return await rag_service.upload_document(file.filename, text)


@router.get("/documents", response_model=list[DocumentInfo])
async def list_documents():
    """List all indexed documents."""
    return await rag_service.list_documents()


@router.delete("/documents/{doc_id}")
async def delete_document(doc_id: str):
    """Delete a document."""
    success = await rag_service.delete_document(doc_id)
    if not success:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"message": "Document deleted", "id": doc_id}


@router.post("/query", response_model=RAGQueryResponse)
async def query_knowledge_base(request: RAGQueryRequest):
    """Query the knowledge base using RAG."""
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    
    return await rag_service.query(request)


@router.get("/sources")
async def list_sources():
    """List available knowledge sources."""
    docs = await rag_service.list_documents()
    return {
        "sources": [doc.filename for doc in docs],
        "count": len(docs),
    }
