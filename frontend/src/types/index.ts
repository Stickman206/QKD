// ===== Enums =====

export type Difficulty = "easy" | "medium" | "hard";
export type Position = "frontend" | "backend" | "fullstack" | "ai";
export type Level = "junior" | "mid" | "senior";
export type OptimizeLevel = "star" | "professional" | "creative";
export type MessageRole = "user" | "assistant";
export type QuestionType = "concept" | "coding" | "scenario" | "project";
export type InterviewType = "technical" | "project" | "comprehensive";
export type AdminRole = "super_admin" | "reviewer" | "ops";
export type ReviewStatus = "draft" | "pending" | "approved" | "rejected";

// ===== Auth Types =====

export interface AuthAnonymousRequest {
  device_id: string;
}

export interface AuthTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: UserProfile;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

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
  level?: Level;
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

// ===== RAG / Question Bank Types =====

export interface QuestionSummary {
  id: number;
  question_code: string;
  type: QuestionType;
  category: string;
  subcategory?: string;
  difficulty: Difficulty;
  title: string;
  tags: string[];
  positions: string[];
}

export interface QuestionDetail extends QuestionSummary {
  content: string;
  reference_answer: string;
  review_status: ReviewStatus;
}

export interface RagMatchRequest {
  count?: number;
  difficulty?: Difficulty;
  categories?: string[];
  exclude_recent_days?: number;
}

export interface RagMatchResponse {
  questions: QuestionSummary[];
  match_strategy: string;
}

export interface RagAnswerRequest {
  question_id: number;
  answer_text: string;
  duration_ms?: number;
}

export interface RagAnswerResponse {
  score: number;
  feedback: string;
  reference_answer: string;
  attempt_no: number;
}

export interface CategoryInfo {
  category: string;
  subcategory?: string;
  count: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
}

// Deprecated but kept for backward compat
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
  interview_type?: InterviewType;
  level?: Level;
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

// ===== Admin Types =====

export interface AdminLoginRequest {
  username: string;
  password: string;
}

export interface AdminLoginResponse {
  access_token: string;
  expires_in: number;
  role: AdminRole;
  real_name: string;
}

// ===== WebSocket Types =====

export type ClientMessageType = "audio" | "text" | "config" | "ping" | "stop";
export type ServerMessageType =
  | "ready"
  | "transcript"
  | "ai_text"
  | "ai_audio"
  | "audio_end"
  | "score"
  | "cache_hit"
  | "next_question"
  | "error"
  | "end"
  | "pong";

export interface TranscriptMessage {
  type: "transcript";
  text: string;
  is_final: boolean;
  seq: number;
}

export interface AITextMessage {
  type: "ai_text";
  text: string;
  is_final: boolean;
  chunk_id: string;
}

export interface AIAudioMessage {
  type: "ai_audio";
  chunk_id: string;
  format: string;
  data: string;
  duration_ms: number;
}

export interface ScoreMessage {
  type: "score";
  question_id: number;
  dimensions: Partial<DimensionScores>;
  comment: string;
}

export interface ErrorMessage {
  type: "error";
  code: string;
  message: string;
  retryable: boolean;
}

export type ServerMessage =
  | TranscriptMessage
  | AITextMessage
  | AIAudioMessage
  | ScoreMessage
  | ErrorMessage
  | { type: "ready"; session_id: string; first_question: string }
  | { type: "audio_end"; chunk_id: string }
  | { type: "cache_hit"; query: string; similarity: number }
  | { type: "next_question"; index: number; text: string }
  | { type: "end"; report_id: string }
  | { type: "pong"; ts: number };

// ===== LLM-driven Interview Types (v2.2) =====

export type InterviewQuestionType =
  | "resume_deepdive"
  | "skill_check"
  | "scenario"
  | "complete";

export interface InterviewStartRequest {
  user_id: string;
  config: InterviewConfig;
  resume_text_override?: string;
}

export interface InterviewStartResponse {
  session_id: string;
  first_question: string;
  first_question_type: InterviewQuestionType;
}

export interface InterviewRespondResponse {
  session_id: string;
  score: number;
  feedback: string;
  next_question: string;
  next_question_type: InterviewQuestionType;
  is_final: boolean;
  total_questions: number;
  scores: number[];
}

export interface InterviewSessionDetail {
  session_id: string;
  position: string;
  interview_type: string;
  difficulty: string;
  questions_asked: number;
  scores: number[];
  feedbacks: string[];
  average_score: number;
  started_at?: string;
  ended_at?: string;
  status: string;
  transcript: { role: "user" | "assistant"; content: string }[];
}
