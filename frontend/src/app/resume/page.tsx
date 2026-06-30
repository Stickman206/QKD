"use client";

import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Upload,
  FileText,
  Wand2,
  Download,
  Copy,
  Sparkles,
  Send,
  Bot,
  User,
  Loader2,
  Check,
  History,
  Clock,
  ArrowRight,
  Github,
  FolderOpen,
  Plus,
  X,
  Edit,
} from "lucide-react";
import { api } from "@/lib/api";
import type { ResumeOptimizeResponse, Position } from "@/types";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  resumeContent?: string;
  showActions?: boolean;
}

interface Session {
  session_id: string;
  position: string;
  status: string;
  message_count: number;
  has_resume: boolean;
  created_at: string;
  preview: string;
}

interface Project {
  id: string;
  name: string;
  description: string;
  tech_stack: string[];
  role: string;
  achievements: string[];
  github_url?: string;
  source: "github" | "local";
}

export default function ResumePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold gradient-text">智能简历工坊</h1>
        <p className="text-muted-foreground">
          通过AI对话生成专属简历，支持导入GitHub项目
        </p>
      </div>

      <Tabs defaultValue="generate" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="generate" className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            AI对话生成
          </TabsTrigger>
          <TabsTrigger value="optimize" className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" />
            简历优化
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            历史对话
          </TabsTrigger>
        </TabsList>

        <TabsContent value="generate">
          <ResumeGenerator />
        </TabsContent>

        <TabsContent value="optimize">
          <ResumeOptimizer />
        </TabsContent>

        <TabsContent value="history">
          <SessionHistory />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ===== Session History Component =====

