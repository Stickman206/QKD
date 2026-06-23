"use client";

import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import {
  Mic,
  MicOff,
  Play,
  Square,
  Clock,
  Zap,
  Volume2,
  Bot,
  User,
  Loader2,
  CheckCircle,
  XCircle,
  ArrowRight,
  BarChart3,
  Brain,
  Target,
  Lightbulb,
} from "lucide-react";
import { api } from "@/lib/api";

interface UserProfile {
  name: string;
  position: string;
  skills: string[];
  experience_years: number;
  projects: string[];
}

interface InterviewQuestion {
  id: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  question: string;
  context: string; // 为什么问这个问题
  key_points: string[]; // 考察要点
}

interface Message {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  score?: number;
  feedback?: string;
}

interface DimensionScore {
  name: string;
  score: number;
  icon: React.ReactNode;
}

export default function InterviewPage() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [interviewType, setInterviewType] = useState<"technical" | "project" | "comprehensive">("technical");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [status, setStatus] = useState<"setup" | "active" | "ended">("setup");
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<InterviewQuestion | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [duration, setDuration] = useState(0);
  const [overallScore, setOverallScore] = useState<number | null>(null);
  const [dimensionScores, setDimensionScores] = useState<DimensionScore[]>([]);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadUserProfile();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadUserProfile = async () => {
    // 模拟从API获取用户画像
    setUserProfile({
      name: "张三",
      position: "后端开发工程师",
      skills: ["Python", "FastAPI", "Redis", "MySQL", "Docker"],
      experience_years: 3,
      projects: ["电商平台后端", "用户系统重构"],
    });
  };

  const handleStartInterview = async () => {
    if (!userProfile) return;

    setStatus("active");
    setLoading(true);

    // 模拟生成第一个问题
    setTimeout(() => {
      const firstQuestion = generateQuestion(userProfile, interviewType, difficulty);
      setCurrentQuestion(firstQuestion);
      setMessages([
        {
          role: "assistant",
          content: `你好${userProfile.name}！我是今天的面试官。我看到你有${userProfile.experience_years}年${userProfile.position}经验，擅长${userProfile.skills.slice(0, 3).join("、")}等技术。

今天我们进行${interviewType === "technical" ? "技术" : interviewType === "project" ? "项目" : "综合"}面试，难度为${difficulty === "easy" ? "初级" : difficulty === "medium" ? "中级" : "高级"}。

让我们开始吧！

${firstQuestion.question}`,
          timestamp: new Date(),
        },
      ]);
      setLoading(false);

      // 开始计时
      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);
    }, 1500);
  };

  const generateQuestion = (profile: UserProfile, type: string, diff: string): InterviewQuestion => {
    // 根据用户技能和面试类型生成问题
    const skill = profile.skills[Math.floor(Math.random() * profile.skills.length)];
    
    const questions: InterviewQuestion[] = [
      {
        id: "1",
        category: skill,
        difficulty: diff as any,
        question: `请详细介绍一下你在项目中是如何使用${skill}的？遇到了哪些挑战，又是如何解决的？`,
        context: "考察实际项目经验和技术深度",
        key_points: ["实际应用场景", "问题分析能力", "解决方案"],
      },
      {
        id: "2",
        category: skill,
        difficulty: diff as any,
        question: `${skill}的核心原理是什么？请从底层实现的角度来解释。`,
        context: "考察技术理解深度",
        key_points: ["底层原理", "技术深度", "表达能力"],
      },
      {
        id: "3",
        category: skill,
        difficulty: diff as any,
        question: `如果让你设计一个高并发系统，你会如何使用${skill}？请描述你的架构设计思路。`,
        context: "考察系统设计能力",
        key_points: ["架构设计", "性能优化", "扩展性"],
      },
    ];

    return questions[Math.floor(Math.random() * questions.length)];
  };

  const handleSendMessage = async (content: string) => {
    if (!content.trim() || loading) return;

    const userMessage: Message = { role: "user", content, timestamp: new Date() };
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    // 模拟AI评分和追问
    setTimeout(() => {
      const score = Math.floor(Math.random() * 30) + 70; // 70-100
      const feedback = generateFeedback(score);
      const nextQuestion = userProfile ? generateQuestion(userProfile, interviewType, difficulty) : null;

      const assistantMessage: Message = {
        role: "assistant",
        content: `${feedback}\n\n${nextQuestion ? `下一个问题：\n\n${nextQuestion.question}` : "面试结束！"}`,
        timestamp: new Date(),
        score,
      };

      setMessages((prev) => [...prev, assistantMessage]);
      if (nextQuestion) setCurrentQuestion(nextQuestion);
      setLoading(false);
    }, 2000);
  };

  const generateFeedback = (score: number): string => {
    if (score >= 90) return "回答得非常好！思路清晰，理解深入。";
    if (score >= 80) return "回答不错，但可以再深入一些技术细节。";
    if (score >= 70) return "基本回答了问题，但缺乏一些深度。建议补充更多细节。";
    return "回答不够完整，建议重新整理思路。";
  };

  const handleEndInterview = () => {
    setStatus("ended");
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    // 生成面试报告
    const scores: DimensionScore[] = [
      { name: "技术深度", score: 82, icon: <Brain className="h-4 w-4" /> },
      { name: "表达能力", score: 75, icon: <Target className="h-4 w-4" /> },
      { name: "问题解决", score: 78, icon: <Lightbulb className="h-4 w-4" /> },
      { name: "项目经验", score: 85, icon: <BarChart3 className="h-4 w-4" /> },
    ];
    setDimensionScores(scores);
    setOverallScore(Math.round(scores.reduce((acc, s) => acc + s.score, 0) / scores.length));
  };

  const handleToggleListening = () => {
    setIsListening(!isListening);
    // 模拟语音识别
    if (!isListening) {
      setTimeout(() => {
        setIsListening(false);
        handleSendMessage("这是语音输入的答案...");
      }, 3000);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // 设置页面
  if (status === "setup") {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">语音面试</h1>
          <p className="text-muted-foreground">
            根据你的简历和目标岗位，进行针对性面试
          </p>
        </div>

        {/* 用户信息 */}
        {userProfile && (
          <Card>
            <CardContent className="py-4">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{userProfile.name}</span>
                    <Badge variant="outline">{userProfile.position}</Badge>
                    <Badge variant="secondary">{userProfile.experience_years}年经验</Badge>
                  </div>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {userProfile.skills.map((skill) => (
                      <Badge key={skill} variant="outline" className="text-xs">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 面试设置 */}
        <Card>
          <CardHeader>
            <CardTitle>面试设置</CardTitle>
            <CardDescription>选择面试类型和难度</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* 面试类型 */}
            <div className="space-y-2">
              <Label>面试类型</Label>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { value: "technical", label: "技术面试", desc: "考察技术深度" },
                  { value: "project", label: "项目面试", desc: "考察项目经验" },
                  { value: "comprehensive", label: "综合面试", desc: "全面评估" },
                ].map((type) => (
                  <Card
                    key={type.value}
                    className={`cursor-pointer transition-all ${
                      interviewType === type.value ? "border-primary bg-primary/5" : ""
                    }`}
                    onClick={() => setInterviewType(type.value as any)}
                  >
                    <CardContent className="p-4 text-center">
                      <div className="font-medium">{type.label}</div>
                      <div className="text-sm text-muted-foreground mt-1">{type.desc}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            {/* 难度选择 */}
            <div className="space-y-2">
              <Label>难度级别</Label>
              <div className="grid grid-cols-3 gap-4">
                {[
                  { value: "easy", label: "初级", desc: "基础概念" },
                  { value: "medium", label: "中级", desc: "深入原理" },
                  { value: "hard", label: "高级", desc: "架构设计" },
                ].map((diff) => (
                  <Card
                    key={diff.value}
                    className={`cursor-pointer transition-all ${
                      difficulty === diff.value ? "border-primary bg-primary/5" : ""
                    }`}
                    onClick={() => setDifficulty(diff.value as any)}
                  >
                    <CardContent className="p-4 text-center">
                      <div className="font-medium">{diff.label}</div>
                      <div className="text-sm text-muted-foreground mt-1">{diff.desc}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>

            <Button className="w-full" onClick={handleStartInterview} disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  准备中...
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" />
                  开始面试
                </>
              )}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 面试结束页面
  if (status === "ended" && overallScore !== null) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">面试报告</h1>
          <p className="text-muted-foreground">
            面试时长：{formatDuration(duration)}
          </p>
        </div>

        {/* 总分 */}
        <Card>
          <CardContent className="py-8 text-center">
            <div className="text-6xl font-bold text-primary">{overallScore}</div>
            <div className="text-muted-foreground mt-2">综合评分</div>
            <Badge className="mt-4" variant={overallScore >= 80 ? "default" : "secondary"}>
              {overallScore >= 90 ? "优秀" : overallScore >= 80 ? "良好" : "及格"}
            </Badge>
          </CardContent>
        </Card>

        {/* 维度评分 */}
        <Card>
          <CardHeader>
            <CardTitle>维度评分</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {dimensionScores.map((dim) => (
              <div key={dim.name} className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {dim.icon}
                    <span className="font-medium">{dim.name}</span>
                  </div>
                  <span className="font-semibold">{dim.score}</span>
                </div>
                <Progress value={dim.score} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* 改进建议 */}
        <Card>
          <CardHeader>
            <CardTitle>改进建议</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                <span>技术基础扎实，能够清晰解释核心概念</span>
              </li>
              <li className="flex items-start gap-2">
                <Lightbulb className="h-5 w-5 text-yellow-500 mt-0.5" />
                <span>建议多练习系统设计题目，提升架构能力</span>
              </li>
              <li className="flex items-start gap-2">
                <Target className="h-5 w-5 text-blue-500 mt-0.5" />
                <span>可以多准备一些项目中的难点和解决方案</span>
              </li>
            </ul>
          </CardContent>
        </Card>

        <div className="flex gap-4">
          <Button className="flex-1" onClick={() => setStatus("setup")}>
            再次面试
          </Button>
          <Button variant="outline" className="flex-1">
            查看详情
          </Button>
        </div>
      </div>
    );
  }

  // 面试进行中
  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 h-[calc(100vh-200px)]">
      {/* 左侧：面试对话 */}
      <Card className="lg:col-span-3 flex flex-col">
        <CardHeader className="border-b py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-primary" />
                <span className="font-semibold">AI面试官</span>
              </div>
              <Badge variant="outline">
                {interviewType === "technical" ? "技术面试" : interviewType === "project" ? "项目面试" : "综合面试"}
              </Badge>
              <Badge variant="secondary">
                {difficulty === "easy" ? "初级" : difficulty === "medium" ? "中级" : "高级"}
              </Badge>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-sm">
                <Clock className="h-4 w-4" />
                {formatDuration(duration)}
              </div>
              <Button variant="destructive" size="sm" onClick={handleEndInterview}>
                <Square className="h-4 w-4 mr-1" />
                结束面试
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 p-0 overflow-hidden flex flex-col">
          <ScrollArea className="flex-1 p-4">
            <div className="space-y-4">
              {messages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "assistant" && (
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <div className={`max-w-[80%] ${msg.role === "user" ? "order-1" : ""}`}>
                    <div
                      className={`rounded-lg p-3 ${
                        msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted"
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                    </div>
                    <div className={`text-xs text-muted-foreground mt-1 ${msg.role === "user" ? "text-right" : ""}`}>
                      {msg.timestamp.toLocaleTimeString("zh-CN")}
                      {msg.score && (
                        <Badge variant="outline" className="ml-2">
                          得分: {msg.score}
                        </Badge>
                      )}
                    </div>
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
                  <div className="bg-muted rounded-lg p-3">
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm">思考中...</span>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </ScrollArea>

          {/* 输入区 */}
          <div className="border-t p-4">
            <div className="flex gap-2">
              <Button
                variant={isListening ? "destructive" : "default"}
                size="lg"
                className="flex-1"
                onClick={handleToggleListening}
              >
                {isListening ? (
                  <>
                    <MicOff className="h-5 w-5 mr-2" />
                    停止录音
                  </>
                ) : (
                  <>
                    <Mic className="h-5 w-5 mr-2" />
                    按住说话
                  </>
                )}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground mt-2 text-center">
              {isListening ? "正在录音，请说话..." : "点击按钮开始语音回答"}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 右侧：实时信息 */}
      <div className="space-y-4">
        {/* 当前问题 */}
        {currentQuestion && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">当前问题</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{currentQuestion.category}</Badge>
                  <Badge variant="secondary">
                    {currentQuestion.difficulty === "easy" ? "简单" : currentQuestion.difficulty === "medium" ? "中等" : "困难"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{currentQuestion.context}</p>
                <div className="space-y-1">
                  <p className="text-xs font-medium">考察要点：</p>
                  {currentQuestion.key_points.map((point, i) => (
                    <div key={i} className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Target className="h-3 w-3" />
                      {point}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 语音状态 */}
        <Card>
          <CardContent className="py-4">
            <div className="flex flex-col items-center gap-2">
              <div
                className={`w-16 h-16 rounded-full flex items-center justify-center ${
                  isListening ? "bg-red-100 animate-pulse" : isSpeaking ? "bg-green-100" : "bg-muted"
                }`}
              >
                {isListening ? (
                  <Mic className="h-8 w-8 text-red-500" />
                ) : isSpeaking ? (
                  <Volume2 className="h-8 w-8 text-green-500" />
                ) : (
                  <Mic className="h-8 w-8 text-muted-foreground" />
                )}
              </div>
              <span className="text-sm text-muted-foreground">
                {isListening ? "正在听..." : isSpeaking ? "AI正在说话" : "等待输入"}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 面试统计 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">面试统计</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>已回答</span>
              <span className="font-medium">{messages.filter((m) => m.role === "user").length} 题</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>平均得分</span>
              <span className="font-medium">
                {messages.filter((m) => m.score).length > 0
                  ? Math.round(
                      messages.filter((m) => m.score).reduce((acc, m) => acc + (m.score || 0), 0) /
                        messages.filter((m) => m.score).length
                    )
                  : "-"}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>面试时长</span>
              <span className="font-medium">{formatDuration(duration)}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="text-sm font-medium">{children}</label>;
}
