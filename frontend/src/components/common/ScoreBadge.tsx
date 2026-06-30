import { cn } from "@/lib/utils";

interface ScoreBadgeProps {
  score: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

function getScoreColor(score: number) {
  if (score >= 85) return { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", glow: "shadow-[0_0_12px_rgba(52,211,153,0.15)]" };
  if (score >= 70) return { text: "text-cyan-400", bg: "bg-cyan-400/10", border: "border-cyan-400/20", glow: "shadow-[0_0_12px_rgba(34,211,238,0.15)]" };
  if (score >= 60) return { text: "text-amber-400", bg: "bg-amber-400/10", border: "border-amber-400/20", glow: "shadow-[0_0_12px_rgba(251,191,36,0.15)]" };
  return { text: "text-red-400", bg: "bg-red-400/10", border: "border-red-400/20", glow: "shadow-[0_0_12px_rgba(248,113,113,0.15)]" };
}

export function ScoreBadge({ score, size = "md", className }: ScoreBadgeProps) {
  const colors = getScoreColor(score);
  const sizeMap = {
    sm: "h-6 px-2 text-xs",
    md: "h-8 px-3 text-sm",
    lg: "h-10 px-4 text-base",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-lg border font-bold tabular-nums",
        colors.text,
        colors.bg,
        colors.border,
        colors.glow,
        sizeMap[size],
        className
      )}
    >
      {score}
    </span>
  );
}

interface ScoreBarProps {
  label: string;
  score: number;
  max?: number;
}

export function ScoreBar({ label, score, max = 100 }: ScoreBarProps) {
  const colors = getScoreColor(score);
  const percentage = (score / max) * 100;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className={cn("font-semibold tabular-nums", colors.text)}>{score}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
        <div
          className={cn("h-full rounded-full transition-all duration-700", colors.bg.replace("/10", "/40"))}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
