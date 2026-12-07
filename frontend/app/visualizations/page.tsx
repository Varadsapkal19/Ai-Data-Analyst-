"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { InteractiveChart } from "@/components/charts/InteractiveChart";
import { Button, Card, EmptyState } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";
import type { ChartSpec, DatasetDetail, DatasetSummary } from "@/types";

export default function VisualizationsPage() {
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState<DatasetDetail | null>(null);
  const [chartType, setChartType] = useState<"bar" | "line" | "pie" | "scatter" | "histogram">("bar");
  const [xCol, setXCol] = useState("");
  const [yCol, setYCol] = useState("");
  const [agg, setAgg] = useState<"sum" | "mean" | "count" | "min" | "max" | "raw">("sum");
  const [spec, setSpec] = useState<ChartSpec | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.listDatasets().then((list) => {
      setDatasets(list);
      if (list.length > 0) setSelectedId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    api.getDataset(selectedId).then((d) => {
      setDetail(d);
      const cols = d.profile_json.columns.map((c) => c.name);
      const cats = d.profile_json.categorical_columns;
      const nums = d.profile_json.numeric_columns;
      setXCol(cats[0] || cols[0] || "");
      setYCol(nums[0] || cols[1] || "");
    });
  }, [selectedId]);

  const handleGenerate = async () => {
    if (!selectedId || !xCol) return;
    setError("");
    setLoading(true);
    try {
      const res = await api.generateVisualization({
        dataset_id: selectedId,
        chart_type: chartType,
        x_col: xCol,
        y_col: chartType === "histogram" ? undefined : yCol || undefined,
        aggregation: agg,
      });
      setSpec(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Chart generation failed.");
    } finally {
      setLoading(false);
    }
  };

  if (datasets.length === 0) {
    return (
      <DashboardShell title="Visualization Studio">
        <EmptyState
          icon={<BarChart3 className="w-6 h-6" />}
          title="No datasets uploaded"
          description="Upload a CSV file to build interactive Bar, Line, Pie, Scatter, and Histogram charts."
          action={
            <Link href="/upload" className="px-4 py-2 rounded-lg bg-coral text-white text-xs font-medium">
              Upload CSV
            </Link>
          }
        />
      </DashboardShell>
    );
  }

  const allCols = detail?.profile_json.columns.map((c) => c.name) || [];

  return (
    <DashboardShell
      title="Visualization Studio"
      subtitle="Build interactive charts with custom aggregations, tooltips, and CSV data export."
    >
      <div className="space-y-6">
        <Card className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-ink mb-1">Dataset</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
            >
              {datasets.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.original_filename}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink mb-1">Chart Type</label>
            <select
              value={chartType}
              onChange={(e) => setChartType(e.target.value as typeof chartType)}
              className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
            >
              <option value="bar">Bar Chart</option>
              <option value="line">Line Chart</option>
              <option value="pie">Pie Chart</option>
              <option value="scatter">Scatter Plot</option>
              <option value="histogram">Histogram</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink mb-1">X-Axis / Group</label>
            <select
              value={xCol}
              onChange={(e) => setXCol(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas"
            >
              {allCols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink mb-1">Y-Axis / Metric</label>
            <select
              value={yCol}
              disabled={chartType === "histogram"}
              onChange={(e) => setYCol(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas disabled:opacity-50"
            >
              {allCols.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink mb-1">Aggregation</label>
            <select
              value={agg}
              disabled={chartType === "scatter" || chartType === "histogram"}
              onChange={(e) => setAgg(e.target.value as typeof agg)}
              className="w-full px-3 py-2 rounded-lg border border-line text-xs bg-canvas disabled:opacity-50"
            >
              <option value="sum">Sum</option>
              <option value="mean">Mean (Average)</option>
              <option value="count">Count</option>
              <option value="min">Min</option>
              <option value="max">Max</option>
            </select>
          </div>

          <Button onClick={handleGenerate} disabled={loading} className="w-full">
            {loading ? "Generating..." : "Render Chart"}
          </Button>
        </Card>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        {spec ? (
          <InteractiveChart spec={spec} />
        ) : (
          <Card className="py-12 text-center text-xs text-ink-muted">
            Select axes and click <strong>Render Chart</strong> to visualize your dataset.
          </Card>
        )}
      </div>
    </DashboardShell>
  );
}
