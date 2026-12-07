"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Database } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card, EmptyState, StatusBadge } from "@/components/ui/Primitives";
import { api } from "@/services/api";
import type { DatasetDetail, DatasetSummary } from "@/types";

export default function ExplorerPage() {
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [detail, setDetail] = useState<DatasetDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listDatasets()
      .then((list) => {
        setDatasets(list);
        if (list.length > 0) {
          setSelectedId(list[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api.getDataset(selectedId).then(setDetail).catch(() => {});
  }, [selectedId]);

  if (!loading && datasets.length === 0) {
    return (
      <DashboardShell title="Dataset Explorer">
        <EmptyState
          icon={<Database className="w-6 h-6" />}
          title="No datasets available"
          description="Upload a CSV file to inspect its schema, statistical summaries, missing values, and preview rows."
          action={
            <Link
              href="/upload"
              className="px-4 py-2 rounded-lg bg-coral text-white text-xs font-medium"
            >
              Upload CSV
            </Link>
          }
        />
      </DashboardShell>
    );
  }

  const profile = detail?.profile_json;

  return (
    <DashboardShell
      title="Dataset Explorer"
      subtitle="Inspect column types, missingness, duplicates, statistical distributions, and sample rows."
    >
      <div className="space-y-6">
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-ink">Active Dataset:</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.original_filename} ({d.row_count} rows)
                </option>
              ))}
            </select>
          </div>
          {detail && (
            <div className="flex items-center gap-2 text-xs">
              <StatusBadge label={`${detail.row_count} rows`} tone="neutral" />
              <StatusBadge label={`${detail.column_count} columns`} tone="neutral" />
              <StatusBadge
                label={`${profile?.duplicate_rows ?? 0} duplicates`}
                tone={(profile?.duplicate_rows ?? 0) > 0 ? "warning" : "success"}
              />
              <StatusBadge
                label={`Quality ${detail.quality_score}%`}
                tone={detail.quality_score >= 90 ? "success" : "warning"}
              />
            </div>
          )}
        </Card>

        {profile?.warnings && profile.warnings.length > 0 && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
            <p className="font-semibold">Data Quality Warnings</p>
            {profile.warnings.map((w, i) => (
              <p key={i}>• {w}</p>
            ))}
          </div>
        )}

        {profile && (
          <Card>
            <h2 className="text-sm font-semibold text-ink mb-4">
              Column Schema & Statistical Summary
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-line text-ink-muted bg-blushBg/50">
                    <th className="p-2.5 font-medium">Column</th>
                    <th className="p-2.5 font-medium">Kind</th>
                    <th className="p-2.5 font-medium">Unique</th>
                    <th className="p-2.5 font-medium">Missing</th>
                    <th className="p-2.5 font-medium">Summary / Range</th>
                  </tr>
                </thead>
                <tbody>
                  {profile.columns.map((col) => (
                    <tr key={col.name} className="border-b border-line last:border-0">
                      <td className="p-2.5 font-mono font-semibold text-ink">{col.name}</td>
                      <td className="p-2.5">
                        <StatusBadge
                          label={col.kind}
                          tone={
                            col.kind === "numeric"
                              ? "coral"
                              : col.kind === "date"
                              ? "success"
                              : "neutral"
                          }
                        />
                      </td>
                      <td className="p-2.5 font-mono">{col.unique_count}</td>
                      <td className="p-2.5 font-mono">
                        {col.missing_count} ({col.missing_pct}%)
                      </td>
                      <td className="p-2.5 font-mono text-ink-muted">
                        {col.stats
                          ? `min=${col.stats.min} | mean=${col.stats.mean} | max=${col.stats.max}`
                          : col.date_range
                          ? `${col.date_range.min} → ${col.date_range.max}`
                          : col.top_values
                              ?.slice(0, 3)
                              .map((t) => `${t.value} (${t.count})`)
                              .join(", ") || "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {detail && detail.preview_rows.length > 0 && (
          <Card>
            <h2 className="text-sm font-semibold text-ink mb-4">
              Data Preview (First {detail.preview_rows.length} rows)
            </h2>
            <div className="overflow-x-auto max-h-96 border border-line rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-blushBg text-ink sticky top-0">
                  <tr>
                    {Object.keys(detail.preview_rows[0]).map((k) => (
                      <th key={k} className="px-3 py-2 border-b border-line font-semibold">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detail.preview_rows.map((row, idx) => (
                    <tr key={idx} className="border-b border-line last:border-0 hover:bg-blushBg/30">
                      {Object.keys(detail.preview_rows[0]).map((k) => (
                        <td key={k} className="px-3 py-2 font-mono whitespace-nowrap">
                          {String(row[k] ?? "")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
