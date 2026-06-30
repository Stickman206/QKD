import type {
  AuthAnonymousRequest,
  AuthTokenResponse,
  RefreshTokenRequest,
  ResumeUploadResponse,
  ResumeOptimizeRequest,
  ResumeOptimizeResponse,
  ResumeGenerationStatus,
  Position,
  UserProfile,
  UserProfileCreate,
  QuestionSummary,
  QuestionDetail,
  RagMatchRequest,
  RagMatchResponse,
  RagAnswerRequest,
  RagAnswerResponse,
  CategoryInfo,
  PaginatedResponse,
  InterviewStartRequest,
  InterviewStartResponse,
  InterviewRespondResponse,
  InterviewSessionDetail,
  InterviewConfig,
  InterviewSession,
  AssessmentReport,
  AdminLoginRequest,
  AdminLoginResponse,
  Difficulty,
} from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";

// ===== Token Management =====

const TOKEN_KEY = "interview_access_token";
const REFRESH_KEY = "interview_refresh_token";
const DEVICE_KEY = "interview_device_id";
const MODEL_KEY = "interview_selected_model";

function getSelectedModel(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(MODEL_KEY) || "";
}

function getDeviceId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

function setTokens(access: string, refresh: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

function clearTokens() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

// ===== Fetch Helper =====

async function fetchAPI<T>(path: string, options?: RequestInit): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options?.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && typeof window !== "undefined") {
    // Try refresh
    const refreshed = await tryRefreshToken();
    if (refreshed) {
      return fetchAPI<T>(path, options);
    }
    // Refresh failed, try anonymous login
    await ensureAnonymousAuth();
    return fetchAPI<T>(path, options);
  }

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(error.detail || error.error?.message || `API Error: ${res.status}`);
  }

  return res.json();
}

