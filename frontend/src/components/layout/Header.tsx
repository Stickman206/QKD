"use client";

import { APP_NAME } from "@/lib/constants";
import { Button } from "@/components/ui/button";
import { Moon, Sun, Zap, ChevronDown, Check } from "lucide-react";
import { useEffect, useState, useRef } from "react";

const MODEL_KEY = "interview_selected_model";

interface ModelOption {
  id: string;
  name: string;
  provider: string;
  description: string;
  free: boolean;
}

const DEFAULT_MODELS: ModelOption[] = [
  { id: "nvidia/nemotron-3-ultra-550b-a55b:free", name: "Nemotron Ultra", provider: "OpenRouter", description: "NVIDIA 550B 参数，免费", free: true },
  { id: "qwen/qwen-2.5-72b-instruct:free", name: "Qwen 2.5 72B", provider: "OpenRouter", description: "通义千问 72B，免费", free: true },
  { id: "google/gemini-2.0-flash-exp:free", name: "Gemini 2.0 Flash", provider: "OpenRouter", description: "Google Flash 模型，免费", free: true },
  { id: "meta-llama/llama-3.1-405b-instruct:free", name: "Llama 3.1 405B", provider: "OpenRouter", description: "Meta 405B 参数，免费", free: true },
  { id: "deepseek/deepseek-chat-v3-0324:free", name: "DeepSeek V3", provider: "OpenRouter", description: "DeepSeek V3 聊天，免费", free: true },
  { id: "qwen-plus", name: "Qwen Plus", provider: "DashScope", description: "通义千问 Plus（需 API Key）", free: false },
  { id: "qwen-max", name: "Qwen Max", provider: "DashScope", description: "通义千问 Max（需 API Key）", free: false },
];

export function Header() {
  const [isDark, setIsDark] = useState(true);
  const [models, setModels] = useState<ModelOption[]>(DEFAULT_MODELS);
  const [selectedId, setSelectedId] = useState<string>(DEFAULT_MODELS[0].id);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Dark mode toggle
  useEffect(() => {
    const html = document.documentElement;
    if (isDark) {
      html.classList.add("dark");
      html.classList.remove("light");
    } else {
      html.classList.add("light");
      html.classList.remove("dark");
    }
  }, [isDark]);

  // Load saved model from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(MODEL_KEY);
    if (saved) setSelectedId(saved);
  }, []);

  // Fetch available models from backend
  useEffect(() => {
    fetch("/api/models")
      .then((r) => r.json())
      .then((data) => {
        if (data.models?.length) {
          setModels(data.models);
          if (data.default && !localStorage.getItem(MODEL_KEY)) {
            setSelectedId(data.default);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSelect = (id: string) => {
    setSelectedId(id);
    localStorage.setItem(MODEL_KEY, id);
    setOpen(false);
    // Dispatch custom event so other components can react
    window.dispatchEvent(new CustomEvent("model-changed", { detail: { model: id } }));
  };

  const current = models.find((m) => m.id === selectedId) || models[0];

  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/5 bg-card/40 px-6 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-1.5 rounded-full bg-cyan-400 glow-dot text-cyan-400 animate-glow-pulse" />
          <h2 className="text-sm font-semibold text-foreground/90">{APP_NAME}</h2>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {/* Model selector dropdown */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setOpen(!open)}
            className="flex items-center gap-1.5 rounded-lg border border-white/5 bg-white/[0.03] px-3 py-1.5 hover:bg-white/[0.06] transition-colors"
          >
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
            <span className="text-xs text-foreground/80 max-w-[120px] truncate">{current.name}</span>
            <ChevronDown className={`h-3 w-3 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
          {open && (
            <div className="absolute right-0 top-full mt-1 w-72 rounded-xl border border-white/10 bg-card/95 backdrop-blur-xl shadow-2xl z-50 overflow-hidden animate-fade-in">
              <div className="px-3 py-2 border-b border-white/5">
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider">选择 AI 模型</p>
              </div>
              <div className="max-h-80 overflow-y-auto py-1">
                {models.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => handleSelect(m.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors ${
                      m.id === selectedId ? "bg-cyan-400/10" : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground/90 truncate">{m.name}</span>
                        {m.free && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded text-[9px] font-medium bg-emerald-400/15 text-emerald-400">免费</span>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5 truncate">{m.description}</p>
                    </div>
                    {m.id === selectedId && <Check className="h-4 w-4 shrink-0 text-cyan-400" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Dark mode toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsDark(!isDark)}
          className="h-9 w-9 hover:bg-white/[0.05]"
        >
          {isDark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </Button>
      </div>
    </header>
  );
}
