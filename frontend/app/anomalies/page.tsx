"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button, Card, EmptyState, KpiCard, StatusBadge } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";
import type { AnomalyDetectionResult, DatasetSummary } from "@/types";

export default function AnomaliesPage() {
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [method, setMethod] = useState<"hybrid" | "iqr" | "isolation_forest">("hybrid");
  const [result, setResult] = useState<AnomalyDetectionResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api.listDatasets().then((list) => {
      setDatasets(list);
      if (list.length > 0) setSelectedId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api
      .getLatestAnomalies(selectedId)
      .then((res) => {
        if (res.run_id) setResult(res);
        else setResult(null);
      })
      .catch(() => setResult(null));
  }, [selectedId]);

  const handleScan = async () => {
    if (!selectedId) return;
    setError("");
    setRunning(true);
    try {
      const res = await api.detectAnomalies({ dataset_id: selectedId, method });
      setResult(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Anomaly scan failed.");
    } finally {
      setRunning(false);
    }
  };

  if (datasets.length === 0) {
    return (
      <DashboardShell title="Anomaly Detection">
        <EmptyState
          icon={<AlertTriangle className="w-6 h-6" />}
          title="No datasets available"
          description="Upload a CSV dataset to run IQR statistical bounds and Isolation Forest multivariate anomaly detection."
          action={
            <Link href="/upload" className="px-4 py-2 rounded-lg bg-coral text-white text-xs font-medium">
              Upload CSV
            </Link>
          }
        />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      title="Anomaly Detection"
      subtitle="Distinguish statistical outliers (IQR & Isolation Forest) from business-rule alerts with clear explanations."
    >
      <div className="space-y-6">
        <Card className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Dataset</label>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
              >
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.original_filename}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Detection Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as typeof method)}
                className="px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
              >
                <option value="hybrid">Hybrid (IQR + Isolation Forest + Rules)</option>
                <option value="iqr">Statistical IQR Only</option>
                <option value="isolation_forest">Isolation Forest (ML)</option>
              </select>
            </div>
          </div>
          <Button onClick={handleScan} disabled={running}>
            <ShieldAlert className="w-4 h-4" />
            {running ? "Scanning..." : "Run Anomaly Scan"}
          </Button>
        </Card>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {result ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <KpiCard label="Total Flagged" value={result.total_flagged} subtext={`Out of ${result.total_rows} rows`} />
              <KpiCard
                label="Statistical Outliers"
                value={result.statistical_count}
                subtext="IQR / Isolation Forest magnitude"
              />
              <KpiCard
                label="Business-Rule Alerts"
                value={result.business_rule_count}
                subtext="Negative revenue/price/qty checks"
              />
            </div>

            <Card>
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-ink">Flagged Records & Explanations</h2>
                <p className="text-xs text-ink-muted mt-0.5">{result.summary}</p>
              </div>
              {result.flagged_records.length === 0 ? (
                <p className="text-xs text-ink-muted py-6 text-center">
                  No anomalies detected in this dataset.
                </p>
              ) : (
                <div className="space-y-3">
                  {result.flagged_records.map((rec) => (
                    <div
                      key={rec.row_index}
                      className="p-4 rounded-xl border border-line bg-blushBg/30 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-semibold text-ink">
                            Row #{rec.row_index}
                          </span>
                          <StatusBadge
                            label={rec.severity.toUpperCase()}
                            tone={rec.severity === "high" ? "error" : "warning"}
                          />
                          {rec.categories.map((cat) => (
                            <StatusBadge
                              key={cat}
                              label={cat === "business_rule" ? "Business Rule" : "Statistical"}
                              tone={cat === "business_rule" ? "coral" : "neutral"}
                            />
                          ))}
                        </div>
                        <span className="text-xs font-mono text-ink-muted">
                          Score: {rec.anomaly_score}
                        </span>
                      </div>
                      <p className="text-xs text-ink leading-relaxed">{rec.explanation}</p>
                      <div className="text-[11px] font-mono text-ink-muted bg-white p-2.5 rounded-lg border border-line overflow-x-auto">
                        {JSON.stringify(rec.record)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </>
        ) : (
          <Card className="py-12 text-center text-xs text-ink-muted">
            Click <strong>Run Anomaly Scan</strong> to inspect this dataset for statistical outliers and business-rule anomalies.
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