async function tryRefreshToken(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const refreshToken = localStorage.getItem(REFRESH_KEY);
  if (!refreshToken) {
    clearTokens();
    return false;
  }

  try {
    const res = await fetch(`${API_BASE}/api/users/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
    if (!res.ok) {
      // Refresh token rejected (expired/revoked/lost on server restart).
      // Clear stale tokens so ensureAnonymousAuth can issue fresh ones.
      clearTokens();
      return false;
    }
    const data: AuthTokenResponse = await res.json();
    setTokens(data.access_token, data.refresh_token);
    return true;
  } catch {
    clearTokens();
    return false;
  }
}

let anonymousAuthPromise: Promise<void> | null = null;

export async function ensureAnonymousAuth(): Promise<void> {
  if (getAccessToken()) return;
  if (anonymousAuthPromise) return anonymousAuthPromise;

  anonymousAuthPromise = (async () => {
    const deviceId = getDeviceId();
    try {
      const res = await fetch(`${API_BASE}/api/users/auth/anonymous`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId }),
      });
      if (res.ok) {
        const data: AuthTokenResponse = await res.json();
        setTokens(data.access_token, data.refresh_token);
      }
    } catch {
      // Backend may not have auth yet, silently continue
    } finally {
      anonymousAuthPromise = null;
    }
  })();

  return anonymousAuthPromise;
}

// ===== File Upload Helper =====

async function uploadFile(file: File, path: string): Promise<Response> {
  const token = getAccessToken();
  const formData = new FormData();
  formData.append("file", file);
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    body: formData,
    headers,
  });
  if (!res.ok) throw new Error("Upload failed");
  return res;
}

export const api = {
  // ===== Auth =====
  auth: {
    anonymous: async (deviceId: string): Promise<AuthTokenResponse> => {
      const res = await fetch(`${API_BASE}/api/users/auth/anonymous`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device_id: deviceId }),
      });
      if (!res.ok) throw new Error("Auth failed");
      const data: AuthTokenResponse = await res.json();
      setTokens(data.access_token, data.refresh_token);
      return data;
    },

    me: async (): Promise<UserProfile> => {
      return fetchAPI("/api/users/me");
    },

    logout: async (): Promise<void> => {
      const refreshToken = localStorage.getItem(REFRESH_KEY);
      if (refreshToken) {
        try {
          await fetchAPI("/api/users/auth/logout", {
            method: "POST",
            body: JSON.stringify({ refresh_token: refreshToken }),
          });
        } catch { /* ignore */ }
      }
      clearTokens();
    },

    getDeviceId: getDeviceId,
    ensureAuth: ensureAnonymousAuth,
    getAccessToken: getAccessToken,
  },

  // ===== Resume =====
  resume: {
    upload: async (file: File): Promise<ResumeUploadResponse> => {
      const res = await uploadFile(file, "/api/resume/upload");
      return res.json();
    },

    uploadText: async (content: string): Promise<ResumeUploadResponse> => {
      return fetchAPI(`/api/resume/text?content=${encodeURIComponent(content)}`, {
        method: "POST",
      });
    },

    optimize: async (data: ResumeOptimizeRequest): Promise<ResumeOptimizeResponse> => {
      return fetchAPI("/api/resume/optimize", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    get: async (id: string) => {
      return fetchAPI(`/api/resume/${id}`);
    },

    startGeneration: async (position: Position) => {
      return fetchAPI("/api/resume/generate/start", {
        method: "POST",
        body: JSON.stringify({ target_position: position }),
      });
    },

    getGenerationStatus: async (sessionId: string): Promise<ResumeGenerationStatus> => {
      return fetchAPI(`/api/resume/generate/status/${sessionId}`);
    },

    chat: async (sessionId: string, message: string): Promise<ResumeGenerationStatus> => {
      return fetchAPI("/api/resume/generate/chat", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId, answer: message }),
      });
    },

    answerQuestion: async (sessionId: string, answer: string): Promise<ResumeGenerationStatus> => {
      return fetchAPI("/api/resume/generate/answer", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId, answer }),
      });
    },

    listSessions: async () => {
      return fetchAPI("/api/resume/generate/sessions");
    },

    exportPdf: async (resumeId: string) => {
      const response = await fetch(`${API_BASE}/api/resume/export/pdf/${resumeId}`, {
        headers: getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : {},
      });
      if (!response.ok) throw new Error("Export failed");
      return response.blob();
    },

    exportPdfFromContent: async (content: string) => {
      const response = await fetch(
        `${API_BASE}/api/resume/export/pdf?content=${encodeURIComponent(content)}`,
        { method: "POST", headers: getAccessToken() ? { Authorization: `Bearer ${getAccessToken()}` } : {} }
      );
      if (!response.ok) throw new Error("Export failed");
      return response.blob();
    },
  },

  // ===== RAG / Question Bank =====
  rag: {
    match: async (params: RagMatchRequest): Promise<RagMatchResponse> => {
      return fetchAPI("/api/rag/match", {
        method: "POST",
        body: JSON.stringify(params),
      });
    },

    categories: async (): Promise<CategoryInfo[]> => {
      return fetchAPI("/api/rag/categories");
    },

    questions: async (params?: {
      page?: number;
      page_size?: number;
      category?: string;
      difficulty?: Difficulty;
      type?: string;
      position?: string;
      skills?: string; // comma-separated
    }): Promise<PaginatedResponse<QuestionSummary>> => {
      const query = new URLSearchParams();
      if (params?.page) query.set("page", String(params.page));
      if (params?.page_size) query.set("page_size", String(params.page_size));
      if (params?.category) query.set("category", params.category);
      if (params?.difficulty) query.set("difficulty", params.difficulty);
      if (params?.type) query.set("type", params.type);
      if (params?.position) query.set("position", params.position);
      if (params?.skills) query.set("skills", params.skills);
      return fetchAPI(`/api/rag/questions?${query.toString()}`);
    },

    getQuestion: async (id: number): Promise<QuestionDetail> => {
      return fetchAPI(`/api/rag/questions/${id}`);
    },

    answer: async (data: RagAnswerRequest): Promise<RagAnswerResponse> => {
      return fetchAPI("/api/rag/answer", {
        method: "POST",
        body: JSON.stringify({
          ...data,
          model: getSelectedModel() || undefined,
        }),
      });
    },

    recommend: async (): Promise<QuestionSummary[]> => {
      return fetchAPI("/api/rag/recommend");
    },
  },

  // ===== LLM-driven Interview (v2.2) =====
  interview: {
    /**
     * Start a new LLM-driven interview session. The LLM generates the first
     * question based on the candidate's resume + position + difficulty.
     */
    start: async (
      userId: string,
      config: InterviewConfig,
      resumeTextOverride?: string,
    ): Promise<InterviewStartResponse> => {
      return fetchAPI("/api/voice/interview/start", {
        method: "POST",
        body: JSON.stringify({
          user_id: userId,
          config,
          resume_text_override: resumeTextOverride ?? null,
          model: getSelectedModel() || undefined,
        }),
      });
    },

    /**
     * Submit an answer. The LLM scores it and returns the next question
     * (or marks the interview complete).
     */
    respond: async (
      sessionId: string,
      answerText: string,
    ): Promise<InterviewRespondResponse> => {
      return fetchAPI("/api/voice/interview/respond", {
        method: "POST",
        body: JSON.stringify({
          session_id: sessionId,
          answer_text: answerText,
        }),
      });
    },

    /**
     * Force-end an interview and return the full session summary.
     */
    end: async (sessionId: string): Promise<InterviewSessionDetail> => {
      return fetchAPI(
        `/api/voice/interview/end?session_id=${encodeURIComponent(sessionId)}`,
        { method: "POST" },
      );
    },

    /**
     * Read-only snapshot of an interview session.
     */
    get: async (sessionId: string): Promise<InterviewSessionDetail> => {
      return fetchAPI(`/api/voice/interview/${sessionId}`);
    },
  },

  // ===== Voice =====
  voice: {
    createSession: async (config: InterviewConfig): Promise<InterviewSession> => {
      return fetchAPI("/api/voice/sessions", {
        method: "POST",
        body: JSON.stringify(config),
      });
    },

    getSession: async (id: string): Promise<InterviewSession> => {
      return fetchAPI(`/api/voice/sessions/${id}`);
    },

    endSession: async (id: string) => {
      return fetchAPI(`/api/voice/sessions/${id}/end`, { method: "POST" });
    },

    /**
     * Synthesize text to MP3 via edge-tts (backend).
     * Returns a Blob with audio/mpeg content.
     */
    tts: async (text: string, voice?: string, rate?: string, pitch?: string): Promise<Blob> => {
      const token = getAccessToken();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const res = await fetch(`${API_BASE}/api/voice/tts`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          text,
          voice: voice || null,
          rate: rate || null,
          pitch: pitch || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: "TTS failed" }));
        throw new Error(err.detail || `TTS error: ${res.status}`);
      }
      return res.blob();
    },

    /**
     * Transcribe 16kHz/16-bit/mono PCM bytes to text via local Whisper ASR.
     * Sends audio as multipart/form-data with field name "audio".
     */
    asr: async (pcmBytes: ArrayBuffer | Blob): Promise<string> => {
      const token = getAccessToken();
      const headers: Record<string, string> = {};
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const blob = pcmBytes instanceof Blob ? pcmBytes : new Blob([pcmBytes], { type: "audio/wav" });
      const form = new FormData();
      form.append("audio", blob, "recording.pcm");
      console.log(`[api.voice.asr] POST /api/voice/asr with ${(blob as Blob).size || (pcmBytes as ArrayBuffer).byteLength} bytes`);
      const res = await fetch(`${API_BASE}/api/voice/asr`, {
        method: "POST",
        headers,
        body: form,
      });
      console.log(`[api.voice.asr] response status=${res.status}`);
      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        console.warn(`[api.voice.asr] failed: ${res.status} ${errText}`);
        throw new Error(errText || `ASR error: ${res.status}`);
      }
      const data = await res.json();
      console.log(`[api.voice.asr] response body: ${JSON.stringify(data).slice(0, 300)}`);
      return data.text || "";
    },

    connectWebSocket: (sessionId: string): WebSocket => {
      const token = getAccessToken();
      const url = `${WS_BASE}/api/voice/ws/interview?session=${sessionId}${token ? `&token=${token}` : ""}`;
      return new WebSocket(url);
    },
  },

  // ===== Report =====
  report: {
    generate: async (sessionId: string): Promise<AssessmentReport> => {
      return fetchAPI(`/api/report/generate/${sessionId}`, { method: "POST" });
    },

    get: async (id: string): Promise<AssessmentReport> => {
      return fetchAPI(`/api/report/${id}`);
    },

    getBySession: async (sessionId: string): Promise<AssessmentReport> => {
      return fetchAPI(`/api/report/sessions/${sessionId}`);
    },

    getRecent: async (limit: number = 10): Promise<AssessmentReport[]> => {
      return fetchAPI(`/api/report/recent?limit=${limit}`);
    },
  },

  // ===== User Profiles =====
  users: {
    createProfile: async (data: UserProfileCreate): Promise<UserProfile> => {
      return fetchAPI("/api/users/profiles", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    listProfiles: async (): Promise<UserProfile[]> => {
      return fetchAPI("/api/users/profiles");
    },

    getProfile: async (id: string): Promise<UserProfile> => {
      return fetchAPI(`/api/users/profiles/${id}`);
    },

    updateProfile: async (id: string, data: Partial<UserProfileCreate>): Promise<UserProfile> => {
      return fetchAPI(`/api/users/profiles/${id}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },

    getProjects: async (profileId: string) => {
      return fetchAPI(`/api/users/profiles/${profileId}/projects`);
    },

    getSummary: async (profileId: string) => {
      return fetchAPI(`/api/users/profiles/${profileId}/summary`);
    },

    searchUser: async (name: string): Promise<UserProfile> => {
      return fetchAPI(`/api/users/search?name=${encodeURIComponent(name)}`);
    },
  },

  // ===== Admin =====
  admin: {
    login: async (data: AdminLoginRequest): Promise<AdminLoginResponse> => {
      return fetchAPI("/api/admin/auth/login", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },

    users: async (page: number = 1, pageSize: number = 20) => {
      return fetchAPI(`/api/admin/users/list?page=${page}&page_size=${pageSize}`);
    },

    questions: async (page: number = 1, pageSize: number = 20) => {
      return fetchAPI(`/api/admin/questions/list?page=${page}&page_size=${pageSize}`);
    },

    reviewQuestion: async (id: number, status: string, notes?: string) => {
      return fetchAPI(`/api/admin/questions/${id}/review`, {
        method: "PUT",
        body: JSON.stringify({ review_status: status, review_notes: notes || "" }),
      });
    },

    dashboard: async () => {
      return fetchAPI("/api/admin/stats/dashboard");
    },
  },
};
