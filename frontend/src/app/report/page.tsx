"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { BarChart3, TrendingUp, TrendingDown, BookOpen, CheckCircle } from "lucide-react";
import { api } from "@/lib/api";
import type { AssessmentReport } from "@/types";
import { PRIORITY_LABELS } from "@/lib/constants";

export default function ReportPage() {
  const [report, setReport] = useState<AssessmentReport | null>(null);
  const [loading, setLoading] = useState(false);

  // Demo report for testing
  const demoReport: AssessmentReport = {
    id: "demo",
    session_id: "demo-session",
    created_at: new Date().toISOString(),
    overall_score: 78,
    dimensions: {
      technical_depth: 82,
      communication: 75,
      problem_solving: 80,
      code_quality: 70,
      system_design: 76,
    },
    highlights: [
      "对Redis持久化机制理解深入",
      "能够清晰表达技术方案",
      "具备良好的问题分析能力",
    ],
    weaknesses: [
      "系统设计经验有待加强",
      "代码规范性需要提升",
      "需要更多实际项目经验",
    ],
    recommendations: [
      { topic: "系统设计", resource: "《系统设计面试精讲》第3章", priority: "high" },
      { topic: "Redis深度学习", resource: "《Redis设计与实现》持久化章节", priority: "medium" },
      { topic: "代码规范", resource: "Google代码规范指南", priority: "low" },
    ],
    qa_pairs: [
      {
        question: "请介绍一下Redis的持久化机制",
        answer: "Redis提供RDB和AOF两种持久化方式...",
        score: 85,
        feedback: "回答全面，涵盖了两种持久化方式的核心原理",
      },
      {
        question: "如何优化数据库查询性能？",
        answer: "可以通过索引优化、查询重构、缓存策略等方式...",
        score: 72,
        feedback: "回答基本正确，但缺少具体案例说明",
      },
    ],
  };

  const loadDemo = () => {
    setReport(demoReport);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-green-600";
    if (score >= 60) return "text-yellow-600";
    return "text-red-600";
  };

  const getScoreBg = (score: number) => {
    if (score >= 80) return "bg-green-100";
    if (score >= 60) return "bg-yellow-100";
    return "bg-red-100";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">智能评估报告</h1>
          <p className="text-muted-foreground">
            多维评分雷达图，针对性推荐复习材料
          </p>
        </div>
        {!report && (
          <Button onClick={loadDemo}>
            <BarChart3 className="h-4 w-4 mr-2" />
            查看示例报告
          </Button>
        )}
      </div>

      {!report ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <BarChart3 className="h-16 w-16 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">完成一次面试后即可查看评估报告</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 左侧：评分概览 */}
          <div className="space-y-4">
            {/* 总分 */}
            <Card>
              <CardHeader className="text-center">
                <CardDescription>综合评分</CardDescription>
                <div className={`text-6xl font-bold ${getScoreColor(report.overall_score)}`}>
                  {report.overall_score}
                </div>
                <Badge className={getScoreBg(report.overall_score)}>
                  {report.overall_score >= 80 ? "优秀" : report.overall_score >= 60 ? "良好" : "待提升"}
                </Badge>
              </CardHeader>
            </Card>

            {/* 各维度分数 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">维度评分</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {Object.entries(report.dimensions).map(([key, value]) => (
                  <div key={key} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>
                        {key === "technical_depth" && "技术深度"}
                        {key === "communication" && "沟通表达"}
                        {key === "problem_solving" && "问题解决"}
                        {key === "code_quality" && "代码质量"}
                        {key === "system_design" && "系统设计"}
                      </span>
                      <span className={getScoreColor(value)}>{value}</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          value >= 80 ? "bg-green-500" : value >= 60 ? "bg-yellow-500" : "bg-red-500"
                        }`}
                        style={{ width: `${value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* 亮点与不足 */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">亮点</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {report.highlights.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <TrendingUp className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">待提升</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2">
                  {report.weaknesses.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm">
                      <TrendingDown className="h-4 w-4 text-red-500 mt-0.5 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          {/* 右侧：详细内容 */}
          <div className="lg:col-span-2 space-y-4">
            {/* 学习推荐 */}
            <Card>
              <CardHeader>
                <CardTitle>学习推荐</CardTitle>
                <CardDescription>针对薄弱环节的学习资源</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {report.recommendations.map((rec, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-3 bg-muted rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <BookOpen className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{rec.topic}</p>
                          <p className="text-sm text-muted-foreground">{rec.resource}</p>
                        </div>
                      </div>
                      <Badge
                        variant={
                          rec.priority === "high"
                            ? "destructive"
                            : rec.priority === "medium"
                            ? "default"
                            : "secondary"
                        }
                      >
                        {PRIORITY_LABELS[rec.priority]}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Q&A详情 */}
            <Card>
              <CardHeader>
                <CardTitle>问答详情</CardTitle>
                <CardDescription>面试问答记录与评分</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <div className="space-y-4">
                    {report.qa_pairs.map((qa, i) => (
                      <div key={i} className="p-4 border rounded-lg space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2">
                            <Badge variant="outline">Q{i + 1}</Badge>
                            <p className="font-medium">{qa.question}</p>
                          </div>
                          <Badge className={getScoreBg(qa.score)}>
                            {qa.score}分
                          </Badge>
                        </div>
                        <div className="pl-12">
                          <p className="text-sm text-muted-foreground mb-2">
                            回答：{qa.answer}
                          </p>
                          <div className="flex items-start gap-2 text-sm">
                            <CheckCircle className="h-4 w-4 text-blue-500 mt-0.5 flex-shrink-0" />
                            <span>{qa.feedback}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
