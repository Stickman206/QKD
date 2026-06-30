"use client";

import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { LoadingSpinner } from "@/components/common/LoadingSpinner";
import { EmptyState } from "@/components/common/EmptyState";
import { api } from "@/lib/api";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@/lib/constants";
import type {
  CategoryInfo,
  QuestionSummary,
  QuestionDetail,
  Difficulty,
  RagAnswerResponse,
} from "@/types";
import {
  BookOpen,
  Code,
  Database,
  Server,
  Globe,
  Cpu,
  ChevronRight,
  Lightbulb,
  RefreshCw,
  CheckCircle,
  XCircle,
  Loader2,
  Filter,
  Search,
  Award,
  Target,
} from "lucide-react";

// ===== Helpers =====

type LucideIcon = typeof BookOpen;

function getCategoryIcon(category: string): LucideIcon {
  const c = category.toLowerCase();
  if (
    c.includes("python") ||
    c.includes("java") ||
    c.includes("go") ||
    c.includes("rust") ||
    c.includes("code") ||
    c.includes("编程")
  )
    return Code;
  if (
    c.includes("redis") ||
    c.includes("mysql") ||
    c.includes("database") ||
    c.includes("数据库") ||
    c.includes("sql") ||
    c.includes("mongo")
  )
    return Database;
  if (
    c.includes("fastapi") ||
    c.includes("django") ||
    c.includes("flask") ||
    c.includes("server") ||
    c.includes("服务") ||
    c.includes("框架") ||
    c.includes("api")
  )
    return Server;
  if (
    c.includes("docker") ||
    c.includes("k8s") ||
    c.includes("kubernetes") ||
    c.includes("container") ||
    c.includes("容器") ||
    c.includes("部署") ||
    c.includes("devops")
  )
    return Cpu;
  if (
    c.includes("系统") ||
    c.includes("设计") ||
    c.includes("架构") ||
    c.includes("system") ||
    c.includes("design") ||
    c.includes("微服务")
  )
    return Globe;
  return BookOpen;
}

function getDifficultyClass(difficulty: Difficulty): string {
  switch (difficulty) {
    case "easy":
      return "text-emerald-400 bg-emerald-400/10";
    case "medium":
      return "text-amber-400 bg-amber-400/10";
    case "hard":
      return "text-red-400 bg-red-400/10";
  }
}

function getScoreColor(score: number): string {
  if (score >= 80) return "text-emerald-400";
  if (score >= 60) return "text-amber-400";
  return "text-red-400";
}

// ===== Small presentational components =====

function ErrorDisplay({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="rounded-xl border border-red-400/20 bg-red-400/5 p-6 text-center animate-fade-in">
      <XCircle className="h-8 w-8 text-red-400 mx-auto mb-3" />
      <p className="text-muted-foreground mb-4">{message}</p>
      <Button
        variant="outline"
        size="sm"
        onClick={onRetry}
        className="border-white/10 hover:bg-white/5"
      >
        <RefreshCw className="h-4 w-4 mr-2" />
        重试
      </Button>
    </div>
  );
}

function QuestionListItem({
  question,
  index,
  onClick,
}: {
  question: QuestionSummary;
  index: number;
  onClick: () => void;
}) {
  return (
    <div
      className="rounded-xl border border-white/5 bg-white/[0.03] p-4 hover:border-white/10 hover:bg-white/[0.05] cursor-pointer transition-all animate-slide-up"
      style={{ animationDelay: `${index * 40}ms` }}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-sm font-medium text-muted-foreground">
            {index + 1}
          </div>
          <div className="min-w-0">
            <p className="font-medium text-foreground truncate">
              {question.title}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <Badge className={getDifficultyClass(question.difficulty)}>
                {DIFFICULTY_LABELS[question.difficulty]}
              </Badge>
              <Badge
                variant="outline"
                className="border-white/10 text-muted-foreground"
              >
                {QUESTION_TYPE_LABELS[question.type] ?? question.type}
              </Badge>
              {question.tags.slice(0, 3).map((tag) => (
                <span key={tag} className="text-xs text-muted-foreground">
                  #{tag}
                </span>
              ))}
            </div>
          </div>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0 ml-2" />
      </div>
    </div>
  );
}

