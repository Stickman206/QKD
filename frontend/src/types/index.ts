// ===== Enums =====

export type Difficulty = "easy" | "medium" | "hard";
export type Position = "frontend" | "backend" | "fullstack" | "ai";
export type OptimizeLevel = "star" | "professional" | "creative";
export type MessageRole = "user" | "assistant";

// ===== Resume Types =====

export interface ResumeUploadResponse {
  id: string;
  filename: string;
  content: string;
  message: string;
}

export interface ResumeOptimizeRequest {
  content: string;
  target_position: Position;
  optimize_level: OptimizeLevel;
}

export interface ResumeSuggestion {
  section: string;
  original: string;
  improved: string;
  reason: string;
}

export interface ResumeOptimizeResponse {
  id: string;
  original: string;
  optimized: string;
  suggestions: ResumeSuggestion[];
}

// ===== Resume Generation Types =====

export interface ResumeGenerationQuestion {
  key: string;
  question: string;
  type: "text" | "select" | "textarea";
  placeholder?: string;
  options?: string[];
}

export interface ResumeGenerationStatus {
  session_id: string;
  status: "in_progress" | "completed";
  current_step: number;
  total_steps: number;
  current_question?: ResumeGenerationQuestion;
  resume?: {
    id: string;
    content: string;
  };
  user_profile_id?: string;
  message?: string;
}

export interface GitHubProject {
  name: string;
  description: string;
  language: string;
  stars: number;
  topics: string[];
}

// ===== User Profile Types =====

export interface UserProfile {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  education?: string;
  target_position: Position;
  experience_years?: string;
  skills: string[];
  projects: UserProject[];
  github_url?: string;
  highlights?: string;
  resume_id?: string;
  created_at: string;
  updated_at: string;
}

export interface UserProfileCreate {
  name: string;
  email?: string;
  phone?: string;
  education?: string;
  target_position: Position;
  experience_years?: string;
  skills: string[];
  github_url?: string;
  highlights?: string;
}

export interface UserProject {
  id?: string;
  name: string;
  description: string;
  tech_stack: string;
  role: string;
  achievements: string;
  github_url?: string;
  added_at?: string;
}

// ===== RAG Types =====

export interface DocumentUploadResponse {
  id: string;
  filename: string;
  chunks: number;
  message: string;
}

export interface DocumentInfo {
  id: string;
  filename: string;
  chunks: number;
  upload_time: string;
}

export interface RAGQueryRequest {
  question: string;
  top_k: number;
  use_cache: boolean;
}

export interface SourceChunk {
  document: string;
  page: number | null;
  chunk: string;
  relevance_score: number;
}

export interface RAGQueryResponse {
  answer: string;
  sources: SourceChunk[];
  cached: boolean;
  tokens_used: number;
}

// ===== Voice/Interview Types =====

export interface InterviewConfig {
  position: Position;
  difficulty: Difficulty;
  language: string;
  use_cache: boolean;
  model_upgrade_trigger: boolean;
}

export interface InterviewSession {
  id: string;
  position: Position;
  difficulty: Difficulty;
  started_at: string;
  ended_at: string | null;
  status: string;
}

export interface ConversationMessage {
  id?: number;
  session_id: string;
  role: MessageRole;
  content: string;
  audio_url?: string;
  created_at: string;
}

// ===== Report Types =====

export interface DimensionScores {
  technical_depth: number;
  communication: number;
  problem_solving: number;
  code_quality: number;
  system_design: number;
}

export interface Recommendation {
  topic: string;
  resource: string;
  priority: string;
}

export interface QAPair {
  question: string;
  answer: string;
  score: number;
  feedback: string;
}

export interface AssessmentReport {
  id: string;
  session_id: string;
  created_at: string;
  overall_score: number;
  dimensions: DimensionScores;
  highlights: string[];
  weaknesses: string[];
  recommendations: Recommendation[];
  qa_pairs: QAPair[];
}

// ===== WebSocket Types =====

export type ClientMessageType = "audio" | "text" | "config" | "ping";
export type ServerMessageType =
  | "transcript"
  | "response"
  | "audio"
  | "audio_start"
  | "audio_end"
  | "cache_hit"
  | "error"
  | "pong";

export interface TranscriptMessage {
  type: "transcript";
  text: string;
  is_final: boolean;
}

export interface ResponseMessage {
  type: "response";
  text: string;
  is_final: boolean;
}

export interface AudioMessage {
  type: "audio";
  data: ArrayBuffer;
}

export interface ErrorMessage {
  type: "error";
  message: string;
}

export type ServerMessage =
  | TranscriptMessage
  | ResponseMessage
  | AudioMessage
  | ErrorMessage
  | { type: "audio_start" | "audio_end" | "cache_hit" | "pong" };
