"use client";

import { useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, Upload, FileText, Trash2, BookOpen } from "lucide-react";
import { api } from "@/lib/api";
import type { RAGQueryResponse, DocumentInfo } from "@/types";

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: RAGQueryResponse["sources"];
}

export default function QAPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [documents, setDocuments] = useState<DocumentInfo[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = { role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const response = await api.rag.query({
        question: input,
        top_k: 3,
        use_cache: true,
      });

      const assistantMessage: Message = {
        role: "assistant",
        content: response.answer,
        sources: response.sources,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("Query failed:", error);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "抱歉，查询失败，请稍后重试。" },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      await api.rag.uploadDocument(file);
      // Refresh document list
      const docs = await api.rag.listDocuments();
      setDocuments(docs);
    } catch (error) {
      console.error("Upload failed:", error);
    }
  };

  const handleDeleteDocument = async (id: string) => {
    try {
      await api.rag.deleteDocument(id);
      setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    } catch (error) {
      console.error("Delete failed:", error);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">RAG智能题库</h1>
        <p className="text-muted-foreground">
          上传技术文档，构建知识库，检索增强生成精准答案
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        {/* 左侧：文档管理 */}
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-lg">知识库文档</CardTitle>
            <CardDescription>上传技术文档构建知识库</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                className="hidden"
                onChange={handleFileUpload}
              />
              <Button
                variant="outline"
                className="w-full"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 mr-2" />
                上传文档
              </Button>
            </div>

            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {documents.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <BookOpen className="h-8 w-8 mx-auto mb-2" />
                    <p className="text-sm">暂无文档</p>
                  </div>
                ) : (
                  documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-2 bg-muted rounded-lg"
                    >
                      <div className="flex items-center gap-2">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm truncate">{doc.filename}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteDocument(doc.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* 右侧：问答区 */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>智能问答</CardTitle>
            <CardDescription>基于知识库的RAG问答</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 消息列表 */}
            <ScrollArea className="h-[400px] border rounded-lg p-4">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <BookOpen className="h-16 w-16 mb-4" />
                  <p>上传文档后开始提问</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg, i) => (
                    <div
                      key={i}
                      className={`flex ${
                        msg.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[80%] p-3 rounded-lg ${
                          msg.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-2 pt-2 border-t space-y-1">
                            <p className="text-xs font-semibold">参考来源：</p>
                            {msg.sources.map((s, j) => (
                              <div key={j} className="text-xs">
                                <Badge variant="outline" className="mr-1">
                                  {s.document}
                                </Badge>
                                <span className="text-muted-foreground">
                                  相关度: {(s.relevance_score * 100).toFixed(0)}%
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {loading && (
                    <div className="flex justify-start">
                      <div className="bg-muted p-3 rounded-lg">
                        <p className="animate-pulse">思考中...</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>

            {/* 输入区 */}
            <div className="flex gap-2">
              <Textarea
                placeholder="输入问题..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                className="min-h-[60px]"
              />
              <Button onClick={handleSend} disabled={!input.trim() || loading}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
