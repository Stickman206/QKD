"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  BookOpen,
  Code,
  Database,
  Server,
  Globe,
  Cpu,
  ChevronRight,
  CheckCircle,
  XCircle,
  Lightbulb,
  User,
  Briefcase,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { api } from "@/lib/api";

interface UserProfile {
  name: string;
  position: string;
  skills: string[];
  experience_years: number;
}

interface Question {
  id: string;
  category: string;
  difficulty: "easy" | "medium" | "hard";
  type: "concept" | "coding" | "project";
  title: string;
  content: string;
  answer: string;
  tags: string[];
}

interface Category {
  name: string;
  icon: React.ReactNode;
  count: number;
  description: string;
}

export default function QAPage() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [userAnswer, setUserAnswer] = useState("");
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"browse" | "practice">("browse");

  // 模拟用户数据
  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    // 模拟从API获取用户画像
    setUserProfile({
      name: "张三",
      position: "后端开发工程师",
      skills: ["Python", "FastAPI", "Redis", "MySQL", "Docker"],
      experience_years: 3,
    });
  };

  // 根据用户技能生成分类
  const categories: Category[] = [
    {
      name: "Python",
      icon: <Code className="h-5 w-5" />,
      count: 25,
      description: "Python基础、高级特性、最佳实践",
    },
    {
      name: "FastAPI",
      icon: <Server className="h-5 w-5" />,
      count: 18,
      description: "FastAPI框架、路由、依赖注入、中间件",
    },
    {
      name: "Redis",
      icon: <Database className="h-5 w-5" />,
      count: 15,
      description: "Redis数据结构、持久化、缓存策略",
    },
    {
      name: "MySQL",
      icon: <Database className="h-5 w-5" />,
      count: 20,
      description: "SQL语法、索引优化、事务、锁机制",
    },
    {
      name: "Docker",
      icon: <Cpu className="h-5 w-5" />,
      count: 12,
      description: "容器化、Dockerfile、Compose、部署",
    },
    {
      name: "系统设计",
      icon: <Globe className="h-5 w-5" />,
      count: 10,
      description: "分布式系统、微服务、高并发设计",
    },
  ];

  const handleSelectCategory = (categoryName: string) => {
    setSelectedCategory(categoryName);
    loadQuestions(categoryName);
    setMode("browse");
  };

  const loadQuestions = (category: string) => {
    // 模拟加载题目
    const mockQuestions: Question[] = [
      {
        id: "1",
        category: category,
        difficulty: "medium",
        type: "concept",
        title: `${category} 核心概念题`,
        content: `请解释 ${category} 中的核心概念和工作原理？`,
        answer: `这是 ${category} 的核心概念解释...`,
        tags: [category, "基础"],
      },
      {
        id: "2",
        category: category,
        difficulty: "hard",
        type: "coding",
        title: `${category} 实现题`,
        content: `请实现一个 ${category} 相关的功能...`,
        answer: `实现代码示例...`,
        tags: [category, "编程"],
      },
      {
        id: "3",
        category: category,
        difficulty: "easy",
        type: "project",
        title: `${category} 项目经验`,
        content: `请描述你在项目中如何使用 ${category}？遇到了什么问题？如何解决的？`,
        answer: `项目经验示例...`,
        tags: [category, "项目"],
      },
    ];
    setQuestions(mockQuestions);
  };

  const handleStartPractice = () => {
    if (questions.length > 0) {
      setCurrentQuestion(questions[0]);
      setMode("practice");
      setUserAnswer("");
      setShowAnswer(false);
    }
  };

  const handleNextQuestion = () => {
    const currentIndex = questions.findIndex((q) => q.id === currentQuestion?.id);
    if (currentIndex < questions.length - 1) {
      setCurrentQuestion(questions[currentIndex + 1]);
      setUserAnswer("");
      setShowAnswer(false);
    }
  };

  const handleSubmitAnswer = () => {
    setShowAnswer(true);
  };

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "easy":
        return "bg-green-100 text-green-800";
      case "medium":
        return "bg-yellow-100 text-yellow-800";
      case "hard":
        return "bg-red-100 text-red-800";
      default:
        return "";
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "concept":
        return "概念题";
      case "coding":
        return "编程题";
      case "project":
        return "项目题";
      default:
        return type;
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">智能题库</h1>
        <p className="text-muted-foreground">
          根据你的简历和目标岗位，智能匹配相关题目
        </p>
      </div>

      {/* 用户信息卡片 */}
      {userProfile && (
        <Card>
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <User className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-lg">{userProfile.name}</span>
                    <Badge variant="outline">
                      <Briefcase className="h-3 w-3 mr-1" />
                      {userProfile.position}
                    </Badge>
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
              <Button variant="outline" size="sm">
                <RefreshCw className="h-4 w-4 mr-1" />
                更新简历
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {mode === "browse" ? (
        <>
          {/* 题目分类 */}
          <div>
            <h2 className="text-xl font-semibold mb-4">推荐题目分类</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((category) => (
                <Card
                  key={category.name}
                  className={`cursor-pointer hover:shadow-md transition-all ${
                    selectedCategory === category.name ? "border-primary" : ""
                  }`}
                  onClick={() => handleSelectCategory(category.name)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          {category.icon}
                        </div>
                        <div>
                          <h3 className="font-semibold">{category.name}</h3>
                          <p className="text-sm text-muted-foreground mt-1">
                            {category.description}
                          </p>
                        </div>
                      </div>
                      <Badge variant="secondary">{category.count}题</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* 题目列表 */}
          {selectedCategory && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{selectedCategory} 题目</CardTitle>
                    <CardDescription>共 {questions.length} 题</CardDescription>
                  </div>
                  <Button onClick={handleStartPractice}>
                    开始练习
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {questions.map((question) => (
                    <div
                      key={question.id}
                      className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 cursor-pointer"
                      onClick={() => {
                        setCurrentQuestion(question);
                        setMode("practice");
                        setUserAnswer("");
                        setShowAnswer(false);
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-sm font-medium">
                          {question.id}
                        </div>
                        <div>
                          <p className="font-medium">{question.title}</p>
                          <div className="flex gap-2 mt-1">
                            <Badge className={getDifficultyColor(question.difficulty)}>
                              {question.difficulty === "easy" ? "简单" : question.difficulty === "medium" ? "中等" : "困难"}
                            </Badge>
                            <Badge variant="outline">{getTypeLabel(question.type)}</Badge>
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        /* 练习模式 */
        currentQuestion && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {currentQuestion.title}
                    <Badge className={getDifficultyColor(currentQuestion.difficulty)}>
                      {currentQuestion.difficulty === "easy" ? "简单" : currentQuestion.difficulty === "medium" ? "中等" : "困难"}
                    </Badge>
                    <Badge variant="outline">{getTypeLabel(currentQuestion.type)}</Badge>
                  </CardTitle>
                  <CardDescription>
                    {currentQuestion.category} · 题目 {questions.findIndex((q) => q.id === currentQuestion.id) + 1}/{questions.length}
                  </CardDescription>
                </div>
                <Button variant="outline" onClick={() => setMode("browse")}>
                  返回列表
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 题目内容 */}
              <div className="p-4 bg-muted rounded-lg">
                <p className="whitespace-pre-wrap">{currentQuestion.content}</p>
              </div>

              {/* 答案输入 */}
              <div className="space-y-2">
                <Label>你的答案</Label>
                <Textarea
                  placeholder="输入你的答案..."
                  className="min-h-[150px]"
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  disabled={showAnswer}
                />
              </div>

              {/* 操作按钮 */}
              <div className="flex gap-2">
                {!showAnswer ? (
                  <Button onClick={handleSubmitAnswer} disabled={!userAnswer.trim()}>
                    提交答案
                  </Button>
                ) : (
                  <Button onClick={handleNextQuestion}>
                    下一题
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                )}
                <Button variant="outline" onClick={() => setShowAnswer(!showAnswer)}>
                  {showAnswer ? "隐藏答案" : "查看答案"}
                </Button>
              </div>

              {/* 参考答案 */}
              {showAnswer && (
                <Card className="border-green-200 bg-green-50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-green-700">
                      <Lightbulb className="h-4 w-4" />
                      参考答案
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="whitespace-pre-wrap text-sm">{currentQuestion.answer}</p>
                  </CardContent>
                </Card>
              )}
            </CardContent>
          </Card>
        )
      )}
    </div>
  );
}