// ===== Main page =====

export default function QAPage() {
  // Mode
  const [mode, setMode] = useState<"browse" | "match" | "review">("browse");

  // Browse state
  const [categories, setCategories] = useState<CategoryInfo[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [browseQuestions, setBrowseQuestions] = useState<QuestionSummary[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [questionsError, setQuestionsError] = useState<string | null>(null);

  // Match state
  const [matchDifficulty, setMatchDifficulty] = useState<Difficulty | "all">(
    "all"
  );
  const [matchCount, setMatchCount] = useState(10);
  const [matchedQuestions, setMatchedQuestions] = useState<QuestionSummary[]>(
    []
  );
  const [matchStrategy, setMatchStrategy] = useState<string>("");
  const [loadingMatch, setLoadingMatch] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);
  const [hasMatched, setHasMatched] = useState(false);

  // Review state
  const [reviewQuestions, setReviewQuestions] = useState<QuestionSummary[]>(
    []
  );
  const [loadingReview, setLoadingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewLoaded, setReviewLoaded] = useState(false);

  // Practice state
  const [questionList, setQuestionList] = useState<QuestionSummary[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [currentQuestion, setCurrentQuestion] =
    useState<QuestionDetail | null>(null);
  const [userAnswer, setUserAnswer] = useState("");
  const [scoreResult, setScoreResult] = useState<RagAnswerResponse | null>(
    null
  );
  const [loadingQuestion, setLoadingQuestion] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [questionError, setQuestionError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // ===== Effects =====

  useEffect(() => {
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ===== Data loaders =====

  const loadCategories = async () => {
    setLoadingCategories(true);
    setCategoriesError(null);
    try {
      await api.auth.ensureAuth();
      const data = await api.rag.categories();
      setCategories(data ?? []);
    } catch (err) {
      setCategoriesError(
        err instanceof Error
          ? err.message
          : "无法加载题目分类，请检查后端服务是否运行"
      );
    } finally {
      setLoadingCategories(false);
    }
  };

  const loadQuestions = async (category: string) => {
    setLoadingQuestions(true);
    setQuestionsError(null);
    try {
      const res = await api.rag.questions({ category, page_size: 50 });
      setBrowseQuestions(res.items ?? []);
    } catch (err) {
      setQuestionsError(
        err instanceof Error ? err.message : "加载题目列表失败"
      );
    } finally {
      setLoadingQuestions(false);
    }
  };

  const handleSelectCategory = (category: string) => {
    setSelectedCategory(category);
    loadQuestions(category);
  };

  const handleStartMatch = async () => {
    setLoadingMatch(true);
    setMatchError(null);
    setHasMatched(false);
    try {
      const params: { count: number; difficulty?: Difficulty } = {
        count: matchCount,
      };
      if (matchDifficulty !== "all") {
        params.difficulty = matchDifficulty;
      }
      const res = await api.rag.match(params);
      setMatchedQuestions(res.questions ?? []);
      setMatchStrategy(res.match_strategy ?? "");
      setHasMatched(true);
    } catch (err) {
      setMatchError(
        err instanceof Error ? err.message : "智能匹配失败，请稍后重试"
      );
    } finally {
      setLoadingMatch(false);
    }
  };

  const loadReviewQuestions = async () => {
    setLoadingReview(true);
    setReviewError(null);
    try {
      const data = await api.rag.recommend();
      setReviewQuestions(data ?? []);
      setReviewLoaded(true);
    } catch (err) {
      setReviewError(
        err instanceof Error ? err.message : "加载推荐题目失败"
      );
    } finally {
      setLoadingReview(false);
    }
  };

  const handleModeChange = (newMode: "browse" | "match" | "review") => {
    setMode(newMode);
    if (newMode === "review" && !reviewLoaded && !loadingReview) {
      loadReviewQuestions();
    }
  };

  // ===== Practice handlers =====

  const openQuestion = async (
    question: QuestionSummary,
    list: QuestionSummary[],
    index: number
  ) => {
    setQuestionList(list);
    setCurrentQuestionIndex(index);
    setCurrentQuestion(null);
    setScoreResult(null);
    setUserAnswer("");
    setSubmitError(null);
    setQuestionError(null);
    setLoadingQuestion(true);
    try {
      const detail = await api.rag.getQuestion(question.id);
      setCurrentQuestion(detail);
    } catch (err) {
      setQuestionError(
        err instanceof Error ? err.message : "加载题目详情失败"
      );
    } finally {
      setLoadingQuestion(false);
    }
  };

  const submitAnswer = async () => {
    if (!currentQuestion) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await api.rag.answer({
        question_id: currentQuestion.id,
        answer_text: userAnswer,
      });
      setScoreResult(res);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "提交答案失败，请稍后重试"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const nextQuestion = async () => {
    if (currentQuestionIndex >= questionList.length - 1) return;
    const nextIdx = currentQuestionIndex + 1;
    const nextQ = questionList[nextIdx];
    setCurrentQuestionIndex(nextIdx);
    setCurrentQuestion(null);
    setScoreResult(null);
    setUserAnswer("");
    setSubmitError(null);
    setQuestionError(null);
    setLoadingQuestion(true);
    try {
      const detail = await api.rag.getQuestion(nextQ.id);
      setCurrentQuestion(detail);
    } catch (err) {
      setQuestionError(
        err instanceof Error ? err.message : "加载题目详情失败"
      );
    } finally {
      setLoadingQuestion(false);
    }
  };

  const exitPractice = () => {
    setCurrentQuestion(null);
    setScoreResult(null);
    setUserAnswer("");
    setQuestionError(null);
    setSubmitError(null);
    setLoadingQuestion(false);
  };

  // ===== Render =====

  const modeTabs = [
    { key: "browse" as const, label: "浏览题库" },
    { key: "match" as const, label: "智能匹配" },
    { key: "review" as const, label: "错题重做" },
  ];

  const inPractice =
    currentQuestion !== null || loadingQuestion || questionError !== null;

  return (
    <div className="space-y-6">
      {/* ===== Header ===== */}
      <div className="animate-fade-in">
        <h1 className="text-3xl font-bold gradient-text">智能题库</h1>
        <p className="text-muted-foreground mt-2">
          根据你的简历和目标岗位，智能匹配相关题目
        </p>
      </div>

      {/* ===== Practice view (overlay) ===== */}
      {inPractice ? (
        <div className="space-y-6 animate-fade-in">
          {questionError ? (
            <ErrorDisplay message={questionError} onRetry={exitPractice} />
          ) : loadingQuestion ? (
            <div className="glass-card p-6 rounded-xl">
              <LoadingSpinner text="加载题目中..." />
            </div>
          ) : currentQuestion ? (
            <>
              {/* ---- Question card ---- */}
              <div className="glass-card p-6 rounded-xl">
                <div className="flex items-start justify-between mb-4 gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                      <span>{currentQuestion.category}</span>
                      {currentQuestion.subcategory && (
                        <>
                          <ChevronRight className="h-3 w-3" />
                          <span>{currentQuestion.subcategory}</span>
                        </>
                      )}
                      <span>·</span>
                      <span>
                        第 {currentQuestionIndex + 1}/{questionList.length} 题
                      </span>
                    </div>
                    <h2 className="text-xl font-semibold text-foreground">
                      {currentQuestion.title}
                    </h2>
                    <div className="flex items-center gap-2 mt-2">
                      <Badge
                        className={getDifficultyClass(
                          currentQuestion.difficulty
                        )}
                      >
                        {DIFFICULTY_LABELS[currentQuestion.difficulty]}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="border-white/10 text-muted-foreground"
                      >
                        {QUESTION_TYPE_LABELS[currentQuestion.type] ??
                          currentQuestion.type}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={exitPractice}
                    className="border-white/10 hover:bg-white/5 shrink-0"
                  >
                    返回列表
                  </Button>
                </div>
                <div className="rounded-lg border border-white/5 bg-white/[0.03] p-4">
                  <p className="whitespace-pre-wrap text-foreground/90 leading-relaxed">
                    {currentQuestion.content}
                  </p>
                </div>
              </div>

              {/* ---- Answer area ---- */}
              <div className="glass-card p-6 rounded-xl space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-foreground">
                    你的答案
                  </label>
                  {currentQuestion.positions &&
                    currentQuestion.positions.length > 0 && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Target className="h-3 w-3" />
                        {currentQuestion.positions.join(" / ")}
                      </div>
                    )}
                </div>
                <Textarea
                  placeholder="在此输入你的答案..."
                  className="min-h-[150px] bg-white/[0.03] border-white/5 focus-visible:ring-cyan-400/30 resize-y"
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  disabled={!!scoreResult || submitting}
                />
                {submitError && (
                  <div className="flex items-center gap-2 text-sm text-red-400">
                    <XCircle className="h-4 w-4" />
                    {submitError}
                  </div>
                )}
                <div className="flex gap-3">
                  {!scoreResult ? (
                    <Button
                      onClick={submitAnswer}
                      disabled={!userAnswer.trim() || submitting}
                      className="bg-cyan-500/90 hover:bg-cyan-500 text-white border-0"
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          提交中...
                        </>
                      ) : (
                        "提交答案"
                      )}
                    </Button>
                  ) : (
                    <>
                      <Button
                        onClick={nextQuestion}
                        disabled={
                          currentQuestionIndex >= questionList.length - 1
                        }
                        className="bg-cyan-500/90 hover:bg-cyan-500 text-white border-0"
                      >
                        下一题
                        <ChevronRight className="h-4 w-4 ml-1" />
                      </Button>
                      <Button
                        variant="outline"
                        onClick={exitPractice}
                        className="border-white/10 hover:bg-white/5"
                      >
                        返回列表
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {/* ---- Score result ---- */}
              {scoreResult && (
                <div className="glass-card p-6 rounded-xl animate-slide-up space-y-4">
                  <div className="flex items-center gap-6">
                    {/* Score number */}
                    <div className="flex flex-col items-center justify-center shrink-0">
                      <span
                        className={`text-5xl font-bold ${getScoreColor(
                          scoreResult.score
                        )}`}
                      >
                        {scoreResult.score}
                      </span>
                      <span className="text-sm text-muted-foreground mt-1">
                        得分
                      </span>
                    </div>

                    {/* Feedback */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        {scoreResult.score >= 60 ? (
                          <CheckCircle className="h-5 w-5 text-emerald-400" />
                        ) : (
                          <XCircle className="h-5 w-5 text-red-400" />
                        )}
                        <span className="font-medium text-foreground">
                          评测反馈
                        </span>
                        <Badge
                          variant="outline"
                          className="border-white/10 text-muted-foreground"
                        >
                          第 {scoreResult.attempt_no} 次尝试
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                        {scoreResult.feedback}
                      </p>
                    </div>
                  </div>

                  {/* Reference answer */}
                  <div className="rounded-lg border border-emerald-400/10 bg-emerald-400/5 p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Lightbulb className="h-4 w-4 text-emerald-400" />
                      <span className="text-sm font-medium text-emerald-400">
                        参考答案
                      </span>
                    </div>
                    <p className="text-sm text-foreground/80 whitespace-pre-wrap leading-relaxed">
                      {scoreResult.reference_answer}
                    </p>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      ) : (
        /* ===== Normal mode view ===== */
        <>
          {/* Mode tabs - segmented control */}
          <div className="inline-flex rounded-xl border border-white/5 bg-white/[0.03] p-1 animate-fade-in">
            {modeTabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => handleModeChange(tab.key)}
                className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${
                  mode === tab.key
                    ? "bg-white/[0.08] text-cyan-400 shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ===== Browse mode ===== */}
          {mode === "browse" && (
            <div className="space-y-6 animate-fade-in">
              {/* Categories */}
              {loadingCategories ? (
                <div className="glass-card p-6 rounded-xl">
                  <LoadingSpinner text="加载分类中..." />
                </div>
              ) : categoriesError ? (
                <ErrorDisplay
                  message={categoriesError}
                  onRetry={loadCategories}
                />
              ) : categories.length === 0 ? (
                <EmptyState
                  icon={<BookOpen className="h-8 w-8 text-muted-foreground/50" />}
                  title="暂无题目分类"
                  description="后端服务可能尚未导入题库数据"
                />
              ) : (
                <>
                  <h2 className="text-lg font-semibold text-foreground">
                    题目分类
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categories.map((cat, idx) => {
                      const Icon = getCategoryIcon(cat.category);
                      return (
                        <div
                          key={`${cat.category}-${cat.subcategory ?? ""}`}
                          className={`glass-card glass-card-hover p-6 rounded-xl cursor-pointer animate-slide-up ${
                            selectedCategory === cat.category
                              ? "neon-border"
                              : ""
                          }`}
                          style={{ animationDelay: `${idx * 50}ms` }}
                          onClick={() => handleSelectCategory(cat.category)}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-cyan-400/10 flex items-center justify-center">
                                <Icon className="h-5 w-5 text-cyan-400" />
                              </div>
                              <div>
                                <h3 className="font-semibold text-foreground">
                                  {cat.category}
                                </h3>
                                {cat.subcategory && (
                                  <p className="text-sm text-muted-foreground mt-0.5">
                                    {cat.subcategory}
                                  </p>
                                )}
                              </div>
                            </div>
                            <Badge
                              variant="secondary"
                              className="bg-white/[0.06] text-muted-foreground"
                            >
                              {cat.count} 题
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Questions for selected category */}
              {selectedCategory && (
                <div className="glass-card p-6 rounded-xl animate-slide-up">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-foreground">
                        {selectedCategory} 题目
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        共 {browseQuestions.length} 题
                      </p>
                    </div>
                  </div>
                  {loadingQuestions ? (
                    <LoadingSpinner text="加载题目中..." />
                  ) : questionsError ? (
                    <ErrorDisplay
                      message={questionsError}
                      onRetry={() => loadQuestions(selectedCategory)}
                    />
                  ) : browseQuestions.length === 0 ? (
                    <EmptyState
                      icon={
                        <BookOpen className="h-8 w-8 text-muted-foreground/50" />
                      }
                      title="该分类暂无题目"
                    />
                  ) : (
                    <div className="space-y-3">
                      {browseQuestions.map((q, idx) => (
                        <QuestionListItem
                          key={q.id}
                          question={q}
                          index={idx}
                          onClick={() =>
                            openQuestion(q, browseQuestions, idx)
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ===== Match mode ===== */}
          {mode === "match" && (
            <div className="space-y-6 animate-fade-in">
              {/* Filters */}
              <div className="glass-card p-6 rounded-xl">
                <div className="flex items-center gap-2 mb-4">
                  <Filter className="h-5 w-5 text-cyan-400" />
                  <h3 className="font-semibold text-foreground">匹配设置</h3>
                </div>
                <div className="flex flex-wrap items-end gap-6">
                  {/* Difficulty selector */}
                  <div>
                    <label className="text-sm text-muted-foreground block mb-2">
                      难度
                    </label>
                    <div className="inline-flex rounded-lg border border-white/5 bg-white/[0.03] p-1">
                      {(
                        ["all", "easy", "medium", "hard"] as const
                      ).map((d) => (
                        <button
                          key={d}
                          onClick={() => setMatchDifficulty(d)}
                          className={`px-3 py-1.5 rounded-md text-sm transition-all ${
                            matchDifficulty === d
                              ? "bg-white/[0.08] text-cyan-400"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {d === "all" ? "全部" : DIFFICULTY_LABELS[d]}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Count selector */}
                  <div>
                    <label className="text-sm text-muted-foreground block mb-2">
                      题数
                    </label>
                    <div className="inline-flex rounded-lg border border-white/5 bg-white/[0.03] p-1">
                      {[5, 10, 20].map((c) => (
                        <button
                          key={c}
                          onClick={() => setMatchCount(c)}
                          className={`px-3 py-1.5 rounded-md text-sm transition-all ${
                            matchCount === c
                              ? "bg-white/[0.08] text-cyan-400"
                              : "text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Match button */}
                  <Button
                    onClick={handleStartMatch}
                    disabled={loadingMatch}
                    className="bg-cyan-500/90 hover:bg-cyan-500 text-white border-0"
                  >
                    {loadingMatch ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        匹配中...
                      </>
                    ) : (
                      <>
                        <Search className="h-4 w-4 mr-2" />
                        开始匹配
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Match error */}
              {matchError && (
                <ErrorDisplay
                  message={matchError}
                  onRetry={handleStartMatch}
                />
              )}

              {/* Match results */}
              {hasMatched && !loadingMatch && (
                <div className="space-y-4 animate-fade-in">
                  {matchStrategy && (
                    <div className="flex items-center gap-2 text-sm">
                      <Award className="h-4 w-4 text-cyan-400" />
                      <span className="text-muted-foreground">
                        匹配策略：
                      </span>
                      <span className="text-foreground">{matchStrategy}</span>
                    </div>
                  )}
                  {matchedQuestions.length === 0 ? (
                    <EmptyState
                      icon={
                        <Search className="h-8 w-8 text-muted-foreground/50" />
                      }
                      title="未匹配到题目"
                      description="尝试调整难度或题数后重新匹配"
                    />
                  ) : (
                    <div className="space-y-3">
                      {matchedQuestions.map((q, idx) => (
                        <QuestionListItem
                          key={q.id}
                          question={q}
                          index={idx}
                          onClick={() =>
                            openQuestion(q, matchedQuestions, idx)
                          }
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Initial empty state (before first match) */}
              {!hasMatched && !loadingMatch && !matchError && (
                <EmptyState
                  icon={
                    <Search className="h-8 w-8 text-muted-foreground/50" />
                  }
                  title="设置筛选条件后开始匹配"
                  description="系统将根据你的简历和目标岗位智能推荐题目"
                />
              )}
            </div>
          )}

          {/* ===== Review mode (错题重做) ===== */}
          {mode === "review" && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <RefreshCw className="h-5 w-5 text-cyan-400" />
                  <h2 className="text-lg font-semibold text-foreground">
                    推荐复习
                  </h2>
                </div>
                {reviewLoaded && !loadingReview && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={loadReviewQuestions}
                    className="border-white/10 hover:bg-white/5"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    刷新
                  </Button>
                )}
              </div>
              {loadingReview ? (
                <div className="glass-card p-6 rounded-xl">
                  <LoadingSpinner text="加载推荐题目中..." />
                </div>
              ) : reviewError ? (
                <ErrorDisplay
                  message={reviewError}
                  onRetry={loadReviewQuestions}
                />
              ) : reviewQuestions.length === 0 ? (
                <EmptyState
                  icon={<Award className="h-8 w-8 text-muted-foreground/50" />}
                  title="暂无推荐题目"
                  description="完成一些练习后，系统会为你推荐需要复习的题目"
                />
              ) : (
                <div className="space-y-3">
                  {reviewQuestions.map((q, idx) => (
                    <QuestionListItem
                      key={q.id}
                      question={q}
                      index={idx}
                      onClick={() => openQuestion(q, reviewQuestions, idx)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
