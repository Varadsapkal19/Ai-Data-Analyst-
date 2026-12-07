export interface User {
  id: string;
  email: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
}

export interface UserSessionItem {
  id: string;
  user_agent: string;
  ip_address: string;
  expires_at: string;
  revoked: boolean;
  created_at: string;
}

export interface ColumnProfile {
  name: string;
  dtype: string;
  kind: "numeric" | "categorical" | "date";
  missing_count: number;
  missing_pct: number;
  unique_count: number;
  stats?: {
    min: number;
    max: number;
    mean: number;
    median: number;
    std: number;
    q1: number;
    q3: number;
    sum: number;
  };
  date_range?: { min: string; max: string };
  top_values?: { value: string; count: number }[];
}

export interface DatasetProfile {
  row_count: number;
  column_count: number;
  duplicate_rows: number;
  total_missing_cells: number;
  quality_score: number;
  numeric_columns: string[];
  categorical_columns: string[];
  date_columns: string[];
  columns: ColumnProfile[];
  warnings: string[];
}

export interface DatasetSummary {
  id: string;
  name: string;
  original_filename: string;
  file_size_bytes: number;
  encoding: string;
  row_count: number;
  column_count: number;
  quality_score: number;
  created_at: string;
}

export interface DatasetDetail extends DatasetSummary {
  profile_json: DatasetProfile;
  preview_rows: Record<string, unknown>[];
}

export interface ChartSpec {
  type: "bar" | "line" | "pie" | "scatter" | "histogram" | "table";
  title: string;
  x_key?: string | null;
  y_keys: string[];
  x_label?: string | null;
  y_label?: string | null;
  data: Record<string, unknown>[];
}

export interface AnalyticsQueryResponse {
  conversation_id: string;
  message_id: string;
  answer: string;
  insights: string[];
  reasoning: string;
  sql_query?: string | null;
  pandas_code?: string | null;
  chart?: ChartSpec | null;
  data_preview: Record<string, unknown>[];
  execution_time_ms: number;
  provider: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  active_dataset_ids: string[];
  message_count: number;
  updated_at: string;
}

export interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sql_query?: string | null;
  pandas_code?: string | null;
  chart?: ChartSpec | null;
  insights?: string[];
  reasoning?: string | null;
  data_preview?: Record<string, unknown>[];
  execution_time_ms?: number | null;
  provider?: string | null;
  created_at: string;
}

export interface FlaggedAnomaly {
  row_index: number;
  severity: "low" | "medium" | "high";
  anomaly_score: number;
  categories: string[];
  explanation: string;
  record: Record<string, unknown>;
}

export interface AnomalyDetectionResult {
  run_id?: string | null;
  method: string;
  analyzed_columns: string[];
  total_rows: number;
  total_flagged: number;
  statistical_count: number;
  business_rule_count: number;
  flagged_records: FlaggedAnomaly[];
  summary: string;
  created_at?: string;
}

export interface DashboardMetrics {
  kpis: {
    total_datasets: number;
    total_records: number;
    total_analyses: number;
    avg_quality_score: number;
    flagged_anomalies: number;
  };
  recent_datasets: {
    id: string;
    name: string;
    row_count: number;
    column_count: number;
    quality_score: number;
    created_at: string;
  }[];
  recent_activity: {
    id: string;
    question: string;
    status: string;
    execution_time_ms: number;
    created_at: string;
  }[];
  recent_reports: {
    id: string;
    title: string;
    format: string;
    created_at: string;
  }[];
}

export interface AnalysisHistoryItem {
  id: string;
  dataset_id: string;
  question: string;
  sql_query?: string | null;
  pandas_code?: string | null;
  status: string;
  row_count: number;
  execution_time_ms: number;
  created_at: string;
}

export interface ReportItem {
  id: string;
  title: string;
  format: string;
  dataset_id?: string | null;
  created_at: string;
}
