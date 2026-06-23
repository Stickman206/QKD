"""RAG service - handles document indexing and retrieval with real embeddings."""

import uuid
import numpy as np
from datetime import datetime

from ..models.schemas import (
    DocumentUploadResponse,
    DocumentInfo,
    RAGQueryRequest,
    RAGQueryResponse,
    SourceChunk,
)
from .llm_service import llm_service


class RAGService:
    """Service for RAG (Retrieval Augmented Generation) operations."""
    
    def __init__(self):
        self._documents: dict[str, dict] = {}
        self._chunks: list[dict] = []  # {doc_id, filename, chunk_index, content, embedding}
    
    async def upload_document(self, filename: str, content: str) -> DocumentUploadResponse:
        """Upload and index a document."""
        doc_id = str(uuid.uuid4())[:8]
        
        # Chunk the document
        chunks = self._chunk_text(content)
        
        # Get embeddings for all chunks
        try:
            embeddings = await llm_service.embedding(chunks)
        except Exception as e:
            print(f"Embedding error: {e}")
            # Fallback: use empty embeddings
            embeddings = [[0.0] * 1536 for _ in chunks]
        
        self._documents[doc_id] = {
            "id": doc_id,
            "filename": filename,
            "chunks": len(chunks),
            "upload_time": datetime.now(),
        }
        
        for i, (chunk, embedding) in enumerate(zip(chunks, embeddings)):
            self._chunks.append({
                "doc_id": doc_id,
                "filename": filename,
                "chunk_index": i,
                "content": chunk,
                "embedding": embedding,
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
        # Get embedding for the query
        try:
            query_embeddings = await llm_service.embedding([request.question])
            query_embedding = query_embeddings[0]
        except Exception as e:
            print(f"Query embedding error: {e}")
            # Fallback: return mock response
            return self._mock_response(request)
        
        # Find similar chunks using cosine similarity
        similar_chunks = self._find_similar(query_embedding, request.top_k)
        
        # Generate answer using LLM with context
        context = "\n\n".join([c["content"] for c in similar_chunks])
        answer = await self._generate_answer(request.question, context)
        
        sources = [
            SourceChunk(
                document=chunk["filename"],
                page=None,
                chunk=chunk["content"][:200],
                relevance_score=chunk.get("similarity", 0.9),
            )
            for chunk in similar_chunks
        ]
        
        return RAGQueryResponse(
            answer=answer,
            sources=sources,
            cached=False,
            tokens_used=len(answer) * 2,
        )
    
    async def search_for_interview(self, skills: list[str], position: str, difficulty: str) -> list[str]:
        """Search for interview questions based on user profile."""
        # Build search query
        query = f"{position} {difficulty} level interview questions for: {', '.join(skills)}"
        
        # Get embedding
        try:
            query_embeddings = await llm_service.embedding([query])
            query_embedding = query_embeddings[0]
        except:
            return self._mock_interview_questions(skills, position, difficulty)
        
        # Find similar content
        similar_chunks = self._find_similar(query_embedding, 5)
        
        if not similar_chunks:
            return self._mock_interview_questions(skills, position, difficulty)
        
        # Generate questions based on context
        context = "\n".join([c["content"] for c in similar_chunks])
        questions = await llm_service.chat([
            {"role": "system", "content": "你是一位专业的技术面试官。根据以下参考资料，生成3个面试问题。只返回问题，每行一个。"},
            {"role": "user", "content": f"技能：{', '.join(skills)}\n岗位：{position}\n难度：{difficulty}\n\n参考资料：{context}"}
        ])
        
        return [q.strip() for q in questions.split("\n") if q.strip() and not q.strip().startswith("```")]
    
    def _find_similar(self, query_embedding: list[float], top_k: int) -> list[dict]:
        """Find most similar chunks using cosine similarity."""
        if not self._chunks:
            return []
        
        # Calculate similarities
        similarities = []
        for chunk in self._chunks:
            if chunk.get("embedding"):
                similarity = self._cosine_similarity(query_embedding, chunk["embedding"])
                similarities.append((similarity, chunk))
        
        # Sort by similarity (descending)
        similarities.sort(key=lambda x: x[0], reverse=True)
        
        # Return top_k results
        results = []
        for sim, chunk in similarities[:top_k]:
            chunk_copy = chunk.copy()
            chunk_copy["similarity"] = sim
            results.append(chunk_copy)
        
        return results
    
    def _cosine_similarity(self, a: list[float], b: list[float]) -> float:
        """Calculate cosine similarity between two vectors."""
        a_np = np.array(a)
        b_np = np.array(b)
        return np.dot(a_np, b_np) / (np.linalg.norm(a_np) * np.linalg.norm(b_np))
    
    async def _generate_answer(self, question: str, context: str) -> str:
        """Generate answer using LLM with context."""
        try:
            return await llm_service.chat([
                {"role": "system", "content": """你是一位专业的技术助手。根据提供的参考资料回答用户问题。
要求：
1. 基于参考资料回答，不要编造信息
2. 如果参考资料不足，坦诚说明
3. 回答要简洁、专业
4. 引用来源时说明是哪份文档"""},
                {"role": "user", "content": f"参考资料：\n{context}\n\n问题：{question}"}
            ])
        except Exception as e:
            print(f"Generate answer error: {e}")
            return f"根据知识库检索，关于「{question}」的信息如下：\n\n{context[:500]}..."
    
    def _chunk_text(self, text: str, chunk_size: int = 500, overlap: int = 50) -> list[str]:
        """Split text into chunks with overlap."""
        # Split by paragraphs first
        paragraphs = text.split("\n\n")
        
        chunks = []
        current_chunk = ""
        
        for para in paragraphs:
            if len(current_chunk) + len(para) > chunk_size:
                if current_chunk:
                    chunks.append(current_chunk.strip())
                current_chunk = para
            else:
                current_chunk += "\n\n" + para if current_chunk else para
        
        if current_chunk:
            chunks.append(current_chunk.strip())
        
        # If no chunks, split by character count
        if not chunks:
            for i in range(0, len(text), chunk_size - overlap):
                chunk = text[i:i + chunk_size]
                if chunk:
                    chunks.append(chunk)
        
        return chunks if chunks else [text]
    
    def _mock_response(self, request: RAGQueryRequest) -> RAGQueryResponse:
        """Return mock response when embedding fails."""
        return RAGQueryResponse(
            answer=f"关于「{request.question}」的回答：这是一个模拟回答，请确保API Key配置正确以获取真实结果。",
            sources=[],
            cached=False,
            tokens_used=0,
        )
    
    def _mock_interview_questions(self, skills: list[str], position: str, difficulty: str) -> list[str]:
        """Return mock interview questions."""
        skill = skills[0] if skills else "技术"
        return [
            f"请介绍一下你在项目中是如何使用{skill}的？",
            f"{skill}的核心原理是什么？",
            f"如果让你设计一个高并发系统，你会如何使用{skill}？",
        ]


rag_service = RAGService()
