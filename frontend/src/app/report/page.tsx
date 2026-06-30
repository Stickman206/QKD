"use client";

import { useState, useEffect } from "react";
import { RadarChart } from "@/components/charts/RadarChart";
import { ScoreBadge, ScoreBar } from "@/components/common/ScoreBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { api } from "@/lib/api";
import type { AssessmentReport, DimensionScores } from "@/types";
import { DIMENSION_LABELS, PRIORITY_LABELS } from "@/lib/constants";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Lightbulb,
  Award,
  Target,
  ChevronDown,
  ChevronRight,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  RefreshCw,
} from "lucide-react";

// ===== Demo Report =====

function createDemoReport(): AssessmentReport {
  return {
    id: "demo-001",
    session_id: "demo-session",
    created_at: new Date().toISOString(),
    overall_score: 82,
    dimensions: {
      technical_depth: 85,
      communication: 78,
      problem_solving: 80,
      code_quality: 75,
      system_design: 88,
    },
    highlights: [
      "对 Redis 持久化机制的回答准确，能区分 RDB 和 AOF 的适用场景",
      "在解释 GIL 时提到了多线程切换的开销，体现了底层理解",
      "项目经验描述清晰，能结合具体数据说明优化效果",
    ],
    weaknesses: [
      "微服务架构的容错机制回答不够完整，缺少熔断和降级的细节",
      "Docker 网络模式的对比不够深入，建议复习 bridge 和 host 模式差异",
    ],
    recommendations: [
      { topic: "Redis 深入", resource: "RD-PERS-002", priority: "high" },
      { topic: "微服务容错", resource: "SD-MSA-001", priority: "high" },
      { topic: "Docker 网络", resource: "DK-NET-003", priority: "medium" },
      { topic: "Python 并发", resource: "PY-GIL-001", priority: "medium" },
      { topic: "系统设计", resource: "SD-SCALE-005", priority: "low" },
    ],
    qa_pairs: [
      { question: "请解释 Redis 的持久化机制", answer: "Redis 有 RDB 和 AOF 两种持久化方式...", score: 88, feedback: "回答准确，建议补充混合持久化的优势" },
      { question: "Python GIL 是什么？", answer: "GIL 是全局解释器锁...", score: 82, feedback: "概念正确，可补充绕过方案如 multiprocessing" },
      { question: "微服务架构的容错机制", answer: "可以通过重试和超时来处理...", score: 72, feedback: "缺少熔断器和降级策略的描述" },
    ],
  };
}

// ===== Helpers =====

function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function getPriorityStyle(priority: string): string {
  switch (priority) {
    case "high":
      return "border-red-400/30 bg-red-400/10 text-red-400";
    case "medium":
      return "border-amber-400/30 bg-amber-400/10 text-amber-400";
    default:
      return "border-cyan-400/30 bg-cyan-400/10 text-cyan-400";
  }
}

// Dimension keys in display order
const DIMENSION_KEYS: (keyof DimensionScores)[] = [
  "technical_depth",
  "communication",
  "problem_solving",
  "code_quality",
  "system_design",
];

// ===== Page Component =====

