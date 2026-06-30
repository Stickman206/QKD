import Link from "next/link";
import {
  FileText,
  BookOpen,
  Mic,
  BarChart3,
  Sparkles,
  Zap,
  Brain,
  TrendingUp,
  ArrowRight,
  Layers,
  Database,
  DollarSign,
  Timer,
} from "lucide-react";

const features = [
  {
    title: "智能简历工坊",
    description: "上传简历，AI基于STAR法则自动优化，突出技术难点和业务价值",
    icon: FileText,
    href: "/resume",
  },
  {
    title: "RAG智能题库",
    description: "上传技术文档，构建知识库，检索增强生成精准答案",
    icon: BookOpen,
    href: "/qa",
  },
  {
    title: "实时语音面试",
    description: "VAD自动断句，实时语音交互，语义缓存降低成本",
    icon: Mic,
    href: "/interview",
  },
  {
    title: "智能评估报告",
    description: "多维评分雷达图，针对性推荐复习材料",
    icon: BarChart3,
    href: "/report",
  },
];

const stats = [
  {
    label: "核心模块",
    value: "4大",
    icon: Layers,
  },
  {
    label: "题库规模",
    value: "300+",
    icon: Database,
  },
  {
    label: "单次成本",
    value: "¥0.5/次",
    icon: DollarSign,
  },
  {
    label: "首响延迟",
    value: "<2s",
    icon: Timer,
  },
];

const systemFeatures = [
  {
    title: "智能RAG检索",
    description: "基于向量检索的增强生成，答案带原文溯源，知识随时更新",
    icon: Brain,
  },
  {
    title: "实时语音交互",
    description: "VAD自动断句，自然流畅的语音交互体验，毫秒级响应",
    icon: Zap,
  },
  {
    title: "成本优化引擎",
    description: "语义缓存+模型分级，单次面试成本降至1/10，性价比极致",
    icon: TrendingUp,
  },
];

export default function HomePage() {
  return (
    <div className="space-y-16">
      {/* Hero Section */}
      <section className="animate-fade-in space-y-6 pt-8 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-sm text-muted-foreground">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <span>下一代智能面试引擎</span>
        </div>
        <h1 className="gradient-text text-5xl font-bold tracking-tight sm:text-6xl">
          Interview AI
        </h1>
        <p className="text-xl font-medium text-foreground/80">
          RAG + 实时语音面试系统
        </p>
        <p className="mx-auto max-w-2xl text-base text-muted-foreground">
          融合检索增强生成与实时语音交互，打造从简历优化、题库构建到模拟面试、评估报告的全链路智能面试平台
        </p>
      </section>

      {/* Feature Cards */}
      <section className="animate-slide-up grid gap-6 md:grid-cols-2">
        {features.map((feature) => (
          <Link
            key={feature.href}
            href={feature.href}
            className="glass-card glass-card-hover group block p-6 rounded-xl"
          >
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/5">
                <feature.icon className="h-6 w-6 text-cyan-400" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold text-foreground/90">
                  {feature.title}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground/40 transition-transform group-hover:translate-x-1 group-hover:text-cyan-400" />
            </div>
          </Link>
        ))}
      </section>

      {/* Stats Section */}
      <section className="animate-fade-in grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="glass-card glass-card-hover p-6 rounded-xl text-center"
          >
            <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/5">
              <stat.icon className="h-5 w-5 text-cyan-400" />
            </div>
            <div className="gradient-text text-2xl font-bold">
              {stat.value}
            </div>
            <div className="mt-1 text-sm text-muted-foreground">
              {stat.label}
            </div>
          </div>
        ))}
      </section>

      {/* System Features Section */}
      <section className="animate-slide-up space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/5">
            <Sparkles className="h-4 w-4 text-cyan-400" />
          </div>
          <h2 className="text-2xl font-bold text-foreground/90">系统特性</h2>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {systemFeatures.map((item) => (
            <div
              key={item.title}
              className="glass-card glass-card-hover group p-6 rounded-xl"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/5">
                <item.icon className="h-6 w-6 text-cyan-400" />
              </div>
              <h3 className="mb-2 font-semibold text-foreground/90">
                {item.title}
              </h3>
              <p className="text-sm text-muted-foreground">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
