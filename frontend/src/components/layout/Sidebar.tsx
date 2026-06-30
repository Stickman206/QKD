"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS } from "@/lib/constants";
import { Home, FileText, BookOpen, Mic, BarChart3, Sparkles } from "lucide-react";

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Home,
  FileText,
  BookOpen,
  Mic,
  BarChart3,
};

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden w-60 shrink-0 border-r border-white/5 bg-card/40 backdrop-blur-xl md:flex md:flex-col">
      {/* Logo */}
      <div className="flex h-14 items-center gap-2.5 border-b border-white/5 px-5">
        <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-400 to-violet-500">
          <Sparkles className="h-4 w-4 text-white" />
          <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-cyan-400 to-violet-500 opacity-50 blur-md" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-bold leading-tight">Interview AI</span>
          <span className="text-[10px] text-muted-foreground leading-tight">面试训练系统</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 p-3">
        {NAV_ITEMS.map((item) => {
          const Icon = iconMap[item.icon];
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200",
                isActive
                  ? "nav-active"
                  : "text-muted-foreground hover:bg-white/[0.03] hover:text-foreground"
              )}
            >
              {Icon && (
                <Icon className={cn(
                  "h-[18px] w-[18px] transition-colors",
                  isActive ? "text-cyan-400" : "text-muted-foreground group-hover:text-foreground"
                )} />
              )}
              {item.title}
              {isActive && (
                <div className="absolute right-2 h-1.5 w-1.5 rounded-full bg-cyan-400 glow-dot text-cyan-400" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-white/5 p-3">
        <div className="rounded-lg border border-white/5 bg-white/[0.02] p-3">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-400 glow-dot text-emerald-400" />
            <span className="text-xs text-muted-foreground">系统运行中</span>
          </div>
          <p className="mt-1.5 text-[10px] text-muted-foreground/60">v2.1.0 · RAG + Voice</p>
        </div>
      </div>
    </aside>
  );
}
