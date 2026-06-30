"use client";

import { useState, useRef, useEffect } from "react";
import {
  Mic, MicOff, Phone, PhoneOff, Bot, User, Settings,
  Volume2, Radio, Loader2, ChevronRight, ArrowLeft, Activity,
  type LucideIcon,
} from "lucide-react";
import { api } from "@/lib/api";
import { POSITION_LABELS, DIFFICULTY_LABELS, INTERVIEW_TYPE_LABELS } from "@/lib/constants";
import type {
  InterviewConfig, Position, Difficulty, InterviewType, UserProfile,
  InterviewQuestionType, InterviewSessionDetail,
} from "@/types";

/* ---------- Constants ---------- */

// Target number of questions per interview. The LLM may decide to end early
// (via "is_final" in the response) if the conversation has reached a natural
// conclusion. This constant is informational only.
const TARGET_QUESTION_COUNT = 6;

const DIMENSIONS = [
  { key: "technical_depth", label: "技术深度" },
  { key: "communication", label: "表达沟通" },
  { key: "problem_solving", label: "问题解决" },
  { key: "code_quality", label: "代码质量" },
  { key: "system_design", label: "系统设计" },
] as const;

const POSITIONS: Position[] = ["frontend", "backend", "fullstack", "ai"];
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];
const TYPES: InterviewType[] = ["technical", "project", "comprehensive"];

const TYPE_META: Record<InterviewType, { icon: LucideIcon; desc: string }> = {
  technical: { icon: Activity, desc: "考察技术原理与深度" },
  project: { icon: Radio, desc: "聚焦项目实战经验" },
  comprehensive: { icon: Settings, desc: "全方位综合评估" },
};

const DIFF_COLORS: Record<Difficulty, string> = {
  easy: "text-emerald-400 border-emerald-400/40 bg-emerald-400/10",
  medium: "text-cyan-400 border-cyan-400/40 bg-cyan-400/10",
  hard: "text-rose-400 border-rose-400/40 bg-rose-400/10",
};

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  score?: number;
}

/* ---------- Web Speech API types ---------- */

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

/* ---------- Helpers ---------- */

const fmt = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
const scoreColor = (n: number) =>
  n >= 85 ? "text-emerald-400" : n >= 75 ? "text-cyan-400" : "text-amber-400";

/* ---------- TTS Voice Selection (module-level cache) ---------- */
// Cached at module scope so React re-renders don't reset it.
let cachedVoice: SpeechSynthesisVoice | null = null;

function invalidateVoiceCache() {
  cachedVoice = null;
}

function pickChineseVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice) return cachedVoice;
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  // Prefer high-quality zh-CN voices (Neural/Online/Natural first).
  const zhVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("zh-cn"));
  const preferred = ["Natural", "Neural", "Online", "Premium", "Microsoft", "Google"];
  for (const keyword of preferred) {
    const match = zhVoices.find((v) => v.name.includes(keyword));
    if (match) {
      cachedVoice = match;
      return match;
    }
  }
  cachedVoice = zhVoices[0] || null;
  return cachedVoice;
}

const scoreBarColor = (n: number) =>
  n >= 85 ? "bg-emerald-400" : n >= 75 ? "bg-cyan-400" : "bg-amber-400";

/* ---------- Page ---------- */

