"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button, Card, StatusBadge } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";
import type { ConversationSummary, DatasetSummary, ReportItem } from "@/types";

export default function ReportsPage() {
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [title, setTitle] = useState("Executive Data Summary");
  const [datasetId, setDatasetId] = useState("");
  const [conversationId, setConversationId] = useState("");
  const [format, setFormat] = useState<"markdown" | "json" | "csv">("markdown");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");

  const loadAll = async () => {
    const [ds, convs, reps] = await Promise.all([
      api.listDatasets(),
      api.listConversations(),
      api.listReports(),
    ]);
    setDatasets(ds);
    setConversations(convs);
    setReports(reps);
    if (ds.length > 0 && !datasetId) setDatasetId(ds[0].id);
  };

  useEffect(() => {
    loadAll().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      await api.exportReport({
        title,
        dataset_id: datasetId || null,
        conversation_id: conversationId || null,
        format,
        include_anomalies: true,
      });
      const reps = await api.listReports();
      setReports(reps);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Export failed.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardShell
      title="Reports & Exports"
      subtitle="Compile dataset summaries, anomaly audits, and AI conversation logs into downloadable files."
    >
      <div className="space-y-6">
        <Card>
          <h2 className="text-sm font-semibold text-ink mb-4">Generate New Report</h2>
          <form onSubmit={handleExport} className="grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-ink mb-1">Report Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-ink mb-1">Dataset</label>
              <select
                value={datasetId}
                onChange={(e) => setDatasetId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
              >
                <option value="">None</option>
                {datasets.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.original_filename}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-ink mb-1">Format</label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as typeof format)}
                className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
              >
                <option value="markdown">Markdown (.md)</option>
                <option value="json">Structured JSON (.json)</option>
                <option value="csv">Dataset CSV (.csv)</option>
              </select>
            </div>

            <Button type="submit" disabled={creating}>
              <FileText className="w-4 h-4" />
              {creating ? "Generating..." : "Export Report"}
            </Button>

            {conversations.length > 0 && (
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-ink mb-1">
                  Include AI Conversation (Optional)
                </label>
                <select
                  value={conversationId}
                  onChange={(e) => setConversationId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
                >
                  <option value="">None</option>
                  {conversations.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </form>
          {error && (
            <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-ink mb-4">Report History</h2>
          {reports.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">
              No reports exported yet.
            </p>
          ) : (
            <div className="space-y-2">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-line bg-blushBg/30"
                >
                  <div>
                    <p className="text-xs font-semibold text-ink">{rep.title}</p>
                    <p className="text-[11px] text-ink-muted font-mono">
                      {new Date(rep.created_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge label={rep.format.toUpperCase()} tone="coral" />
                    <a
                      href={api.getReportDownloadUrl(rep.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line bg-canvas text-xs font-medium text-ink hover:bg-blushBg"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}
