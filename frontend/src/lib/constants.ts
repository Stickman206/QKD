export const APP_NAME = "Interview AI";
export const APP_DESCRIPTION = "RAG + 实时语音面试系统";

export const NAV_ITEMS = [
  {
    title: "首页",
    href: "/",
    icon: "Home",
  },
  {
    title: "简历工坊",
    href: "/resume",
    icon: "FileText",
  },
  {
    title: "RAG题库",
    href: "/qa",
    icon: "BookOpen",
  },
  {
    title: "语音面试",
    href: "/interview",
    icon: "Mic",
  },
];

export const POSITION_LABELS: Record<string, string> = {
  frontend: "前端开发",
  backend: "后端开发",
  fullstack: "全栈开发",
  ai: "AI工程师",
};

export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "简单",
  medium: "中等",
  hard: "困难",
};

export const PRIORITY_LABELS: Record<string, string> = {
  high: "高优先级",
  medium: "中优先级",
  low: "低优先级",
};
