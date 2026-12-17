export type Fix = { fix: string; outcome: "worked" | "failed"; notes: string };
export type Incident = {
  id: string;
  title: string;
  service: string;
  severity: "critical" | "high" | "medium";
  status: "investigating" | "resolved";
  logs: string;
  root_cause: string;
  fixes: Fix[];
  created_at: string;
  resolved_at: string | null;
  synthetic: boolean;
  learned: boolean;
};
export type Memory = Incident & {
  relevance: string;
  influence: string;
  retrieval: string;
};
export type Recommendation = {
  title: string;
  detail: string;
  command: string;
  incident_ids: string[];
};
export type Analysis = {
  id: string;
  incident_id: string;
  memory_enabled: boolean;
  diagnosis: {
    summary: string;
    hypotheses: {
      title: string;
      explanation: string;
      confidence: "high" | "medium" | "low";
      incident_ids: string[];
    }[];
    recommendations: Recommendation[];
    avoid: { fix: string; reason: string; incident_ids: string[] }[];
  };
  memories: Memory[];
  retrieval: string;
  provider: string;
  model: string | null;
  warnings: string[];
  created_at: string;
  duration_ms: number;
  match_status: string;
};
export type Health = {
  status: string;
  memory: string;
  llm: string;
  bank_id: string;
  services: string[];
  synthetic: boolean;
  pending_sync: number;
};
export type Pattern = {
  family: string;
  title: string;
  count: number;
  services: string[];
  safe_fix: string;
  unsafe_fix: string;
  incident_ids: string[];
};
export type Reflection = {
  text: string;
  patterns: Pattern[];
  provider: string;
  generated_at: string;
  warning?: string;
};
export type Metrics = {
  correct: number;
  total: number;
  unsafe_recommendations: number;
  invented_citations: number;
  max_duration_ms: number;
  mean_duration_ms: number;
};
export type Evaluation = {
  available: boolean;
  generated_at?: string;
  mode?: string;
  corpus_size?: number;
  holdout_size?: number;
  modes?: { on: Metrics; off: Metrics };
  limitations?: string;
  rows?: {
    alert: number;
    service: string;
    expected_family: string;
    memory: boolean;
    correct: boolean;
    duration_ms: number;
  }[];
};
