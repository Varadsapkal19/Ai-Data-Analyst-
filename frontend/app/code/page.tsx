"use client";

import React, { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button, Card, CodeBlock, StatusBadge } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";
import type { AnalysisHistoryItem, DatasetSummary } from "@/types";

export default function CodeViewerPage() {
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [sqlInput, setSqlInput] = useState("");
  const [sqlResult, setSqlResult] = useState<{
    columns: string[];
    rows: Record<string, unknown>[];
    row_count: number;
    execution_time_ms: number;
  } | null>(null);
  const [sqlError, setSqlError] = useState("");
  const [running, setRunning] = useState(false);
  const [history, setHistory] = useState<AnalysisHistoryItem[]>([]);

  useEffect(() => {
    api.listDatasets().then((list) => {
      setDatasets(list);
      if (list.length > 0) {
        setSelectedId(list[0].id);
        const alias = list[0].name.toLowerCase().replace(/[^a-z0-9_]/g, "_");
        setSqlInput(`SELECT * FROM ${alias} LIMIT 10;`);
      }
    });
    api.getAnalysisHistory().then(setHistory).catch(() => {});
  }, []);

  const handleRunSql = async () => {
    if (!selectedId || !sqlInput.trim()) return;
    setSqlError("");
    setRunning(true);
    try {
      const res = await api.executeSql([selectedId], sqlInput);
      setSqlResult(res);
      api.getAnalysisHistory().then(setHistory).catch(() => {});
    } catch (err) {
      setSqlError(err instanceof ApiError ? err.message : "SQL execution failed.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <DashboardShell
      title="SQL & Pandas Code Viewer"
      subtitle="Run read-only DuckDB SQL directly and audit all generated SQL and Pandas expressions."
    >
      <div className="space-y-6">
        {datasets.length > 0 && (
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-ink">Target Dataset:</label>
                <select
                  value={selectedId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedId(id);
                    const ds = datasets.find((d) => d.id === id);
                    if (ds) {
                      const alias = ds.name.toLowerCase().replace(/[^a-z0-9_]/g, "_");
                      setSqlInput(`SELECT * FROM ${alias} LIMIT 10;`);
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg border border-line text-xs bg-canvas"
                >
                  {datasets.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.original_filename} (table: {d.name.toLowerCase().replace(/[^a-z0-9_]/g, "_")})
                    </option>
                  ))}
                </select>
              </div>
              <Button size="sm" onClick={handleRunSql} disabled={running}>
                <Play className="w-3.5 h-3.5" />
                {running ? "Executing..." : "Run Read-Only SQL"}
              </Button>
            </div>

            <textarea
              rows={4}
              value={sqlInput}
              onChange={(e) => setSqlInput(e.target.value)}
              className="w-full p-3 rounded-xl border border-line font-mono text-xs bg-[#FAFAFA] text-ink focus:outline-none focus:ring-2 focus:ring-coral"
            />

            {sqlError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {sqlError}
              </div>
            )}

            {sqlResult && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                  <StatusBadge label={`${sqlResult.row_count} rows`} tone="success" />
                  <span className="font-mono">{sqlResult.execution_time_ms} ms</span>
                </div>
                <div className="overflow-x-auto max-h-64 border border-line rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-blushBg text-ink sticky top-0">
                      <tr>
                        {sqlResult.columns.map((c) => (
                          <th key={c} className="px-3 py-2 border-b border-line font-semibold">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sqlResult.rows.slice(0, 25).map((r, i) => (
                        <tr key={i} className="border-b border-line last:border-0">
                          {sqlResult.columns.map((c) => (
                            <td key={c} className="px-3 py-2 font-mono whitespace-nowrap">
                              {String(r[c] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </Card>
        )}

        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-ink">Execution History</h2>
          {history.length === 0 ? (
            <Card className="py-8 text-center text-xs text-ink-muted">
              No SQL or Pandas queries recorded yet. Ask a question in the AI Workspace first.
            </Card>
          ) : (
            history.map((item) => (
              <Card key={item.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink">{item.question}</p>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={item.status} tone="success" />
                    <span className="text-[11px] font-mono text-ink-muted">
                      {item.row_count} rows · {item.execution_time_ms} ms
                    </span>
                  </div>
                </div>
                {item.sql_query && (
                  <CodeBlock title="SQL" code={item.sql_query} language="sql" />
                )}
                {item.pandas_code && (
                  <CodeBlock title="Pandas" code={item.pandas_code} language="python" />
                )}
              </Card>
            ))
          )}
        </div>
      </div>
    </DashboardShell>
  );
}
