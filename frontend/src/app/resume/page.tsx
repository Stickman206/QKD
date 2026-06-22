"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Upload,
  FileText,
  Wand2,
  Download,
  Copy,
  Sparkles,
  Github,
  FolderOpen,
  ArrowRight,
  ArrowLeft,
  Check,
  User,
} from "lucide-react";
import { api } from "@/lib/api";
import type {
  ResumeOptimizeResponse,
  ResumeGenerationStatus,
  GitHubProject,
  Position,
} from "@/types";

export default function ResumePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">智能简历工坊</h1>
        <p className="text-muted-foreground">
          通过AI生成专属简历，或优化现有简历
        </p>
      </div>

      <Tabs defaultValue="generate" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="generate" className="flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            生成简历
          </TabsTrigger>
          <TabsTrigger value="optimize" className="flex items-center gap-2">
            <Wand2 className="h-4 w-4" />
            简历优化
          </TabsTrigger>
        </TabsList>

        <TabsContent value="generate">
          <ResumeGenerator />
        </TabsContent>

        <TabsContent value="optimize">
          <ResumeOptimizer />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ===== Resume Generator Component =====

function ResumeGenerator() {
  const [step, setStep] = useState<"select" | "qa" | "github" | "project" | "result">("select");
  const [position, setPosition] = useState<Position>("backend");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [generationStatus, setGenerationStatus] = useState<ResumeGenerationStatus | null>(null);
  const [currentAnswer, setCurrentAnswer] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [githubProjects, setGithubProjects] = useState<GitHubProject[]>([]);
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [generatedResume, setGeneratedResume] = useState<string | null>(null);

  // Local project form
  const [projectForm, setProjectForm] = useState({
    project_name: "",
    project_description: "",
    tech_stack: "",
    role: "",
    achievements: "",
  });

  const handleStartGeneration = async () => {
    setLoading(true);
    try {
      const result = await api.resume.startGeneration(position);
      setSessionId(result.session_id);
      setGenerationStatus(result);
      setStep("qa");
    } catch (error) {
      console.error("Failed to start generation:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = async () => {
    if (!sessionId || !currentAnswer.trim()) return;

    setLoading(true);
    try {
      const result = await api.resume.answerQuestion(sessionId, currentAnswer);

      if (result.status === "need_github") {
        setStep("github");
      } else if (result.status === "need_project_info") {
        setStep("project");
      } else if (result.status === "completed") {
        setGeneratedResume(result.resume?.content || "");
        setStep("result");
      } else {
        setGenerationStatus(result);
      }

      setCurrentAnswer("");
    } catch (error) {
      console.error("Failed to submit answer:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleGithubSubmit = async () => {
    if (!sessionId || !githubUrl.trim()) return;

    setLoading(true);
    try {
      const result = await api.resume.setGithubUrl(sessionId, githubUrl);
      setGithubProjects(result.projects || []);
    } catch (error) {
      console.error("Failed to analyze GitHub:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectProject = async (projectName: string) => {
    if (!sessionId) return;

    try {
      await api.resume.addGithubProject(sessionId, projectName);
      setSelectedProjects([...selectedProjects, projectName]);
    } catch (error) {
      console.error("Failed to add project:", error);
    }
  };

  const handleGithubContinue = async () => {
    if (!sessionId) return;

    setLoading(true);
    try {
      const result = await api.resume.answerQuestion(sessionId, "github_projects_selected");
      if (result.status === "completed") {
        setGeneratedResume(result.resume?.content || "");
        setStep("result");
      } else {
        setGenerationStatus(result);
        setStep("qa");
      }
    } catch (error) {
      console.error("Failed to continue:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLocalProjectSubmit = async () => {
    if (!sessionId) return;

    setLoading(true);
    try {
      await api.resume.setLocalProject(sessionId, projectForm);
      const result = await api.resume.answerQuestion(sessionId, "local_project_added");
      if (result.status === "completed") {
        setGeneratedResume(result.resume?.content || "");
        setStep("result");
      } else {
        setGenerationStatus(result);
        setStep("qa");
      }
    } catch (error) {
      console.error("Failed to submit project:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (generatedResume) {
      navigator.clipboard.writeText(generatedResume);
    }
  };

  // Step 1: Select position
  if (step === "select") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>选择目标岗位</CardTitle>
          <CardDescription>AI将根据岗位要求生成针对性简历</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {[
              { value: "frontend", label: "前端开发", icon: "🎨" },
              { value: "backend", label: "后端开发", icon: "⚙️" },
              { value: "fullstack", label: "全栈开发", icon: "🔄" },
              { value: "ai", label: "AI工程师", icon: "🤖" },
            ].map((pos) => (
              <Card
                key={pos.value}
                className={`cursor-pointer transition-all hover:shadow-md ${
                  position === pos.value ? "border-primary bg-primary/5" : ""
                }`}
                onClick={() => setPosition(pos.value as Position)}
              >
                <CardContent className="p-4 text-center">
                  <div className="text-3xl mb-2">{pos.icon}</div>
                  <div className="font-medium">{pos.label}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Button className="w-full" onClick={handleStartGeneration} disabled={loading}>
            {loading ? "准备中..." : "开始生成简历"}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Step 2: Q&A flow
  if (step === "qa" && generationStatus?.current_question) {
    const question = generationStatus.current_question;
    const progress = ((generationStatus.current_step || 0) / (generationStatus.total_steps || 1)) * 100;

    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>信息收集</CardTitle>
            <Badge variant="outline">
              {generationStatus.current_step + 1} / {generationStatus.total_steps}
            </Badge>
          </div>
          <div className="w-full bg-muted rounded-full h-2">
            <div
              className="bg-primary h-2 rounded-full transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 bg-muted rounded-lg">
            <p className="font-medium">{question.question}</p>
            {question.placeholder && (
              <p className="text-sm text-muted-foreground mt-1">{question.placeholder}</p>
            )}
          </div>

          {question.type === "select" && question.options ? (
            <div className="space-y-2">
              {question.options.map((option) => (
                <Button
                  key={option}
                  variant="outline"
                  className="w-full justify-start"
                  onClick={() => {
                    setCurrentAnswer(option);
                    setTimeout(() => handleAnswer(), 100);
                  }}
                >
                  {option}
                </Button>
              ))}
            </div>
          ) : question.type === "textarea" ? (
            <Textarea
              placeholder={question.placeholder}
              value={currentAnswer}
              onChange={(e) => setCurrentAnswer(e.target.value)}
              className="min-h-[120px]"
            />
          ) : (
            <Input
              placeholder={question.placeholder}
              value={currentAnswer}
              onChange={(e) => setCurrentAnswer(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAnswer()}
            />
          )}

          {question.type !== "select" && (
            <Button className="w-full" onClick={handleAnswer} disabled={!currentAnswer.trim() || loading}>
              {loading ? "提交中..." : "下一步"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  // Step 3: GitHub URL
  if (step === "github") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Github className="h-5 w-5" />
            GitHub 项目分析
          </CardTitle>
          <CardDescription>提供GitHub仓库URL，AI将自动分析你的项目</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="https://github.com/username"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
            />
            <Button onClick={handleGithubSubmit} disabled={!githubUrl.trim() || loading}>
              {loading ? "分析中..." : "分析"}
            </Button>
          </div>

          {githubProjects.length > 0 && (
            <div className="space-y-4">
              <p className="text-sm font-medium">找到以下项目，请选择要添加到简历的项目：</p>
              {githubProjects.map((project) => (
                <Card
                  key={project.name}
                  className={`cursor-pointer transition-all ${
                    selectedProjects.includes(project.name) ? "border-primary bg-primary/5" : ""
                  }`}
                  onClick={() => handleSelectProject(project.name)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{project.name}</p>
                        <p className="text-sm text-muted-foreground">{project.description}</p>
                        <div className="flex gap-2 mt-2">
                          <Badge variant="outline">{project.language}</Badge>
                          {project.topics.slice(0, 3).map((topic) => (
                            <Badge key={topic} variant="secondary">{topic}</Badge>
                          ))}
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm">⭐ {project.stars}</p>
                        {selectedProjects.includes(project.name) && (
                          <Check className="h-5 w-5 text-primary mt-1" />
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep("qa")}>
                  <ArrowLeft className="mr-2 h-4 w-4" />
                  返回
                </Button>
                <Button className="flex-1" onClick={handleGithubContinue} disabled={loading}>
                  {loading ? "处理中..." : "继续"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {githubProjects.length === 0 && (
            <Button variant="outline" onClick={() => setStep("qa")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              跳过，返回问答
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  // Step 4: Local project
  if (step === "project") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FolderOpen className="h-5 w-5" />
            项目信息
          </CardTitle>
          <CardDescription>描述你的项目经历</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>项目名称</Label>
            <Input
              placeholder="例如：电商平台后端系统"
              value={projectForm.project_name}
              onChange={(e) => setProjectForm({ ...projectForm, project_name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>项目描述</Label>
            <Textarea
              placeholder="简要描述项目的功能和目标..."
              value={projectForm.project_description}
              onChange={(e) => setProjectForm({ ...projectForm, project_description: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>技术栈</Label>
            <Input
              placeholder="例如：Python, FastAPI, PostgreSQL, Redis"
              value={projectForm.tech_stack}
              onChange={(e) => setProjectForm({ ...projectForm, tech_stack: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>你的角色</Label>
            <Input
              placeholder="例如：后端开发工程师"
              value={projectForm.role}
              onChange={(e) => setProjectForm({ ...projectForm, role: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label>主要成果</Label>
            <Textarea
              placeholder="例如：优化了查询性能，QPS从1000提升到5000..."
              value={projectForm.achievements}
              onChange={(e) => setProjectForm({ ...projectForm, achievements: e.target.value })}
            />
          </div>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setStep("qa")}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              返回
            </Button>
            <Button
              className="flex-1"
              onClick={handleLocalProjectSubmit}
              disabled={!projectForm.project_name.trim() || loading}
            >
              {loading ? "提交中..." : "继续"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Step 5: Result
  if (step === "result" && generatedResume) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Check className="h-5 w-5 text-green-500" />
                简历生成完成
              </CardTitle>
              <CardDescription>
                简历已生成，用户画像已保存到知识库
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleCopy}>
                <Copy className="h-4 w-4 mr-1" />
                复制
              </Button>
              <Button variant="outline" size="sm">
                <Download className="h-4 w-4 mr-1" />
                导出PDF
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="p-6 bg-muted rounded-lg whitespace-pre-wrap">{generatedResume}</div>

          <div className="mt-4 flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setStep("select");
                setSessionId(null);
                setGenerationStatus(null);
                setGeneratedResume(null);
              }}
            >
              重新生成
            </Button>
            <Button className="flex-1">
              <User className="mr-2 h-4 w-4" />
              查看用户画像
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return null;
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

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Left: Input */}
      <Card>
        <CardHeader>
          <CardTitle>简历内容</CardTitle>
          <CardDescription>上传文件或粘贴文本</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="border-2 border-dashed rounded-lg p-6 text-center">
            <Upload className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
            <Label htmlFor="resume-upload" className="cursor-pointer">
              <span className="text-primary font-medium">点击上传</span>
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
            className="min-h-[200px]"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />

          <Button className="w-full" onClick={handleOptimize} disabled={!content.trim() || loading}>
            <Wand2 className="mr-2 h-4 w-4" />
            {loading ? "优化中..." : "AI优化简历"}
          </Button>
        </CardContent>
      </Card>

      {/* Right: Preview */}
      <Card>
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
                <Button variant="outline" size="sm">
                  <Download className="h-4 w-4 mr-1" />
                  PDF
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
                  <div key={i} className="p-3 bg-muted rounded-lg space-y-1">
                    <Badge variant="outline">{s.section}</Badge>
                    <p className="text-sm text-red-500 line-through">{s.original}</p>
                    <p className="text-sm text-green-600">{s.improved}</p>
                    <p className="text-xs text-muted-foreground">{s.reason}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold text-sm">优化后内容</h4>
                <div className="p-4 bg-muted rounded-lg whitespace-pre-wrap text-sm">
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
