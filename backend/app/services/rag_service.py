"""RAG service - handles document indexing and retrieval."""

import uuid
from datetime import datetime

from ..models.schemas import (
    DocumentUploadResponse,
    DocumentInfo,
    RAGQueryRequest,
    RAGQueryResponse,
    SourceChunk,
)


class RAGService:
    """Service for RAG (Retrieval Augmented Generation) operations."""
    
    def __init__(self):
        self._documents: dict[str, dict] = {}
        self._chunks: list[dict] = []
    
    async def upload_document(self, filename: str, content: str) -> DocumentUploadResponse:
        """Upload and index a document."""
        doc_id = str(uuid.uuid4())[:8]
        
        # Mock chunking - in production, use LangChain
        chunks = self._mock_chunk(content)
        
        self._documents[doc_id] = {
            "id": doc_id,
            "filename": filename,
            "chunks": len(chunks),
            "upload_time": datetime.now(),
        }
        
        for i, chunk in enumerate(chunks):
            self._chunks.append({
                "doc_id": doc_id,
                "filename": filename,
                "chunk_index": i,
                "content": chunk,
            })
        
        return DocumentUploadResponse(
            id=doc_id,
            filename=filename,
            chunks=len(chunks),
        )
    
    async def list_documents(self) -> list[DocumentInfo]:
        """List all indexed documents."""
        return [
            DocumentInfo(**doc) for doc in self._documents.values()
        ]
    
    async def delete_document(self, doc_id: str) -> bool:
        """Delete a document and its chunks."""
        if doc_id not in self._documents:
            return False
        
        filename = self._documents[doc_id]["filename"]
        self._chunks = [c for c in self._chunks if c["doc_id"] != doc_id]
        del self._documents[doc_id]
        return True
    
    async def query(self, request: RAGQueryRequest) -> RAGQueryResponse:
        """Query the knowledge base using RAG."""
        # Mock retrieval - in production, use ChromaDB + Embedding
        relevant_chunks = self._mock_retrieve(request.question, request.top_k)
        
        # Mock generation - in production, call qwen-max with context
        answer = self._mock_generate(request.question, relevant_chunks)
        
        sources = [
            SourceChunk(
                document=chunk["filename"],
                page=None,
                chunk=chunk["content"][:200],
                relevance_score=0.95 - i * 0.05,
            )
            for i, chunk in enumerate(relevant_chunks)
        ]
        
        return RAGQueryResponse(
            answer=answer,
            sources=sources,
            cached=False,
            tokens_used=len(answer) * 2,
        )
    
    def _mock_chunk(self, content: str, chunk_size: int = 500) -> list[str]:
        """Mock text chunking."""
        words = content.split()
        chunks = []
        current = []
        current_len = 0
        
        for word in words:
            current.append(word)
            current_len += len(word) + 1
            if current_len >= chunk_size:
                chunks.append(" ".join(current))
                current = []
                current_len = 0
        
        if current:
            chunks.append(" ".join(current))
        
        return chunks if chunks else [content]
    
    def _mock_retrieve(self, question: str, top_k: int) -> list[dict]:
        """Mock vector retrieval."""
        if not self._chunks:
            return [
                {
                    "doc_id": "mock",
                    "filename": "示例文档.pdf",
                    "chunk_index": 0,
                    "content": f"关于「{question}」的相关内容：这是一段模拟的检索结果...",
                }
            ]
        return self._chunks[:top_k]
    
    def _mock_generate(self, question: str, chunks: list[dict]) -> str:
        """Mock answer generation."""
        context = "\n".join([c["content"][:100] for c in chunks])
        return f"""根据知识库检索，关于「{question}」的回答：

{context}

以上是基于检索到的文档片段生成的回答。在实际系统中，这里会调用 qwen-max 模型，
将检索到的上下文与问题一起输入，生成更精准且带原文溯源的答案。"""


rag_service = RAGService()
