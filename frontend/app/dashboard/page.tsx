"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Database,
  FileSpreadsheet,
  MessageSquareText,
  ShieldCheck,
  UploadCloud,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Card, KpiCard, StatusBadge } from "@/components/ui/Primitives";
import { api } from "@/services/api";
import type { DashboardMetrics } from "@/types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getDashboard()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardShell
      title="Overview"
      subtitle="Live operational metrics calculated from your uploaded datasets and analyses."
    >
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-blushBg/50 animate-pulse border border-line" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label="Total Datasets"
              value={data?.kpis.total_datasets ?? 0}
              subtext="Isolated CSV files"
              icon={<Database className="w-4 h-4" />}
            />
            <KpiCard
              label="Records Processed"
              value={(data?.kpis.total_records ?? 0).toLocaleString()}
              subtext="Validated tabular rows"
              icon={<FileSpreadsheet className="w-4 h-4" />}
            />
            <KpiCard
              label="Analyses Performed"
              value={data?.kpis.total_analyses ?? 0}
              subtext="Verified SQL & AI runs"
              icon={<Activity className="w-4 h-4" />}
            />
            <KpiCard
              label="Avg Data Quality"
              value={`${data?.kpis.avg_quality_score ?? 0}%`}
              subtext={`${data?.kpis.flagged_anomalies ?? 0} anomalies flagged`}
              icon={<ShieldCheck className="w-4 h-4" />}
            />
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              href="/upload"
              className="group p-5 rounded-xl border border-line bg-canvas hover:border-coral-peach hover:bg-blushBg/40 transition-all flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blushBg text-coral flex items-center justify-center">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Upload CSV Datasets</p>
                  <p className="text-xs text-ink-muted">Single or multi-file ingestion</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-coral transition-colors" />
            </Link>

            <Link
              href="/workspace"
              className="group p-5 rounded-xl border border-line bg-canvas hover:border-coral-peach hover:bg-blushBg/40 transition-all flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blushBg text-coral flex items-center justify-center">
                  <MessageSquareText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">AI Analytics Workspace</p>
                  <p className="text-xs text-ink-muted">Ask questions in natural language</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-coral transition-colors" />
            </Link>

            <Link
              href="/anomalies"
              className="group p-5 rounded-xl border border-line bg-canvas hover:border-coral-peach hover:bg-blushBg/40 transition-all flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blushBg text-coral flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Detect Anomalies</p>
                  <p className="text-xs text-ink-muted">IQR & Isolation Forest scan</p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-ink-muted group-hover:text-coral transition-colors" />
            </Link>
          </div>

          {/* Tables Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-ink">Recent Datasets</h2>
                <Link href="/explorer" className="text-xs text-coral hover:underline">
                  Explore all
                </Link>
              </div>
              {!data?.recent_datasets.length ? (
                <p className="text-xs text-ink-muted py-6 text-center">
                  No datasets uploaded yet. Upload a CSV to get started.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-line text-ink-muted">
                        <th className="pb-2 font-medium">Dataset</th>
                        <th className="pb-2 font-medium">Rows</th>
                        <th className="pb-2 font-medium">Cols</th>
                        <th className="pb-2 font-medium">Quality</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recent_datasets.map((ds) => (
                        <tr key={ds.id} className="border-b border-line last:border-0">
                          <td className="py-2.5 font-medium text-ink">{ds.name}</td>
                          <td className="py-2.5 font-mono text-ink-muted">{ds.row_count.toLocaleString()}</td>
                          <td className="py-2.5 font-mono text-ink-muted">{ds.column_count}</td>
                          <td className="py-2.5">
                            <StatusBadge
                              label={`${ds.quality_score}%`}
                              tone={ds.quality_score >= 90 ? "success" : "warning"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-semibold text-ink">Recent Activity & Reports</h2>
                <Link href="/code" className="text-xs text-coral hover:underline">
                  View SQL history
                </Link>
              </div>
              {!data?.recent_activity.length ? (
                <p className="text-xs text-ink-muted py-6 text-center">
                  No analytical queries run yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.recent_activity.slice(0, 5).map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-blushBg/40 border border-line"
                    >
                      <div className="min-w-0 pr-3">
                        <p className="text-xs font-medium text-ink truncate">
                          {act.question}
                        </p>
                        <p className="text-[11px] text-ink-muted font-mono">
                          {act.execution_time_ms} ms
                        </p>
                      </div>
                      <StatusBadge label={act.status} tone="success" />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