export default function ReportPage() {
  const [selectedReport, setSelectedReport] = useState<AssessmentReport | null>(null);
  const [recentReports, setRecentReports] = useState<AssessmentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedQA, setExpandedQA] = useState<Set<number>>(new Set());

  useEffect(() => {
    loadRecentReports();
  }, []);

  const loadRecentReports = async () => {
    try {
      setLoading(true);
      const reports = await api.report.getRecent(10);
      setRecentReports(reports);
    } catch {
      // Backend may not be running — silently fall back to empty state
      setRecentReports([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectReport = (report: AssessmentReport) => {
    setSelectedReport(report);
    setExpandedQA(new Set());
  };

  const handleDemoClick = () => {
    setSelectedReport(createDemoReport());
    setExpandedQA(new Set());
  };

  const handleBack = () => {
    setSelectedReport(null);
    setExpandedQA(new Set());
  };

  const toggleQA = (index: number) => {
    setExpandedQA((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const hasRecent = recentReports.length > 0;

  return (
    <div className="min-h-screen animate-fade-in">
      {/* ===== Header ===== */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight gradient-text">评估报告</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          多维评分雷达图，针对性学习推荐
        </p>
      </div>

      {/* ===== Main Layout ===== */}
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* ----- Left Column: Recent Reports ----- */}
        <aside className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground/90">
              <Clock className="h-4 w-4 text-cyan-400" />
              历史报告
            </h2>
            <button
              onClick={loadRecentReports}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-white/5 hover:text-cyan-400"
              title="刷新"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="glass-card p-6 rounded-xl">
              <LoadingSpinner size={20} text="加载中..." />
            </div>
          ) : hasRecent ? (
            <div className="space-y-2">
              {recentReports.map((report) => {
                const isActive = selectedReport?.id === report.id;
                return (
                  <button
                    key={report.id}
                    onClick={() => handleSelectReport(report)}
                    className={`glass-card-hover w-full rounded-xl border p-3 text-left transition-all duration-300 ${
                      isActive
                        ? "border-cyan-400/30 bg-cyan-400/[0.06]"
                        : "border-white/5 bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <FileText className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">
                            {formatDate(report.created_at)}
                          </span>
                        </div>
                      </div>
                      <ScoreBadge score={report.overall_score} size="sm" />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="glass-card rounded-xl p-4 text-center text-xs text-muted-foreground">
              暂无历史报告
            </div>
          )}

          {/* Demo button always available in sidebar */}
          {!selectedReport && (
            <button
              onClick={handleDemoClick}
              className="glass-card-hover w-full rounded-xl border border-violet-400/20 bg-violet-400/[0.04] p-3 text-left transition-all duration-300 hover:border-violet-400/40"
            >
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-violet-400" />
                <span className="text-sm font-medium text-foreground/90">
                  查看演示报告
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                体验完整报告功能
              </p>
            </button>
          )}
        </aside>

        {/* ----- Right / Main Column: Report Detail or Empty State ----- */}
        <main>
          {!selectedReport ? (
            /* ===== Empty State ===== */
            <div className="glass-card rounded-xl animate-slide-up">
              <EmptyState
                icon={<BarChart3 className="h-8 w-8 text-cyan-400" />}
                title="暂无评估报告"
                description="完成一次面试后将自动生成评估报告，包含多维评分、亮点分析和学习推荐。"
                action={
                  <button
                    onClick={handleDemoClick}
                    className="inline-flex items-center gap-2 rounded-lg border border-violet-400/30 bg-violet-400/10 px-4 py-2 text-sm font-medium text-violet-300 transition-all duration-300 hover:border-violet-400/50 hover:bg-violet-400/20"
                  >
                    <BarChart3 className="h-4 w-4" />
                    查看演示报告
                  </button>
                }
              />
            </div>
          ) : (
            /* ===== Report View ===== */
            <div className="space-y-6 animate-slide-up">
              {/* Back button */}
              <button
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-cyan-400"
              >
                <ArrowLeft className="h-4 w-4" />
                返回
              </button>

              {/* --- Row 1: Overall Score + Radar Chart --- */}
              <div className="grid gap-6 md:grid-cols-2">
                {/* Overall Score Card */}
                <div className="glass-card flex flex-col items-center justify-center p-6 rounded-xl">
                  <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
                    <Award className="h-4 w-4 text-amber-400" />
                    <span>总分</span>
                  </div>
                  <ScoreBadge
                    score={selectedReport.overall_score}
                    size="lg"
                    className="!h-16 !px-6 !text-4xl"
                  />
                  <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    <span>{formatDate(selectedReport.created_at)}</span>
                  </div>
                </div>

                {/* Radar Chart Card */}
                <div className="glass-card p-6 rounded-xl">
                  <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-foreground/90">
                    <Target className="h-4 w-4 text-cyan-400" />
                    <span>能力雷达图</span>
                  </div>
                  <RadarChart dimensions={selectedReport.dimensions} size={300} />
                </div>
              </div>

              {/* --- Row 2: Dimension Scores --- */}
              <div className="glass-card p-6 rounded-xl">
                <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground/90">
                  <BarChart3 className="h-4 w-4 text-cyan-400" />
                  <span>维度评分明细</span>
                </div>
                <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
                  {DIMENSION_KEYS.map((key) => (
                    <ScoreBar
                      key={key}
                      label={DIMENSION_LABELS[key]}
                      score={selectedReport.dimensions[key]}
                    />
                  ))}
                </div>
              </div>

              {/* --- Row 3: Highlights + Weaknesses --- */}
              <div className="grid gap-6 md:grid-cols-2">
                {/* Highlights */}
                <div className="glass-card p-6 rounded-xl">
                  <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground/90">
                    <TrendingUp className="h-4 w-4 text-emerald-400" />
                    <span>回答亮点</span>
                  </div>
                  <ul className="space-y-3">
                    {selectedReport.highlights.map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-sm text-foreground/80"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Weaknesses */}
                <div className="glass-card p-6 rounded-xl">
                  <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground/90">
                    <TrendingDown className="h-4 w-4 text-amber-400" />
                    <span>待提升项</span>
                  </div>
                  <ul className="space-y-3">
                    {selectedReport.weaknesses.map((item, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2.5 text-sm text-foreground/80"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-400" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* --- Row 4: Recommendations --- */}
              <div className="glass-card p-6 rounded-xl">
                <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground/90">
                  <Lightbulb className="h-4 w-4 text-violet-400" />
                  <span>学习推荐</span>
                  <span className="ml-1 text-xs text-muted-foreground">
                    针对薄弱环节的复习资源
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {selectedReport.recommendations.map((rec, i) => (
                    <div
                      key={i}
                      className="glass-card-hover flex items-center justify-between rounded-lg border border-white/5 bg-white/[0.02] p-3 transition-all duration-300"
                    >
                      <div className="flex items-center gap-3">
                        <FileText className="h-4 w-4 flex-shrink-0 text-cyan-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground/90">
                            {rec.topic}
                          </p>
                          <p className="truncate font-mono text-xs text-muted-foreground">
                            {rec.resource}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`ml-2 flex-shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium ${getPriorityStyle(
                          rec.priority
                        )}`}
                      >
                        {PRIORITY_LABELS[rec.priority] || rec.priority}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* --- Row 5: Q&A Replay --- */}
              <div className="glass-card p-6 rounded-xl">
                <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-foreground/90">
                  <FileText className="h-4 w-4 text-cyan-400" />
                  <span>问答回放</span>
                  <span className="ml-1 text-xs text-muted-foreground">
                    面试问答记录与评分
                  </span>
                </div>
                <div className="space-y-2">
                  {selectedReport.qa_pairs.map((qa, i) => {
                    const isOpen = expandedQA.has(i);
                    return (
                      <div
                        key={i}
                        className="rounded-lg border border-white/5 bg-white/[0.02] transition-colors hover:border-white/10"
                      >
                        {/* Collapsible header */}
                        <button
                          onClick={() => toggleQA(i)}
                          className="flex w-full items-center justify-between gap-3 p-3 text-left"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                            )}
                            <span className="truncate text-sm font-medium text-foreground/90">
                              {qa.question}
                            </span>
                          </div>
                          <ScoreBadge score={qa.score} size="sm" />
                        </button>

                        {/* Expandable content */}
                        {isOpen && (
                          <div className="animate-fade-in space-y-3 border-t border-white/5 px-3 pb-3 pt-3">
                            <div>
                              <p className="mb-1 text-xs font-medium text-muted-foreground">
                                回答
                              </p>
                              <p className="text-sm text-foreground/80">
                                {qa.answer}
                              </p>
                            </div>
                            <div className="flex items-start gap-2">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-cyan-400" />
                              <div>
                                <p className="text-xs font-medium text-muted-foreground">
                                  反馈
                                </p>
                                <p className="text-sm text-foreground/80">
                                  {qa.feedback}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
