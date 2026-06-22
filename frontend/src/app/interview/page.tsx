"use client";

import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Mic, MicOff, Play, Square, Clock, Zap, Volume2 } from "lucide-react";
import { api } from "@/lib/api";
import type { InterviewSession, ServerMessage } from "@/types";

interface Message {
  role: "user" | "assistant";
  content: string;
}

export default function InterviewPage() {
  const [session, setSession] = useState<InterviewSession | null>(null);
  const [status, setStatus] = useState<"idle" | "connecting" | "active" | "ended">("idle");
  const [messages, setMessages] = useState<Message[]>([]);
  const [currentTranscript, setCurrentTranscript] = useState("");
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [cacheHits, setCacheHits] = useState(0);
  const [duration, setDuration] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const startInterview = async () => {
    setStatus("connecting");
    try {
      const newSession = await api.voice.createSession({
        position: "backend",
        difficulty: "medium",
        language: "zh",
        use_cache: true,
        model_upgrade_trigger: true,
      });
      setSession(newSession);
      setStatus("active");

      // Connect WebSocket
      const ws = api.voice.connectWebSocket(newSession.id);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const data: ServerMessage = JSON.parse(event.data);
        handleServerMessage(data);
      };

      ws.onclose = () => {
        setStatus("ended");
      };

      // Start timer
      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);
    } catch (error) {
      console.error("Failed to start interview:", error);
      setStatus("idle");
    }
  };

  const handleServerMessage = (data: ServerMessage) => {
    switch (data.type) {
      case "transcript":
        if (data.is_final) {
          setMessages((prev) => [...prev, { role: "user", content: data.text }]);
          setCurrentTranscript("");
        } else {
          setCurrentTranscript(data.text);
        }
        break;
      case "response":
        if (data.is_final) {
          setMessages((prev) => [...prev, { role: "assistant", content: data.text }]);
        }
        break;
      case "cache_hit":
        setCacheHits((h) => h + 1);
        break;
      case "audio_start":
        setIsSpeaking(true);
        break;
      case "audio_end":
        setIsSpeaking(false);
        break;
    }
  };

  const endInterview = async () => {
    if (session) {
      await api.voice.endSession(session.id);
    }
    wsRef.current?.close();
    if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    setStatus("ended");
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  useEffect(() => {
    return () => {
      wsRef.current?.close();
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">实时语音面试</h1>
        <p className="text-muted-foreground">
          VAD自动断句，实时语音交互，语义缓存降低成本
        </p>
      </div>

      {/* 状态栏 */}
      <Card>
        <CardContent className="py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Badge
                variant={
                  status === "active"
                    ? "default"
                    : status === "ended"
                    ? "secondary"
                    : "outline"
                }
              >
                {status === "idle" && "准备就绪"}
                {status === "connecting" && "连接中..."}
                {status === "active" && "面试进行中"}
                {status === "ended" && "已结束"}
              </Badge>
              <span className="text-sm text-muted-foreground">
                后端开发工程师 · 中等难度
              </span>
            </div>
            <div className="flex items-center gap-4">
              {status === "active" && (
                <>
                  <div className="flex items-center gap-1 text-sm">
                    <Clock className="h-4 w-4" />
                    {formatDuration(duration)}
                  </div>
                  <div className="flex items-center gap-1 text-sm">
                    <Zap className="h-4 w-4" />
                    缓存命中: {cacheHits}
                  </div>
                </>
              )}
              {status === "idle" && (
                <Button onClick={startInterview}>
                  <Play className="h-4 w-4 mr-2" />
                  开始面试
                </Button>
              )}
              {status === "active" && (
                <Button variant="destructive" onClick={endInterview}>
                  <Square className="h-4 w-4 mr-2" />
                  结束面试
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* 对话区 */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>面试对话</CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[500px]">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <Mic className="h-16 w-16 mb-4" />
                  <p>点击"开始面试"启动语音交互</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg, i) => (
                    <div
                      key={i}
                      className={`flex ${
                        msg.role === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      <div
                        className={`max-w-[80%] p-3 rounded-lg ${
                          msg.role === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    </div>
                  ))}
                  {currentTranscript && (
                    <div className="flex justify-end">
                      <div className="bg-primary/50 text-primary-foreground p-3 rounded-lg animate-pulse">
                        <p>{currentTranscript}...</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>

        {/* 控制面板 */}
        <div className="space-y-4">
          {/* 语音状态 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">语音状态</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center gap-4">
                <div
                  className={`w-24 h-24 rounded-full flex items-center justify-center ${
                    isSpeaking
                      ? "bg-green-500 animate-pulse"
                      : status === "active"
                      ? "bg-primary"
                      : "bg-muted"
                  }`}
                >
                  {isSpeaking ? (
                    <Volume2 className="h-12 w-12 text-white" />
                  ) : (
                    <Mic className="h-12 w-12 text-white" />
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {isSpeaking ? "AI正在说话..." : status === "active" ? "等待说话" : "未开始"}
                </p>
              </div>
            </CardContent>
          </Card>

          {/* 成本统计 */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">成本统计</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>缓存命中</span>
                <Badge variant="outline">{cacheHits}次</Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span>预估成本</span>
                <Badge variant="outline">¥{(0.03 * (duration / 60)).toFixed(2)}</Badge>
              </div>
              <div className="flex justify-between text-sm">
                <span>节省成本</span>
                <Badge variant="outline" className="text-green-600">
                  ¥{(0.03 * cacheHits * 0.9).toFixed(2)}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
