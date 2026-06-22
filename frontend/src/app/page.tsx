import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, BookOpen, Mic, BarChart3 } from "lucide-react";

const features = [
  {
    title: "智能简历工坊",
    description: "上传简历，AI基于STAR法则自动优化，突出技术难点和业务价值",
    icon: FileText,
    href: "/resume",
    color: "text-blue-500",
  },
  {
    title: "RAG智能题库",
    description: "上传技术文档，构建知识库，检索增强生成精准答案",
    icon: BookOpen,
    href: "/qa",
    color: "text-green-500",
  },
  {
    title: "实时语音面试",
    description: "VAD自动断句，实时语音交互，语义缓存降低成本",
    icon: Mic,
    href: "/interview",
    color: "text-purple-500",
  },
  {
    title: "智能评估报告",
    description: "多维评分雷达图，针对性推荐复习材料",
    icon: BarChart3,
    href: "/report",
    color: "text-orange-500",
  },
];

export default function HomePage() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">欢迎使用 Interview AI</h1>
        <p className="text-muted-foreground">
          基于RAG技术的智能面试系统，集成实时语音交互能力
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {features.map((feature) => (
          <Link key={feature.href} href={feature.href}>
            <Card className="h-full transition-all hover:shadow-lg hover:scale-[1.02]">
              <CardHeader>
                <div className="flex items-center gap-4">
                  <div className={`p-2 rounded-lg bg-muted ${feature.color}`}>
                    <feature.icon className="h-6 w-6" />
                  </div>
                  <div>
                    <CardTitle>{feature.title}</CardTitle>
                    <CardDescription className="mt-1">
                      {feature.description}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>系统特点</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <h4 className="font-semibold">智能RAG</h4>
              <p className="text-sm text-muted-foreground">
                基于向量检索的增强生成，答案带原文溯源
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold">实时语音</h4>
              <p className="text-sm text-muted-foreground">
                VAD自动断句，自然流畅的语音交互体验
              </p>
            </div>
            <div className="space-y-2">
              <h4 className="font-semibold">成本优化</h4>
              <p className="text-sm text-muted-foreground">
                语义缓存+模型分级，单次面试成本降至1/10
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
