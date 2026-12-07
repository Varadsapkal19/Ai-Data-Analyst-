import type {
  AnalysisHistoryItem,
  AnalyticsQueryResponse,
  AnomalyDetectionResult,
  ChartSpec,
  ConversationMessage,
  ConversationSummary,
  DashboardMetrics,
  DatasetDetail,
  DatasetSummary,
  ReportItem,
  User,
  UserSessionItem,
} from "@/types";

function getApiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (
    typeof window !== "undefined" &&
    window.location.hostname !== "localhost" &&
    window.location.hostname !== "127.0.0.1"
  ) {
    return "/api/v1";
  }
  return "http://localhost:8000/api/v1";
}

const API_BASE = getApiBase();

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(options.headers as Record<string, string> | undefined),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (res.status === 401 && retryOn401 && !path.startsWith("/auth/")) {
    const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      credentials: "include",
    });
    if (refreshRes.ok) {
      return request<T>(path, options, false);
    }
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
        detail = body.detail[0].msg;
      }
    } catch {
      // ignore non-json error body
    }
    throw new ApiError(detail, res.status);
  }

  return res.json() as Promise<T>;
}

export const api = {
  // Auth
  register: (data: { email: string; full_name: string; password: string }) =>
    request<User>("/auth/register", { method: "POST", body: JSON.stringify(data) }),

  login: (data: { email: string; password: string; remember_me: boolean }) =>
    request<User>("/auth/login", { method: "POST", body: JSON.stringify(data) }),

  logout: () => request<{ message: string }>("/auth/logout", { method: "POST" }),

  forgotPassword: (email: string) =>
    request<{ message: string; dev_reset_token?: string }>(
      "/auth/forgot-password",
      { method: "POST", body: JSON.stringify({ email }) }
    ),

  resetPassword: (token: string, new_password: string) =>
    request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, new_password }),
    }),

  getMe: () => request<User>("/auth/me", {}, false),

  updateMe: (data: {
    full_name?: string;
    current_password?: string;
    new_password?: string;
  }) => request<User>("/auth/me", { method: "PATCH", body: JSON.stringify(data) }),

  getSessions: () => request<UserSessionItem[]>("/auth/sessions"),

  revokeSession: (id: string) =>
    request<{ message: string }>(`/auth/sessions/${id}`, { method: "DELETE" }),

  // Datasets
  uploadDatasets: (files: File[]) => {
    const fd = new FormData();
    files.forEach((f) => fd.append("files", f));
    return request<DatasetSummary[]>("/datasets/upload", {
      method: "POST",
      body: fd,
    });
  },

  listDatasets: () => request<DatasetSummary[]>("/datasets"),

  getDataset: (id: string) => request<DatasetDetail>(`/datasets/${id}`),

  deleteDataset: (id: string) =>
    request<{ message: string }>(`/datasets/${id}`, { method: "DELETE" }),

  checkCompatibility: (dataset_ids: string[]) =>
    request<{
      compatible: boolean;
      shared_columns: string[];
      suggestions: { join_column: string; datasets: string[]; sql_hint: string }[];
      warning?: string | null;
    }>("/datasets/check-compatibility", {
      method: "POST",
      body: JSON.stringify({ dataset_ids }),
    }),

  // Analytics
  getDashboard: () => request<DashboardMetrics>("/analytics/dashboard"),

  queryAnalytics: (data: {
    question: string;
    dataset_ids: string[];
    conversation_id?: string | null;
  }) =>
    request<AnalyticsQueryResponse>("/analytics/query", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  executeSql: (dataset_ids: string[], sql_query: string) =>
    request<{
      columns: string[];
      rows: Record<string, unknown>[];
      row_count: number;
      execution_time_ms: number;
      table_aliases: string[];
    }>("/analytics/sql", {
      method: "POST",
      body: JSON.stringify({ dataset_ids, sql_query }),
    }),

  getAnalysisHistory: () => request<AnalysisHistoryItem[]>("/analytics/history"),

  // Visualizations
  generateVisualization: (data: {
    dataset_id: string;
    chart_type: "bar" | "line" | "pie" | "scatter" | "histogram";
    x_col: string;
    y_col?: string;
    aggregation: "sum" | "mean" | "count" | "min" | "max" | "raw";
    limit?: number;
  }) =>
    request<ChartSpec>("/visualizations/generate", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  // Anomalies
  detectAnomalies: (data: {
    dataset_id: string;
    method: "hybrid" | "iqr" | "isolation_forest";
    columns?: string[];
    contamination?: number;
  }) =>
    request<AnomalyDetectionResult>("/anomalies/detect", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getLatestAnomalies: (dataset_id: string) =>
    request<AnomalyDetectionResult>(`/anomalies/${dataset_id}/latest`),

  // Conversations
  listConversations: () => request<ConversationSummary[]>("/conversations"),

  getConversation: (id: string) =>
    request<{
      id: string;
      title: string;
      active_dataset_ids: string[];
      messages: ConversationMessage[];
    }>(`/conversations/${id}`),

  deleteConversation: (id: string) =>
    request<{ message: string }>(`/conversations/${id}`, { method: "DELETE" }),

  // Reports
  listReports: () => request<ReportItem[]>("/reports"),

  exportReport: (data: {
    dataset_id?: string | null;
    title: string;
    format: "csv" | "json" | "markdown";
    include_anomalies?: boolean;
    conversation_id?: string | null;
  }) =>
    request<ReportItem>("/reports/export", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  getReportDownloadUrl: (id: string) => `${API_BASE}/reports/${id}/download`,
};