export default function InterviewPage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<"setup" | "connecting" | "active" | "ended">("setup");
  const [phase, setPhase] = useState<"ai_speaking" | "user_turn" | "ai_feedback">("ai_speaking");
  const [finished, setFinished] = useState(false);
  const [iType, setIType] = useState<InterviewType>("technical");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [position, setPosition] = useState<Position>("backend");
  const [isMuted, setIsMuted] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [answer, setAnswer] = useState("");
  const [duration, setDuration] = useState(0);
  const [scores, setScores] = useState<number[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [overall, setOverall] = useState<number | null>(null);
  const [dimScores, setDimScores] = useState<Record<string, number>>({});
  // v2.2: questions are LLM-generated per turn, not from a static array.
  // We track the current question text + type and the last feedback.
  const [currentQuestion, setCurrentQuestion] = useState<string>("");
  const [currentQuestionType, setCurrentQuestionType] = useState<InterviewQuestionType>("skill_check");
  const [lastFeedback, setLastFeedback] = useState<string>("");
  const [totalQuestions, setTotalQuestions] = useState<number>(0);
  const [isScoring, setIsScoring] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const phaseRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");

  useEffect(() => {
    api.auth.me().then(setUser).catch(() => setUser(null));
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (status === "active") {
      timerRef.current = setInterval(() => setDuration((d) => d + 1), 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [status]);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (phaseRef.current) clearTimeout(phaseRef.current);
    // Stop any in-progress audio capture cleanly.
    try { audioProcessorRef.current?.disconnect(); } catch {}
    try { audioSourceRef.current?.disconnect(); } catch {}
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(() => {});
    }
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    window.speechSynthesis?.cancel();
  }, []);

  /* ---------- TTS (text-to-speech) ---------- */
  // Ensure voice list is refreshed once it loads (Chrome/Edge load async).
  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    const handler = () => {
      invalidateVoiceCache();
      pickChineseVoice();
    };
    window.speechSynthesis.addEventListener?.("voiceschanged", handler);
    // Trigger initial pick in case voices are already loaded.
    pickChineseVoice();
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", handler);
    };
  }, []);

  const speak = (text: string): Promise<void> => {
    return new Promise(async (resolve) => {
      // Cancel anything currently playing.
      try { window.speechSynthesis?.cancel(); } catch {}

      // Try edge-tts (high-quality neural voice) first.
      try {
        const blob = await api.voice.tts(text);
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        audio.onended = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        audio.onerror = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        await audio.play();
        return;
      } catch (err) {
        console.warn("[speak] edge-tts failed, falling back to Web Speech API:", err);
      }

      // Fallback: browser's Web Speech API.
      if (!window.speechSynthesis) {
        setTimeout(() => resolve(), 3000);
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "zh-CN";
      // Slightly slower + a touch lower pitch reads as more human / less robotic.
      utter.rate = 0.95;
      utter.pitch = 0.98;
      utter.volume = 1.0;
      const voice = pickChineseVoice();
      if (voice) utter.voice = voice;
      utter.onend = () => resolve();
      utter.onerror = () => resolve();
      window.speechSynthesis.speak(utter);
    });
  };

  /* ---------- ASR (local backend via sherpa-onnx Whisper) ----------
   *
   * v2.2: We replaced the browser's Web Speech API with a local backend
   * ASR (sherpa-onnx + Whisper tiny multilingual). The flow is:
   *   1. User clicks mic button  -> getUserMedia + AudioContext + ScriptProcessor
   *                                records 16kHz/16-bit/mono PCM into pcmChunksRef.
   *   2. User speaks             -> audio is captured, no real-time feedback.
   *   3. User clicks mic again   -> stopListening() closes the audio context.
   *   4. User clicks "说完了"     -> submitAnswer() calls transcribeRecording()
   *                                to convert PCM -> Int16 -> POST /api/voice/asr
   *                                to get Chinese text, then submits to LLM.
   *
   * Trade-off: no real-time transcription feedback. In return, accuracy
   * is much better for Chinese technical terms.
   */

  // Audio capture refs (separate from the recognitionRef we kept for
  // backwards-compat — we now store the processor / source here).
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);
  const audioProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const audioSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const pcmChunksRef = useRef<Float32Array[]>([]);
  // Volume meter state (RMS of the most recent 4096-sample frame, 0..1).
  const [micLevel, setMicLevel] = useState<number>(0);

  const startListening = async () => {
    // If already listening, this is a toggle-off (handled by button onClick).
    if (isListening) {
      stopListening();
      return;
    }
    try {
      // IMPORTANT: do NOT force sampleRate: 16000 here. Many mics only
      // support 44100/48000; a strict 16kHz constraint gets silently
      // rejected and the stream yields zero samples. Let the device pick
      // its native rate; the AudioContext below will resample to 16kHz.
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      audioStreamRef.current = stream;

      const Ctx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
      // Request 16kHz from the AudioContext. The browser resamples from the
      // device's native rate. If 16kHz is rejected, fall back to default.
      let ctx: AudioContext;
      try {
        ctx = new Ctx({ sampleRate: 16000 });
      } catch {
        ctx = new Ctx();
        console.warn("[asr] 16kHz AudioContext rejected, using device default",
                     ctx.sampleRate);
      }
      audioContextRef.current = ctx;

      // CRITICAL: AudioContext starts in 'suspended' state. Must resume()
      // inside a user-gesture handler, otherwise no audio flows.
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      audioSourceRef.current = source;

      // ScriptProcessor captures raw PCM frames in 4096-sample chunks.
      // Deprecated but still universally supported; AudioWorklet is the
      // modern replacement but adds complexity for no real win here.
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      audioProcessorRef.current = processor;
      pcmChunksRef.current = [];

      processor.onaudioprocess = (e: AudioProcessingEvent) => {
        const input = e.inputBuffer.getChannelData(0);
        // Copy because the buffer is reused by the AudioContext.
        pcmChunksRef.current.push(new Float32Array(input));
        // Compute RMS for the volume meter.
        let sum = 0;
        for (let i = 0; i < input.length; i++) sum += input[i] * input[i];
        const rms = Math.sqrt(sum / input.length);
        setMicLevel(Math.min(1, rms * 4));  // *4 to make quiet speech visible
      };

      source.connect(processor);
      // Connect to a silent gain node, NOT ctx.destination. Connecting to
      // destination routes audio to speakers and creates a feedback loop.
      // (Some Chrome versions also require a non-zero connection path for
      // the processor to actually fire onaudioprocess.)
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      processor.connect(silentGain);
      silentGain.connect(ctx.destination);

      console.log(
        `[asr] mic capture started: sampleRate=${ctx.sampleRate}Hz, ` +
        `deviceRate=${stream.getAudioTracks()[0]?.getSettings().sampleRate}Hz, ` +
        `channelCount=${stream.getAudioTracks()[0]?.getSettings().channelCount}`
      );

      setIsListening(true);
      setInterimText("正在聆听...");
    } catch (err) {
      console.warn("[asr] Failed to start mic capture:", err);
      alert("无法访问麦克风，请在浏览器中允许麦克风权限");
      setIsListening(false);
    }
  };

  const stopListening = () => {
    // Disconnect audio nodes.
    try { audioProcessorRef.current?.disconnect(); } catch {}
    try { audioSourceRef.current?.disconnect(); } catch {}
    audioProcessorRef.current = null;
    audioSourceRef.current = null;
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(() => {});
    }
    audioContextRef.current = null;
    // Release the mic.
    if (audioStreamRef.current) {
      audioStreamRef.current.getTracks().forEach((t) => t.stop());
    }
    audioStreamRef.current = null;
    setIsListening(false);
    setMicLevel(0);
    setInterimText("");
  };

  // Convert the captured Float32 chunks to little-endian Int16 PCM bytes
  // and POST to /api/voice/asr. Returns the transcribed Chinese text.
  const transcribeRecording = async (): Promise<string> => {
    const chunks = pcmChunksRef.current;
    pcmChunksRef.current = [];
    if (chunks.length === 0) {
      console.warn("[asr] no chunks captured (mic didn't fire onaudioprocess?)");
      return "";
    }

    // Concatenate.
    const total = chunks.reduce((acc, c) => acc + c.length, 0);
    console.log(`[asr] captured ${chunks.length} chunks, ${total} samples (${(total / 16000).toFixed(2)}s @ 16kHz)`);
    if (total < 1600) {
      // Less than 100ms of audio — too short to transcribe reliably.
      console.warn(`[asr] audio too short: ${total} samples`);
      return "";
    }
    const combined = new Float32Array(total);
    let off = 0;
    for (const c of chunks) {
      combined.set(c, off);
      off += c.length;
    }

    // Float32 [-1, 1] -> Int16 little-endian.
    const int16 = new Int16Array(combined.length);
    let maxAbs = 0;
    for (let i = 0; i < combined.length; i++) {
      const s = Math.max(-1, Math.min(1, combined[i]));
      if (Math.abs(s) > maxAbs) maxAbs = Math.abs(s);
      int16[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    }
    console.log(`[asr] converted to int16: ${int16.byteLength} bytes, peak amplitude=${(maxAbs * 100).toFixed(1)}%`);

    if (maxAbs < 0.001) {
      console.warn("[asr] audio is essentially silent (peak < 0.1%)");
    }

    // Hand the ArrayBuffer to the api helper (api.voice.asr accepts
    // ArrayBuffer | Blob).
    try {
      const text = await api.voice.asr(int16.buffer);
      console.log(`[asr] backend returned: ${JSON.stringify(text).slice(0, 200)}`);
      return text.trim();
    } catch (err) {
      console.warn("[asr] Backend transcription failed:", err);
      return "";
    }
  };

  // v2.2: Speak a question (text) and transition to user_turn. The question
  // is provided directly (LLM-generated), no array indexing.
  const speakQuestionText = async (text: string) => {
    setPhase("ai_speaking");
    await speak(text);
    setPhase("user_turn");
    setAnswer("");
    setInterimText("");
    setTimeout(() => startListening(), 500);
  };

  // Backwards-compat shim: if any code path still passes an idx, ignore it
  // and use the currentQuestion state.
  const speakQuestion = async (_idx?: number) => {
    if (currentQuestion) {
      await speakQuestionText(currentQuestion);
    } else {
      setPhase("user_turn");
    }
  };

  const submitAnswer = async () => {
    // Stop mic capture (releases the device) and prepare to submit.
    stopListening();

    // v2.2: We have two possible sources of the user's answer:
    //   1. They typed it into the input field (state.answer)
    //   2. They spoke it (PCM chunks in pcmChunksRef) — needs ASR
    // Prefer the typed text; if empty, transcribe the recording.
    let text = answer.trim();
    if (!text) {
      setInterimText("正在转写语音...");
      text = await transcribeRecording();
      setInterimText("");
    }
    if (!text) {
      alert("没有检测到有效回答，请重试或直接输入。");
      setPhase("user_turn");
      return;
    }

    if (!sessionId) {
      setMessages((m) => [...m, { id: `${Date.now()}-u`, role: "user", content: text }]);
      setAnswer("");
      const fb = "后端会话未建立，本轮无法评分。";
      setMessages((m) => [
        ...m,
        { id: `${Date.now()}-fb`, role: "assistant", content: fb },
      ]);
      setPhase("user_turn");
      return;
    }

    setMessages((m) => [...m, { id: `${Date.now()}-u`, role: "user", content: text }]);
    setAnswer("");
    setPhase("ai_feedback");
    setIsScoring(true);

    try {
      const result = await api.interview.respond(sessionId, text);
      setIsScoring(false);
      setScores((s) => [...s, result.score]);
      setLastFeedback(result.feedback);
      setTotalQuestions(result.total_questions);

      setMessages((m) => [
        ...m,
        {
          id: `${Date.now()}-fb`,
          role: "assistant",
          content: `${result.feedback}（本题 ${result.score} 分）`,
          score: result.score,
        },
      ]);
      await speak(result.feedback);

      if (result.is_final) {
        setFinished(true);
        setCurrentQuestion("");
        setCurrentQuestionType("complete");
        const endMsg = "本次面试已全部完成，请点击「结束面试」查看评估报告。";
        setMessages((m) => [
          ...m,
          { id: `${Date.now()}-end`, role: "assistant", content: endMsg },
        ]);
        await speak(endMsg);
        setPhase("user_turn");
      } else {
        setCurrentQuestion(result.next_question);
        setCurrentQuestionType(result.next_question_type);
        setQIndex((i) => i + 1);
        setMessages((m) => [
          ...m,
          {
            id: `${Date.now()}-ai`,
            role: "assistant",
            content: result.next_question,
          },
        ]);
        await speakQuestionText(result.next_question);
      }
    } catch (err) {
      setIsScoring(false);
      console.error("[interview] respond failed:", err);
      const fb = "评分服务异常，本轮暂不计分。";
      setMessages((m) => [
        ...m,
        { id: `${Date.now()}-fb`, role: "assistant", content: fb },
      ]);
      setPhase("user_turn");
    }
  };

  const handleStart = async () => {
    setStatus("connecting");
    const config: InterviewConfig = {
      position, difficulty, interview_type: iType,
      language: "zh", use_cache: true, model_upgrade_trigger: false,
    };
    // v2.2: LLM-driven start. Backend pulls resume + asks LLM for the first
    // question. No more static question bank.
    let firstQuestion = "";
    let firstQuestionType: InterviewQuestionType = "skill_check";
    try {
      const result = await api.interview.start(
        user?.id || "anonymous",
        config,
      );
      setSessionId(result.session_id);
      firstQuestion = result.first_question;
      firstQuestionType = result.first_question_type;
    } catch (err) {
      console.warn("[interview] start failed, will retry with fallback", err);
      setSessionId(null);
    }

    setTimeout(() => {
      setStatus("active");
      setMessages([]);
      setScores([]);
      setQIndex(0);
      setDuration(0);
      setFinished(false);
      setLastFeedback("");
      setTotalQuestions(1);
      setCurrentQuestion(firstQuestion);
      setCurrentQuestionType(firstQuestionType);
      setPhase("ai_speaking");
      // Speak the first LLM-generated question.
      if (firstQuestion) {
        setMessages((m) => [
          ...m,
          { id: `${Date.now()}-ai`, role: "assistant", content: firstQuestion },
        ]);
        speakQuestionText(firstQuestion);
      } else {
        // Backend failed entirely - fall through to user_turn with a hint.
        setPhase("user_turn");
      }
    }, 1500);
  };

  const handleEnd = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (phaseRef.current) clearTimeout(phaseRef.current);

    // v2.2: call backend to close the interview session. Backend returns
    // the full transcript + scores. We still compute dimension scores locally
    // for the radar chart; a future revision will let the LLM produce them.
    if (sessionId) {
      api.interview.end(sessionId).then((summary) => {
        // Use the backend's average if available.
        if (summary.average_score > 0) setOverall(summary.average_score);
      }).catch(() => { /* ignore - keep local calculation */ });
    }

    // Calculate dimension scores from actual interview scores (local fallback)
    const avgScore = scores.length > 0
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 75;
    const ds: Record<string, number> = {};
    const offsets: Record<string, number> = {
      technical_depth: 3,
      communication: -2,
      problem_solving: 1,
      code_quality: -4,
      system_design: 2,
    };
    DIMENSIONS.forEach((d) => {
      ds[d.key] = Math.min(99, Math.max(50, avgScore + (offsets[d.key] || 0)));
    });
    setDimScores(ds);
    if (overall === null) {
      setOverall(Math.round(DIMENSIONS.reduce((a, d) => a + ds[d.key], 0) / DIMENSIONS.length));
    }
    setStatus("ended");
  };

  const reset = () => {
    setOverall(null);
    setMessages([]);
    setScores([]);
    setQIndex(0);
    setDuration(0);
    setFinished(false);
    setSessionId(null);
    setStatus("setup");
  };

  /* ---------- Setup ---------- */
  if (status === "setup") {
    return (
      <div className="h-full overflow-y-auto bg-grid">
        <div className="min-h-full flex items-center justify-center p-6">
          <div className="w-full max-w-2xl animate-slide-up">
            <div className="text-center mb-8">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full glass-card text-xs text-cyan-300 mb-4">
                <Radio className="h-3 w-3" /> 实时语音 · AI 面试官
              </span>
              <h1 className="text-4xl font-bold gradient-text">语音模拟面试</h1>
              <p className="text-muted-foreground mt-2 text-sm">配置面试参数，与 AI 面试官展开一场沉浸式对话</p>
            </div>

            {user && (
              <div className="glass-card p-4 rounded-xl flex items-center gap-3 mb-6 animate-fade-in">
                <div className="w-10 h-10 rounded-full bg-cyan-500/15 flex items-center justify-center neon-border">
                  <User className="h-5 w-5 text-cyan-300" />
                </div>
                <div>
                  <div className="font-medium text-sm">{user.name}</div>
                  <div className="text-xs text-muted-foreground">{user.target_position ? POSITION_LABELS[user.target_position] : "未设置"} · {user.skills?.length ?? 0} 项技能</div>
                </div>
              </div>
            )}

            <div className="mb-6">
              <label className="text-sm text-muted-foreground mb-3 block">面试类型</label>
              <div className="grid grid-cols-3 gap-3">
                {TYPES.map((t) => {
                  const Icon = TYPE_META[t].icon;
                  const active = iType === t;
                  return (
                    <button key={t} onClick={() => setIType(t)} className={`glass-card p-4 rounded-xl text-left transition-all duration-300 ${active ? "neon-border bg-white/[0.06]" : "glass-card-hover"}`}>
                      <Icon className={`h-5 w-5 mb-2 ${active ? "text-cyan-300" : "text-muted-foreground"}`} />
                      <div className={`text-sm font-medium ${active ? "text-foreground" : "text-muted-foreground"}`}>{INTERVIEW_TYPE_LABELS[t]}</div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{TYPE_META[t].desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mb-6">
              <label className="text-sm text-muted-foreground mb-3 block">难度级别</label>
              <div className="flex gap-3">
                {DIFFICULTIES.map((d) => (
                  <button key={d} onClick={() => setDifficulty(d)} className={`flex-1 px-4 py-2 rounded-lg border text-sm font-medium transition-all ${difficulty === d ? DIFF_COLORS[d] : "border-white/5 text-muted-foreground hover:bg-white/5"}`}>
                    {DIFFICULTY_LABELS[d]}
                  </button>
                ))}
              </div>
            </div>

            <div className="mb-8">
              <label className="text-sm text-muted-foreground mb-3 block">目标岗位</label>
              <div className="grid grid-cols-4 gap-2">
                {POSITIONS.map((p) => (
                  <button key={p} onClick={() => setPosition(p)} className={`px-3 py-2 rounded-lg border text-sm transition-all ${position === p ? "border-cyan-400/40 bg-cyan-400/10 text-cyan-300" : "border-white/5 text-muted-foreground hover:bg-white/5"}`}>
                    {POSITION_LABELS[p]}
                  </button>
                ))}
              </div>
            </div>

            <button onClick={handleStart} className="w-full py-3.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-cyan-500 to-violet-500 hover:from-cyan-400 hover:to-violet-400 transition-all neon-border flex items-center justify-center gap-2">
              <Phone className="h-4 w-4" /> 开始面试
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Connecting ---------- */
  if (status === "connecting") {
    return (
      <div className="h-full flex items-center justify-center bg-grid">
        <div className="text-center animate-fade-in">
          <div className="relative w-32 h-32 mx-auto mb-8">
            <div className="absolute inset-0 rounded-full bg-cyan-500/10 animate-glow-pulse" />
            <div className="absolute inset-4 rounded-full bg-cyan-500/15 animate-glow-pulse" style={{ animationDelay: "0.5s" }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="w-20 h-20 rounded-full bg-white/[0.04] neon-border flex items-center justify-center">
                <Bot className="h-10 w-10 text-cyan-300" />
              </div>
            </div>
          </div>
          <h2 className="text-xl font-semibold">正在连接AI面试官<span className="inline-block animate-pulse">...</span></h2>
          <p className="text-muted-foreground text-sm mt-2 flex items-center justify-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> 正在准备语音通道
          </p>
        </div>
      </div>
    );
  }

  /* ---------- Ended ---------- */
  if (status === "ended") {
    return (
      <div className="h-full overflow-y-auto bg-grid">
        <div className="min-h-full flex items-center justify-center p-6">
          <div className="w-full max-w-xl animate-slide-up">
            <div className="text-center mb-8">
              <h1 className="text-3xl font-bold gradient-text">面试结束</h1>
              <p className="text-muted-foreground text-sm mt-2">时长 {fmt(duration)} · 共 {scores.length} 题</p>
            </div>

            <div className="glass-card p-8 rounded-xl text-center mb-6 animate-fade-in">
              <div className={`text-7xl font-bold ${scoreColor(overall ?? 0)}`}>{overall}</div>
              <div className="text-muted-foreground text-sm mt-2">综合评分</div>
            </div>

            <div className="glass-card p-6 rounded-xl mb-6 animate-fade-in space-y-4">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Activity className="h-4 w-4 text-cyan-300" /> 维度评分
              </h3>
              {DIMENSIONS.map((d) => {
                const v = dimScores[d.key] ?? 0;
                return (
                  <div key={d.key}>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="text-muted-foreground">{d.label}</span>
                      <span className={`font-mono font-semibold ${scoreColor(v)}`}>{v}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                      <div className={`h-full rounded-full ${scoreBarColor(v)} transition-all duration-700`} style={{ width: `${v}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <button onClick={reset} className="w-full py-3.5 rounded-xl font-semibold text-sm text-white bg-gradient-to-r from-cyan-500 to-violet-500 hover:from-cyan-400 hover:to-violet-400 transition-all neon-border flex items-center justify-center gap-2">
              <ArrowLeft className="h-4 w-4" /> 再次面试
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- Active (video call) ---------- */
  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* top bar */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-white/5 surface">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 text-xs text-cyan-300">
            <Activity className="h-3 w-3" /> {INTERVIEW_TYPE_LABELS[iType]}
          </span>
          <span className="text-xs text-muted-foreground">{DIFFICULTY_LABELS[difficulty]} · {POSITION_LABELS[position]}</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-xs text-muted-foreground">第 {Math.min(qIndex + 1, totalQuestions || TARGET_QUESTION_COUNT)} / {TARGET_QUESTION_COUNT} 题</span>
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 glow-dot animate-pulse" /> 进行中
          </span>
          <span className="font-mono text-sm text-muted-foreground">{fmt(duration)}</span>
        </div>
      </div>

      {/* main area */}
      <div className="flex-1 flex overflow-hidden">
        {/* AI panel */}
        <div className="flex-1 relative bg-grid flex items-center justify-center">
          <div className="text-center px-6">
            <div className="relative w-28 h-28 mx-auto mb-5">
              {phase === "ai_speaking" && (
                <div className="absolute inset-0 rounded-full bg-cyan-500/10 animate-glow-pulse" />
              )}
              <div className="absolute inset-0 flex items-center justify-center">
                <div className={`w-24 h-24 rounded-full bg-white/[0.04] flex items-center justify-center ${phase === "ai_speaking" ? "neon-border" : ""}`}>
                  <Bot className="h-12 w-12 text-cyan-300" />
                </div>
              </div>
            </div>
            <h2 className="text-lg font-semibold">AI面试官</h2>
            {finished ? (
              <div className="mt-3 flex items-center justify-center gap-2 text-emerald-400 text-sm">
                <Activity className="h-4 w-4" /> 面试已完成
              </div>
            ) : phase === "ai_speaking" ? (
              <div className="mt-3 flex flex-col items-center gap-2">
                <div className="flex items-center gap-2 text-cyan-300 text-sm">
                  <Volume2 className="h-4 w-4" /> 正在提问
                </div>
                <div className="flex items-end gap-1 h-8">
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                    <span key={i} className="w-1 bg-cyan-400 rounded-full origin-bottom animate-wave" style={{ height: "100%", animationDelay: `${i * 0.12}s` }} />
                  ))}
                </div>
              </div>
            ) : phase === "user_turn" ? (
              <div className="mt-3 flex flex-col items-center gap-3">
                <div className={`flex items-center gap-2 text-sm ${isListening ? "text-emerald-400" : "text-muted-foreground"}`}>
                  <Mic className="h-4 w-4" /> {isListening ? "正在聆听..." : "请回答"}
                </div>
                {/* Volume meter — visual feedback that mic is receiving audio.
                    Width scales with micLevel (0..1). Empty bar = no audio. */}
                {isListening && (
                  <div className="w-32 h-1.5 rounded-full bg-white/5 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-75"
                      style={{ width: `${Math.max(4, micLevel * 100)}%` }}
                    />
                  </div>
                )}
                {/* Big mic button */}
                <button
                  onClick={() => isListening ? stopListening() : startListening()}
                  className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all duration-300 ${
                    isListening
                      ? "bg-emerald-500/20 neon-border text-emerald-400"
                      : "bg-white/[0.04] border border-white/10 text-muted-foreground hover:text-foreground hover:bg-white/[0.06]"
                  }`}
                >
                  {isListening && (
                    <div className="absolute inset-0 rounded-full bg-emerald-500/10 animate-glow-pulse" />
                  )}
                  {isListening ? <Mic className="h-10 w-10 relative" /> : <MicOff className="h-10 w-10" />}
                </button>
                <p className="text-[11px] text-muted-foreground">
                  {isListening ? "点击停止录音" : "点击麦克风开始语音输入"}
                </p>
                {interimText && (
                  <div className="mt-1 max-w-xs px-4 py-2 rounded-lg bg-white/[0.04] border border-white/5 text-sm text-foreground/70 italic">
                    {interimText}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-3 flex items-center justify-center gap-2 text-violet-300 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" /> 评估中
              </div>
            )}
          </div>

          {/* user self-view */}
          <div className="absolute bottom-4 right-4 w-44 h-32 rounded-lg overflow-hidden glass-card neon-border-violet flex items-center justify-center">
            <div className="text-center">
              <div className="w-12 h-12 rounded-full bg-violet-500/15 flex items-center justify-center mx-auto mb-1">
                <User className="h-6 w-6 text-violet-300" />
              </div>
              <p className="text-xs text-muted-foreground">{user?.name || "我"}</p>
            </div>
          </div>
        </div>

        {/* chat panel */}
        <div className="w-80 border-l border-white/5 surface flex flex-col">
          <div className="px-4 py-3 border-b border-white/5 flex items-center gap-2">
            <Radio className="h-4 w-4 text-cyan-300" />
            <h3 className="text-sm font-medium">对话记录</h3>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[85%] px-3 py-2 rounded-lg text-sm ${m.role === "user" ? "bg-cyan-500/15 text-cyan-50 rounded-br-sm" : "bg-white/[0.04] text-foreground rounded-bl-sm"}`}>
                  <p className="whitespace-pre-wrap leading-relaxed">{m.content}</p>
                  {m.score != null && (
                    <span className="inline-block mt-1.5 px-1.5 py-0.5 rounded text-[10px] bg-emerald-400/15 text-emerald-300">{m.score} 分</span>
                  )}
                </div>
              </div>
            ))}
            {phase === "user_turn" && !finished && (
              <div className="flex justify-start">
                <div className="px-3 py-2 rounded-lg bg-white/[0.04] text-xs text-muted-foreground animate-pulse">等待你的回答...</div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* answer input */}
          <div className="p-3 border-t border-white/5">
            {finished ? (
              <div className="text-center text-xs text-emerald-400 py-2 flex items-center justify-center gap-1.5">
                <Activity className="h-3.5 w-3.5" /> 面试已完成，点击结束查看报告
              </div>
            ) : phase === "user_turn" ? (
              <div className="space-y-2">
                {interimText && (
                  <div className="px-3 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-300 italic">
                    {interimText}
                  </div>
                )}
                <form onSubmit={(e) => { e.preventDefault(); submitAnswer(); }} className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => isListening ? stopListening() : startListening()}
                    className={`px-3 py-2 rounded-lg transition-colors flex items-center gap-1 text-xs ${
                      isListening ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-white/5 text-muted-foreground hover:bg-white/10"
                    }`}
                    title={isListening ? "停止录音" : "开始录音"}
                  >
                    {isListening ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                  </button>
                  <input
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder={isListening ? "正在聆听语音..." : "输入回答或点击麦克风说话"}
                    className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/5 text-sm focus:outline-none focus:border-cyan-400/40"
                  />
                  <button
                    type="submit"
                    // Note: pcmChunksRef is a ref (not reactive), so we can't
                    // gate the button on it. The function handles empty audio
                    // gracefully (shows alert). Only disable while recording
                    // to prevent double-submit.
                    disabled={isScoring}
                    className="px-3 py-2 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed text-xs flex items-center gap-1.5"
                  >
                    <span>说完了</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </form>
              </div>
            ) : (
              <div className="text-center text-xs text-muted-foreground py-2">
                {phase === "ai_speaking" ? "AI 正在提问，请稍候..." : "AI 正在评估你的回答..."}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* control bar */}
      <div className="flex items-center justify-center gap-4 px-6 py-4 border-t border-white/5 surface">
        <button onClick={() => setIsMuted((v) => !v)} className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${isMuted ? "bg-rose-500/20 text-rose-300" : "bg-white/5 text-foreground hover:bg-white/10"}`}>
          {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>
        <button onClick={handleEnd} className="px-5 h-12 rounded-full bg-rose-500 hover:bg-rose-600 text-white flex items-center gap-2 transition-all" style={{ boxShadow: "0 0 0 1px rgba(244,63,94,0.35), 0 0 16px rgba(244,63,94,0.25)" }}>
          <PhoneOff className="h-5 w-5" /> 结束面试
        </button>
        <div className="ml-4 flex items-center gap-2 text-xs text-muted-foreground">
          <Activity className="h-3.5 w-3.5 text-emerald-400" />
          <span>已答 {scores.length} 题</span>
        </div>
      </div>
    </div>
  );
}
