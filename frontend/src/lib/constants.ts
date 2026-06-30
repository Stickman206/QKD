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
  {
    title: "评估报告",
    href: "/report",
    icon: "BarChart3",
  },
];

export const POSITION_LABELS: Record<string, string> = {
  frontend: "前端开发",
  backend: "后端开发",
  fullstack: "全栈开发",
  ai: "AI工程师",
};

export const LEVEL_LABELS: Record<string, string> = {
  junior: "应届/初级",
  mid: "中级(1-3年)",
  senior: "高级(3年+)",
};

export const DIFFICULTY_LABELS: Record<string, string> = {
  easy: "简单",
  medium: "中等",
  hard: "困难",
};

export const QUESTION_TYPE_LABELS: Record<string, string> = {
  concept: "概念题",
  coding: "编程题",
  scenario: "场景题",
  project: "项目题",
};

export const INTERVIEW_TYPE_LABELS: Record<string, string> = {
  technical: "技术面",
  project: "项目面",
  comprehensive: "综合面",
};

export const PRIORITY_LABELS: Record<string, string> = {
  high: "高优先级",
  medium: "中优先级",
  low: "低优先级",
};

export const REVIEW_STATUS_LABELS: Record<string, string> = {
  draft: "草稿",
  pending: "待审核",
  approved: "已通过",
  rejected: "已驳回",
};

export const DIMENSION_LABELS: Record<string, string> = {
  technical_depth: "技术深度",
  communication: "表达沟通",
  problem_solving: "问题解决",
  code_quality: "代码质量",
  system_design: "系统设计",
};
