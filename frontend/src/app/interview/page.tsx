"use client";

import { useState, useRef, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  ScreenShare,
  MessageSquare,
  Bot,
  User,
  Clock,
  Brain,
  Target,
  Lightbulb,
  BarChart3,
} from "lucide-react";

interface UserProfile {
  name: string;
  position: string;
  skills: string[];
  experience_years: number;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  score?: number;
}

interface DimensionScore {
  name: string;
  score: number;
  icon: React.ReactNode;
}

export default function InterviewPage() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<"setup" | "calling" | "active" | "ended">("setup");
  const [interviewType, setInterviewType] = useState<"technical" | "project" | "comprehensive">("technical");
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOn, setIsVideoOn] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [duration, setDuration] = useState(0);
  const [overallScore, setOverallScore] = useState<number | null>(null);
  const [dimensionScores, setDimensionScores] = useState<DimensionScore[]>([]);
  const [showChat, setShowChat] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadUserProfile();
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const loadUserProfile = async () => {
    setUserProfile({
      name: "张三",
      position: "后端开发工程师",
      skills: ["Python", "FastAPI", "Redis", "MySQL", "Docker"],
      experience_years: 3,
    });
  };

  const handleStartCall = () => {
    setStatus("calling");
    setTimeout(() => {
      setStatus("active");
      startInterview();
    }, 2000);
  };

  const startInterview = () => {
    timerRef.current = setInterval(() => {
      setDuration((d) => d + 1);
    }, 1000);

    setTimeout(() => {
      const greeting = `你好${userProfile?.name}！我是今天的AI面试官。

我看到你有${userProfile?.experience_years}年${userProfile?.position}经验，擅长${userProfile?.skills.slice(0, 3).join("、")}等技术。

今天我们进行${interviewType === "technical" ? "技术" : interviewType === "project" ? "项目" : "综合"}面试。

准备好了吗？我们开始吧！

请介绍一下你在项目中是如何使用${userProfile?.skills[0] || "Python"}的？`;

      addMessage("assistant", greeting);
    }, 1000);
  };

  const addMessage = (role: "user" | "assistant", content: string, score?: number) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      role,
      content,
      timestamp: new Date(),
      score,
    };
    setMessages((prev) => [...prev, newMessage]);
  };

  const handleToggleListening = () => {
    if (isListening) {
      setIsListening(false);
      const mockAnswer = "我在项目中使用Python和FastAPI开发了后端服务，主要负责用户认证模块和数据处理管道的设计与实现。我们使用Redis作为缓存层，显著提升了系统性能...";
      addMessage("user", mockAnswer);
      
      setTimeout(() => {
        const score = Math.floor(Math.random() * 20) + 75;
        const feedback = score >= 85 
          ? "回答得很好！思路清晰，理解深入。" 
          : "基本回答了问题，但可以再深入一些技术细节。";
        
        addMessage("assistant", `${feedback}\n\n下一个问题：\n\nRedis的持久化机制有哪些？请详细解释RDB和AOF的区别。`, score);
      }, 1500);
    } else {
      setIsListening(true);
      setTimeout(() => {
        if (isListening) {
          setIsListening(false);
          handleToggleListening();
        }
      }, 3000);
    }
  };

  const handleEndCall = () => {
    setStatus("ended");
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    const scores: DimensionScore[] = [
      { name: "技术深度", score: 82, icon: <Brain className="h-4 w-4" /> },
      { name: "表达能力", score: 78, icon: <Target className="h-4 w-4" /> },
      { name: "问题解决", score: 80, icon: <Lightbulb className="h-4 w-4" /> },
      { name: "项目经验", score: 85, icon: <BarChart3 className="h-4 w-4" /> },
    ];
    setDimensionScores(scores);
    setOverallScore(Math.round(scores.reduce((acc, s) => acc + s.score, 0) / scores.length));
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // 设置页面
  if (status === "setup") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center p-4">
        <Card className="w-full max-w-lg bg-gray-800 border-gray-700">
          <CardContent className="p-6 space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-white">AI视频面试</h1>
              <p className="text-gray-400 mt-2">选择面试设置，开始你的面试</p>
            </div>

            {userProfile && (
              <div className="flex items-center gap-3 p-3 bg-gray-700 rounded-lg">
                <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center">
                  <User className="h-5 w-5 text-white" />
                </div>
                <div>
                  <div className="text-white font-medium">{userProfile.name}</div>
                  <div className="text-sm text-gray-400">{userProfile.position} · {userProfile.experience_years}年经验</div>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-sm text-gray-300">面试类型</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: "technical", label: "技术面试" },
                  { value: "project", label: "项目面试" },
                  { value: "comprehensive", label: "综合面试" },
                ].map((type) => (
                  <button
                    key={type.value}
                    className={`p-2 rounded-lg text-sm transition-all ${
                      interviewType === type.value
                        ? "bg-blue-600 text-white"
                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                    }`}
                    onClick={() => setInterviewType(type.value as any)}
                  >
                    {type.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-gray-300">难度级别</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: "easy", label: "初级" },
                  { value: "medium", label: "中级" },
                  { value: "hard", label: "高级" },
                ].map((diff) => (
                  <button
                    key={diff.value}
                    className={`p-2 rounded-lg text-sm transition-all ${
                      difficulty === diff.value
                        ? "bg-blue-600 text-white"
                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                    }`}
                    onClick={() => setDifficulty(diff.value as any)}
                  >
                    {diff.label}
                  </button>
                ))}
              </div>
            </div>

            <Button
              className="w-full bg-green-600 hover:bg-green-700 text-white"
              onClick={handleStartCall}
            >
              <Phone className="h-5 w-5 mr-2" />
              开始面试
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // 呼叫中
  if (status === "calling") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 flex items-center justify-center">
        <div className="text-center space-y-6">
          <div className="relative">
            <div className="w-32 h-32 rounded-full bg-blue-500/20 flex items-center justify-center animate-pulse">
              <Bot className="h-16 w-16 text-blue-400" />
            </div>
            <div className="absolute inset-0 rounded-full border-4 border-blue-500 animate-ping" />
          </div>
          <div>
            <h2 className="text-xl text-white">正在连接AI面试官...</h2>
            <p className="text-gray-400 mt-2">请稍候</p>
          </div>
        </div>
      </div>
    );
  }

  // 面试结束
  if (status === "ended" && overallScore !== null) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-900 to-gray-800 p-4">
        <div className="max-w-2xl mx-auto space-y-6 py-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-white">面试报告</h1>
            <p className="text-gray-400 mt-2">面试时长：{formatDuration(duration)}</p>
          </div>

          <Card className="bg-gray-800 border-gray-700">
            <CardContent className="py-8 text-center">
              <div className="text-7xl font-bold text-blue-400">{overallScore}</div>
              <div className="text-gray-400 mt-2">综合评分</div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700">
            <CardContent className="p-6 space-y-4">
              {dimensionScores.map((dim) => (
                <div key={dim.name} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-white">
                      {dim.icon}
                      <span>{dim.name}</span>
                    </div>
                    <span className="text-white font-semibold">{dim.score}</span>
                  </div>
                  <Progress value={dim.score} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex gap-4">
            <Button className="flex-1 bg-blue-600 hover:bg-blue-700" onClick={() => setStatus("setup")}>
              再次面试
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // 面试进行中 - 视频通话风格
  return (
    <div className="min-h-screen bg-gray-900 flex flex-col">
      {/* 顶部状态栏 */}
      <div className="bg-gray-800 border-b border-gray-700 px-4 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Badge variant="outline" className="border-gray-600 text-gray-300">
              {interviewType === "technical" ? "技术面试" : interviewType === "project" ? "项目面试" : "综合面试"}
            </Badge>
          </div>
          <div className="flex items-center gap-2 text-gray-300">
            <Clock className="h-4 w-4" />
            <span className="font-mono">{formatDuration(duration)}</span>
          </div>
        </div>
      </div>

      {/* 主视频区域 */}
      <div className="flex-1 flex">
        {/* AI面试官 - 大窗口 */}
        <div className="flex-1 relative bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center">
          <div className="text-center space-y-4">
            <div className={`w-32 h-32 rounded-full mx-auto flex items-center justify-center ${
              isListening ? "bg-green-500/20" : "bg-blue-500/20"
            }`}>
              <Bot className={`h-16 w-16 ${isListening ? "text-green-400" : "text-blue-400"}`} />
            </div>
            <div>
              <h2 className="text-xl text-white font-semibold">AI面试官</h2>
              <p className="text-gray-400 text-sm">
                {isListening ? "正在听你回答..." : "等待你的回答"}
              </p>
            </div>
            {isListening && (
              <div className="flex items-center justify-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <div
                    key={i}
                    className="w-1 bg-green-400 rounded-full animate-pulse"
                    style={{
                      height: `${Math.random() * 30 + 10}px`,
                      animationDelay: `${i * 0.1}s`,
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* 用户小窗口 */}
          <div className="absolute bottom-4 right-4 w-48 h-36 bg-gray-700 rounded-lg overflow-hidden border-2 border-gray-600">
            <div className="w-full h-full flex items-center justify-center">
              {isVideoOn ? (
                <div className="text-center">
                  <User className="h-12 w-12 text-gray-400 mx-auto" />
                  <p className="text-gray-400 text-sm mt-2">{userProfile?.name || "我"}</p>
                </div>
              ) : (
                <div className="text-center">
                  <VideoOff className="h-12 w-12 text-gray-500 mx-auto" />
                  <p className="text-gray-500 text-sm mt-2">摄像头已关闭</p>
                </div>
              )}
            </div>
          </div>

          {/* 聊天按钮 */}
          <button
            className="absolute top-4 right-4 p-2 bg-gray-700 rounded-lg hover:bg-gray-600 transition-colors"
            onClick={() => setShowChat(!showChat)}
          >
            <MessageSquare className="h-5 w-5 text-gray-300" />
            {messages.length > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-blue-500 rounded-full text-xs text-white flex items-center justify-center">
                {messages.length}
              </span>
            )}
          </button>
        </div>

        {/* 聊天面板 */}
        {showChat && (
          <div className="w-80 bg-gray-800 border-l border-gray-700 flex flex-col">
            <div className="p-3 border-b border-gray-700">
              <h3 className="text-white font-medium">对话记录</h3>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`${msg.role === "user" ? "text-right" : "text-left"}`}
                >
                  <div
                    className={`inline-block max-w-[90%] p-2 rounded-lg text-sm ${
                      msg.role === "user"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-700 text-gray-200"
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.score && (
                      <Badge variant="outline" className="mt-1 border-gray-500 text-gray-300">
                        得分: {msg.score}
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {msg.timestamp.toLocaleTimeString("zh-CN")}
                  </div>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* 底部控制栏 */}
      <div className="bg-gray-800 border-t border-gray-700 px-6 py-4">
        <div className="flex items-center justify-center gap-4">
          <button
            className={`p-3 rounded-full transition-colors ${
              isMuted ? "bg-red-500 hover:bg-red-600" : "bg-gray-600 hover:bg-gray-500"
            }`}
            onClick={() => setIsMuted(!isMuted)}
          >
            {isMuted ? (
              <MicOff className="h-6 w-6 text-white" />
            ) : (
              <Mic className="h-6 w-6 text-white" />
            )}
          </button>

          <button
            className={`p-3 rounded-full transition-colors ${
              !isVideoOn ? "bg-red-500 hover:bg-red-600" : "bg-gray-600 hover:bg-gray-500"
            }`}
            onClick={() => setIsVideoOn(!isVideoOn)}
          >
            {isVideoOn ? (
              <Video className="h-6 w-6 text-white" />
            ) : (
              <VideoOff className="h-6 w-6 text-white" />
            )}
          </button>

          <button
            className={`p-4 rounded-full transition-all ${
              isListening
                ? "bg-green-500 hover:bg-green-600 scale-110"
                : "bg-blue-600 hover:bg-blue-500"
            }`}
            onClick={handleToggleListening}
          >
            <Mic className="h-8 w-8 text-white" />
          </button>

          <button className="p-3 rounded-full bg-gray-600 hover:bg-gray-500 transition-colors">
            <ScreenShare className="h-6 w-6 text-white" />
          </button>

          <button
            className="p-3 rounded-full bg-red-500 hover:bg-red-600 transition-colors"
            onClick={handleEndCall}
          >
            <PhoneOff className="h-6 w-6 text-white" />
          </button>
        </div>

        <div className="text-center mt-2">
          <p className="text-gray-400 text-sm">
            {isListening ? "正在录音，请说话..." : "点击中间按钮开始回答"}
          </p>
        </div>
      </div>
    </div>
  );
}
