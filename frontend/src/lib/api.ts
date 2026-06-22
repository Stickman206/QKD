import type {
  ResumeUploadResponse,
  ResumeOptimizeRequest,
  ResumeOptimizeResponse,
  DocumentUploadResponse,
  DocumentInfo,
  RAGQueryRequest,
  RAGQueryResponse,
  InterviewConfig,
  InterviewSession,
  AssessmentReport,
  Position,
  UserProfile,
  UserProfileCreate,
} from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000";

async function fetchAPI<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(error.detail || `API Error: ${res.status}`);
  }

  return res.json();
}

export const api = {
  // ===== Resume =====
  resume: {
    upload: async (file: File): Promise<ResumeUploadResponse> => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_BASE}/api/resume/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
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

    // Resume Generation
    startGeneration: async (position: Position) => {
      return fetchAPI("/api/resume/generate/start", {
        method: "POST",
        body: JSON.stringify({ target_position: position }),
      });
    },

    getGenerationStatus: async (sessionId: string) => {
      return fetchAPI(`/api/resume/generate/status/${sessionId}`);
    },

    answerQuestion: async (sessionId: string, answer: string) => {
      return fetchAPI("/api/resume/generate/answer", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId, answer }),
      });
    },

    setGithubUrl: async (sessionId: string, githubUrl: string) => {
      return fetchAPI("/api/resume/generate/github", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId, github_url: githubUrl }),
      });
    },

    addGithubProject: async (sessionId: string, projectName: string) => {
      return fetchAPI(
        `/api/resume/generate/github/add?session_id=${sessionId}&project_name=${encodeURIComponent(projectName)}`,
        { method: "POST" }
      );
    },

    setLocalProject: async (
      sessionId: string,
      project: {
        project_name: string;
        project_description: string;
        tech_stack: string;
        role: string;
        achievements: string;
      }
    ) => {
      return fetchAPI("/api/resume/generate/local-project", {
        method: "POST",
        body: JSON.stringify({ session_id: sessionId, ...project }),
      });
    },
  },

  // ===== RAG =====
  rag: {
    uploadDocument: async (file: File): Promise<DocumentUploadResponse> => {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`${API_BASE}/api/rag/documents/upload`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      return res.json();
    },

    listDocuments: async (): Promise<DocumentInfo[]> => {
      return fetchAPI("/api/rag/documents");
    },

    deleteDocument: async (id: string) => {
      return fetchAPI(`/api/rag/documents/${id}`, { method: "DELETE" });
    },

    query: async (data: RAGQueryRequest): Promise<RAGQueryResponse> => {
      return fetchAPI("/api/rag/query", {
        method: "POST",
        body: JSON.stringify(data),
      });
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

    connectWebSocket: (sessionId: string): WebSocket => {
      return new WebSocket(`${WS_BASE}/api/voice/ws/interview?session=${sessionId}`);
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
};