function SessionHistory() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [sessionDetail, setSessionDetail] = useState<any>(null);

  useEffect(() => {
    loadSessions();
  }, []);

  const loadSessions = async () => {
    try {
      const data = await api.resume.listSessions() as Session[];
      setSessions(data);
    } catch (error) {
      console.error("Failed to load sessions:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadSessionDetail = async (sessionId: string) => {
    try {
      const detail = await api.resume.getGenerationStatus(sessionId);
      setSessionDetail(detail);
      setSelectedSession(sessionId);
    } catch (error) {
      console.error("Failed to load session detail:", error);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString("zh-CN");
  };

  if (loading) {
    return (
      <Card className="glass-card">
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
        </CardContent>
      </Card>
    );
  }

  if (selectedSession && sessionDetail) {
    return (
      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>对话详情</CardTitle>
              <CardDescription>会话ID: {selectedSession}</CardDescription>
            </div>
            <Button variant="outline" onClick={() => setSelectedSession(null)}>
              返回列表
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px]">
            <div className="space-y-4">
              {sessionDetail.messages?.map((msg: any, index: number) => (
                <div
                  key={index}
                  className={`flex gap-3 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <div
                    className={`max-w-[80%] rounded-lg p-3 ${
                      msg.role === "user"
                        ? "bg-cyan-400/10 border border-cyan-400/20"
                        : "bg-white/[0.03] border border-white/5"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                  </div>
                  {msg.role === "user" && (
                    <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="glass-card">
      <CardHeader>
        <CardTitle>历史对话</CardTitle>
        <CardDescription>查看之前的简历生成对话记录</CardDescription>
      </CardHeader>
      <CardContent>
        {sessions.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <History className="h-12 w-12 mx-auto mb-4" />
            <p>暂无历史对话</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((session) => (
              <Card
                key={session.session_id}
                className="glass-card cursor-pointer hover:border-cyan-400/30 transition-all"
                onClick={() => loadSessionDetail(session.session_id)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Bot className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{session.position}</span>
                          <Badge variant={session.status === "completed" ? "default" : "secondary"}>
                            {session.status === "completed" ? "已完成" : "进行中"}
                          </Badge>
                          {session.has_resume && (
                            <Badge variant="outline">
                              <FileText className="h-3 w-3 mr-1" />
                              已生成简历
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {session.preview}...
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="h-4 w-4" />
                      {formatDate(session.created_at)}
                      <ArrowRight className="h-4 w-4" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ===== Resume Generator Component =====

function ResumeGenerator() {
  const [step, setStep] = useState<"select" | "chat">("select");
  const [position, setPosition] = useState<Position>("backend");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [resumeContent, setResumeContent] = useState<string>("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [showProjectDialog, setShowProjectDialog] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleStartChat = async () => {
    setLoading(true);
    try {
      const result = await api.resume.startGeneration(position) as { session_id: string; message?: string };
      setSessionId(result.session_id);
      setMessages([
        { role: "assistant", content: result.message || "让我们开始吧！", timestamp: new Date() },
      ]);
      setStep("chat");
    } catch (error) {
      console.error("Failed to start:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async () => {
    if (!sessionId || !inputValue.trim() || loading) return;

    const userMessage = inputValue.trim();
    setInputValue("");
    setMessages((prev) => [...prev, { role: "user", content: userMessage, timestamp: new Date() }]);
    setLoading(true);

    try {
      const result = await api.resume.chat(sessionId, userMessage) as { status: string; message?: string; resume?: { content?: string } };

      if (result.status === "completed") {
        const resumeText = result.resume?.content || "";
        setResumeContent(resumeText);
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: result.message || "简历已生成完成！",
            timestamp: new Date(),
            resumeContent: resumeText,
            showActions: true,
          },
        ]);
      } else {
        setMessages((prev) => [...prev, { role: "assistant", content: result.message || "请继续回答", timestamp: new Date() }]);
      }
    } catch (error) {
      console.error("Failed to send message:", error);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "抱歉，出现了错误，请重试。", timestamp: new Date() },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const handleExportMd = (content: string) => {
    const blob = new Blob([content], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "resume.md";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = async (content: string) => {
    setLoading(true);
    try {
      const blob = await api.resume.exportPdfFromContent(content);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "resume.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export PDF:", error);
      alert("导出PDF失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  const handleAddProject = (project: Project) => {
    setProjects((prev) => [...prev, project]);
    setShowProjectDialog(false);
    // 自动发送项目信息到聊天
    const projectMsg = `我添加了一个项目：${project.name}\n描述：${project.description}\n技术栈：${project.tech_stack.join(", ")}\n角色：${project.role}\n成果：${project.achievements.join(", ")}`;
    setInputValue(projectMsg);
  };

  const handleRemoveProject = (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
  };

  const handleRestart = () => {
    setStep("select");
    setSessionId(null);
    setMessages([]);
    setResumeContent("");
    setProjects([]);
  };

  // 选择岗位页面
  if (step === "select") {
    return (
      <Card className="glass-card">
        <CardHeader>
          <CardTitle>开始创建简历</CardTitle>
          <CardDescription>选择目标岗位，AI将通过对话帮助你生成专业简历</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {[
              { value: "frontend", label: "前端开发", icon: "🎨", desc: "React/Vue/TypeScript" },
              { value: "backend", label: "后端开发", icon: "⚙️", desc: "Java/Go/Python" },
              { value: "fullstack", label: "全栈开发", icon: "🔄", desc: "前后端兼顾" },
              { value: "ai", label: "AI工程师", icon: "🤖", desc: "LLM/ML/深度学习" },
            ].map((pos) => (
              <Card
                key={pos.value}
                className={`glass-card cursor-pointer transition-all hover:border-cyan-400/30 ${
                  position === pos.value ? "border-cyan-400/50 bg-cyan-400/5" : ""
                }`}
                onClick={() => setPosition(pos.value as Position)}
              >
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="text-3xl">{pos.icon}</div>
                    <div>
                      <div className="font-medium">{pos.label}</div>
                      <div className="text-sm text-muted-foreground">{pos.desc}</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Button className="w-full" onClick={handleStartChat} disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                准备中...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                开始AI对话
              </>
            )}
          </Button>
        </CardContent>
      </Card>
    );
  }

  // 聊天页面 - 左右分栏布局
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[calc(100vh-250px)]">
      {/* 左侧：聊天区 */}
      <Card className="glass-card lg:col-span-2 flex flex-col">
        <CardHeader className="border-b py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-primary" />
              <CardTitle className="text-lg">简历顾问</CardTitle>
              <Badge variant="outline">
                {position === "frontend" && "前端开发"}
                {position === "backend" && "后端开发"}
                {position === "fullstack" && "全栈开发"}
                {position === "ai" && "AI工程师"}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setShowProjectDialog(true)}>
                <Plus className="h-4 w-4 mr-1" />
                添加项目
              </Button>
              <Button variant="outline" size="sm" onClick={handleRestart}>
                重新开始
              </Button>
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="flex-1 p-0 overflow-hidden flex flex-col">
          {/* 消息区 */}
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              {messages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex gap-3 ${
                    msg.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  {msg.role === "assistant" && (
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <div className={`max-w-[80%] ${msg.role === "user" ? "order-1" : ""}`}>
                    <div
                      className={`rounded-lg p-3 ${
                        msg.role === "user"
                          ? "bg-cyan-400/10 border border-cyan-400/20"
                          : "bg-white/[0.03] border border-white/5"
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                    </div>
                    <div className={`text-xs text-muted-foreground mt-1 ${msg.role === "user" ? "text-right" : ""}`}>
                      {msg.timestamp.toLocaleTimeString("zh-CN")}
                    </div>
                    
                    {/* 导出按钮 */}
                    {msg.showActions && msg.resumeContent && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => handleCopy(msg.resumeContent!)}>
                          <Copy className="h-4 w-4 mr-1" />
                          复制
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => handleExportMd(msg.resumeContent!)}>
                          <FileText className="h-4 w-4 mr-1" />
                          导出MD
                        </Button>
                        <Button variant="default" size="sm" onClick={() => handleExportPdf(msg.resumeContent!)} disabled={loading}>
                          <Download className="h-4 w-4 mr-1" />
                          {loading ? "导出中..." : "导出PDF"}
                        </Button>
                      </div>
                    )}
                  </div>
                  {msg.role === "user" && (
                    <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 order-2">
                      <User className="h-4 w-4" />
                    </div>
                  )}
                </div>
              ))}
              {loading && (
                <div className="flex gap-3 justify-start">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-3">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                      <span className="text-sm">思考中...</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* 项目标签区 */}
          {projects.length > 0 && (
            <div className="border-t px-4 py-2">
              <div className="flex flex-wrap gap-2">
                {projects.map((project) => (
                  <Badge key={project.id} variant="secondary" className="flex items-center gap-1">
                    {project.source === "github" ? <Github className="h-3 w-3" /> : <FolderOpen className="h-3 w-3" />}
                    {project.name}
                    <button
                      onClick={() => handleRemoveProject(project.id)}
                      className="ml-1 hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* 输入区 */}
          <div className="border-t p-4">
            <div className="flex gap-2">
              <Textarea
                placeholder="输入你的回答..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                className="min-h-[60px] resize-none bg-white/[0.03] border-white/5"
                disabled={loading}
              />
              <Button
                onClick={handleSendMessage}
                disabled={!inputValue.trim() || loading}
                className="px-4"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              按 Enter 发送，Shift + Enter 换行
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 右侧：简历预览 */}
      <Card className="glass-card flex flex-col">
        <CardHeader className="border-b py-3">
          <CardTitle className="text-lg">简历预览</CardTitle>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden p-0">
          <ScrollArea className="h-full p-4">
            {resumeContent ? (
              <div className="prose prose-sm max-w-none">
                <pre className="whitespace-pre-wrap text-sm">{resumeContent}</pre>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <FileText className="h-12 w-12 mb-4" />
                <p className="text-sm">开始对话后，简历将在这里实时预览</p>
              </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* 项目添加对话框 */}
      {showProjectDialog && (
        <ProjectDialog
          onClose={() => setShowProjectDialog(false)}
          onAdd={handleAddProject}
        />
      )}
    </div>
  );
}

// ===== 项目添加对话框 =====

function ProjectDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (project: Project) => void }) {
  const [source, setSource] = useState<"github" | "local">("local");
  const [githubUrl, setGithubUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    tech_stack: "",
    role: "",
    achievements: "",
  });

  const handleGithubImport = async () => {
    if (!githubUrl.trim()) return;
    setLoading(true);
    // Mock GitHub import
    setTimeout(() => {
      const project: Project = {
        id: Date.now().toString(),
        name: githubUrl.split("/").pop() || "github-project",
        description: "从GitHub导入的项目",
        tech_stack: ["TypeScript", "React", "Node.js"],
        role: "开发者",
        achievements: ["获得100+ Stars"],
        github_url: githubUrl,
        source: "github",
      };
      onAdd(project);
      setLoading(false);
    }, 1000);
  };

  const handleLocalSubmit = () => {
    if (!form.name.trim()) return;
    const project: Project = {
      id: Date.now().toString(),
      name: form.name,
      description: form.description,
      tech_stack: form.tech_stack.split(",").map((s) => s.trim()).filter(Boolean),
      role: form.role,
      achievements: form.achievements.split(",").map((s) => s.trim()).filter(Boolean),
      source: "local",
    };
    onAdd(project);
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <Card className="glass-card w-[500px] max-h-[80vh] overflow-auto">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>添加项目</CardTitle>
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Button
              variant={source === "github" ? "default" : "outline"}
              onClick={() => setSource("github")}
              className="flex-1"
            >
              <Github className="h-4 w-4 mr-2" />
              GitHub导入
            </Button>
            <Button
              variant={source === "local" ? "default" : "outline"}
              onClick={() => setSource("local")}
              className="flex-1"
            >
              <FolderOpen className="h-4 w-4 mr-2" />
              本地项目
            </Button>
          </div>

          {source === "github" ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>GitHub仓库URL</Label>
                <Input
                  placeholder="https://github.com/username/repo"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  className="bg-white/[0.03] border-white/5"
                />
              </div>
              <Button onClick={handleGithubImport} disabled={!githubUrl.trim() || loading} className="w-full">
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    导入中...
                  </>
                ) : (
                  "导入项目"
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>项目名称 *</Label>
                <Input
                  placeholder="例如：电商平台后端"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="bg-white/[0.03] border-white/5"
                />
              </div>
              <div className="space-y-2">
                <Label>项目描述</Label>
                <Textarea
                  placeholder="简要描述项目功能和目标..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="bg-white/[0.03] border-white/5"
                />
              </div>
              <div className="space-y-2">
                <Label>技术栈（逗号分隔）</Label>
                <Input
                  placeholder="Python, FastAPI, PostgreSQL, Redis"
                  value={form.tech_stack}
                  onChange={(e) => setForm({ ...form, tech_stack: e.target.value })}
                  className="bg-white/[0.03] border-white/5"
                />
              </div>
              <div className="space-y-2">
                <Label>你的角色</Label>
                <Input
                  placeholder="例如：后端开发工程师"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="bg-white/[0.03] border-white/5"
                />
              </div>
              <div className="space-y-2">
                <Label>主要成果（逗号分隔）</Label>
                <Textarea
                  placeholder="QPS提升50%, 用户量增长10倍..."
                  value={form.achievements}
                  onChange={(e) => setForm({ ...form, achievements: e.target.value })}
                  className="bg-white/[0.03] border-white/5"
                />
              </div>
              <Button onClick={handleLocalSubmit} disabled={!form.name.trim()} className="w-full">
                添加项目
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ===== Resume Optimizer Component =====

function ResumeOptimizer() {
  const [content, setContent] = useState("");
  const [optimized, setOptimized] = useState<ResumeOptimizeResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const result = await api.resume.upload(file);
      setContent(result.content);
    } catch (error) {
      console.error("Upload failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleOptimize = async () => {
    if (!content.trim()) return;

    setLoading(true);
    try {
      const result = await api.resume.optimize({
        content,
        target_position: "backend",
        optimize_level: "star",
      });
      setOptimized(result);
    } catch (error) {
      console.error("Optimize failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (optimized) {
      navigator.clipboard.writeText(optimized.optimized);
    }
  };

  const handleExportPdf = async () => {
    if (!optimized) return;
    
    setLoading(true);
    try {
      const blob = await api.resume.exportPdfFromContent(optimized.optimized);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "resume.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to export PDF:", error);
      alert("导出PDF失败，请重试");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="glass-card">
        <CardHeader>
          <CardTitle>简历内容</CardTitle>
          <CardDescription>上传文件或粘贴文本</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="border-2 border-dashed border-white/10 rounded-lg p-6 text-center">
            <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <Label htmlFor="resume-upload" className="cursor-pointer">
              <span className="text-cyan-400 font-medium">点击上传</span>
              <span className="text-muted-foreground"> 或拖拽文件</span>
            </Label>
            <Input
              id="resume-upload"
              type="file"
              accept=".pdf,.doc,.docx,.txt"
              className="hidden"
              onChange={handleFileUpload}
            />
            <p className="text-xs text-muted-foreground mt-2">支持 PDF、Word、TXT</p>
          </div>

          <Textarea
            placeholder="或直接粘贴简历内容..."
            className="min-h-[200px] bg-white/[0.03] border-white/5"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          <Button className="w-full" onClick={handleOptimize} disabled={!content.trim() || loading}>
            <Wand2 className="mr-2 h-4 w-4" />
            {loading ? "优化中..." : "AI优化简历"}
          </Button>
        </CardContent>
      </Card>

      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>优化结果</CardTitle>
              <CardDescription>STAR法则优化</CardDescription>
            </div>
            {optimized && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={handleCopy}>
                  <Copy className="h-4 w-4 mr-1" />
                  复制
                </Button>
                <Button variant="outline" size="sm" onClick={handleExportPdf} disabled={loading}>
                  <Download className="h-4 w-4 mr-1" />
                  {loading ? "导出中..." : "PDF"}
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {optimized ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="font-semibold text-sm">优化建议</h4>
                {optimized.suggestions.map((s, i) => (
                  <div key={i} className="p-3 bg-white/[0.03] border border-white/5 rounded-lg space-y-1">
                    <Badge variant="outline">{s.section}</Badge>
                    <p className="text-sm text-red-400 line-through">{s.original}</p>
                    <p className="text-sm text-emerald-400">{s.improved}</p>
                    <p className="text-xs text-muted-foreground">{s.reason}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-sm">优化后内容</h4>
                <div className="p-4 bg-white/[0.03] border border-white/5 rounded-lg whitespace-pre-wrap text-sm">
                  {optimized.optimized}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground">
              <FileText className="h-16 w-16 mb-4" />
              <p>输入简历内容后点击"AI优化简历"</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
