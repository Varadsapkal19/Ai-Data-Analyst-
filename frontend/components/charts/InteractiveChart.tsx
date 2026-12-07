"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import type { ChartSpec } from "@/types";

const PALETTE = [
  "#FF8B7B",
  "#292929",
  "#F4A261",
  "#10B981",
  "#64748B",
  "#E76F51",
  "#F8C8BA",
];

export function InteractiveChart({ spec }: { spec: ChartSpec }) {
  if (!spec || !spec.data || spec.data.length === 0) {
    return (
      <div className="text-sm text-ink-muted py-8 text-center border border-dashed border-line rounded-xl">
        No chart data available for this query.
      </div>
    );
  }

  const xKey = spec.x_key || Object.keys(spec.data[0])[0];
  const yKey =
    spec.y_keys && spec.y_keys.length > 0
      ? spec.y_keys[0]
      : Object.keys(spec.data[0])[1] || xKey;

  const handleDownloadCsv = () => {
    const cols = Object.keys(spec.data[0]);
    const csvRows = [
      cols.join(","),
      ...spec.data.map((row) =>
        cols.map((c) => JSON.stringify(row[c] ?? "")).join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${spec.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-canvas border border-line rounded-xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h4 className="text-sm font-semibold text-ink">{spec.title}</h4>
          {(spec.x_label || spec.y_label) && (
            <p className="text-xs text-ink-muted mt-0.5">
              {spec.y_label ? `${spec.y_label} vs ` : ""}
              {spec.x_label}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg border border-line text-ink-muted hover:text-ink hover:bg-blushBg transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Export Data
        </button>
      </div>

      {spec.type === "table" ? (
        <div className="overflow-x-auto max-h-72 border border-line rounded-lg">
          <table className="w-full text-xs text-left">
            <thead className="bg-blushBg text-ink font-semibold sticky top-0">
              <tr>
                {Object.keys(spec.data[0]).map((k) => (
                  <th key={k} className="px-3 py-2 border-b border-line">
                    {k}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {spec.data.slice(0, 25).map((row, idx) => (
                <tr key={idx} className="border-b border-line last:border-0 hover:bg-blushBg/40">
                  {Object.keys(spec.data[0]).map((k) => (
                    <td key={k} className="px-3 py-2 font-mono text-ink">
                      {String(row[k] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="w-full h-72">
          <ResponsiveContainer width="100%" height="100%">
            {spec.type === "line" ? (
              <LineChart data={spec.data} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" />
                <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#777777" }} />
                <YAxis tick={{ fontSize: 11, fill: "#777777" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#EAEAEA",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                {(spec.y_keys.length ? spec.y_keys : [yKey]).map((yk, i) => (
                  <Line
                    key={yk}
                    type="monotone"
                    dataKey={yk}
                    stroke={PALETTE[i % PALETTE.length]}
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: PALETTE[i % PALETTE.length] }}
                    activeDot={{ r: 6 }}
                  />
                ))}
              </LineChart>
            ) : spec.type === "pie" ? (
              <PieChart>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#EAEAEA",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Pie
                  data={spec.data}
                  dataKey={yKey}
                  nameKey={xKey}
                  cx="50%"
                  cy="50%"
                  outerRadius={95}
                  label
                >
                  {spec.data.map((_, idx) => (
                    <Cell key={idx} fill={PALETTE[idx % PALETTE.length]} />
                  ))}
                </Pie>
              </PieChart>
            ) : spec.type === "scatter" ? (
              <ScatterChart margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" />
                <XAxis
                  type="number"
                  dataKey={xKey}
                  name={xKey}
                  tick={{ fontSize: 11, fill: "#777777" }}
                />
                <YAxis
                  type="number"
                  dataKey={yKey}
                  name={yKey}
                  tick={{ fontSize: 11, fill: "#777777" }}
                />
                <Tooltip cursor={{ strokeDasharray: "3 3" }} />
                <Scatter name={spec.title} data={spec.data} fill="#FF8B7B" />
              </ScatterChart>
            ) : (
              <BarChart data={spec.data} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAEAEA" />
                <XAxis dataKey={xKey} tick={{ fontSize: 11, fill: "#777777" }} />
                <YAxis tick={{ fontSize: 11, fill: "#777777" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#EAEAEA",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                {(spec.y_keys.length ? spec.y_keys : [yKey]).map((yk, i) => (
                  <Bar
                    key={yk}
                    dataKey={yk}
                    fill={PALETTE[i % PALETTE.length]}
                    radius={[6, 6, 0, 0]}
                  />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
