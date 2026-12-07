"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, FileSpreadsheet, Trash2, UploadCloud } from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button, Card, StatusBadge } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";
import type { DatasetSummary } from "@/types";

export default function UploadPage() {
  const [files, setFiles] = useState<File[]>([]);
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [dragActive, setDragActive] = useState(false);

  const loadDatasets = () => {
    api.listDatasets().then(setDatasets).catch(() => {});
  };

  useEffect(() => {
    loadDatasets();
  }, []);

  const handleFilePick = (picked: FileList | null) => {
    if (!picked) return;
    setError("");
    setSuccessMsg("");
    const arr = Array.from(picked).filter((f) =>
      f.name.toLowerCase().endsWith(".csv")
    );
    if (arr.length !== picked.length) {
      setError("Only .csv files are supported. Non-CSV files were skipped.");
    }
    setFiles((prev) => [...prev, ...arr]);
  };

  const handleUpload = async () => {
    if (files.length === 0) return;
    setError("");
    setSuccessMsg("");
    setUploading(true);
    try {
      const created = await api.uploadDatasets(files);
      setSuccessMsg(`Successfully uploaded and profiled ${created.length} dataset(s).`);
      setFiles([]);
      loadDatasets();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    await api.deleteDataset(id);
    loadDatasets();
  };

  return (
    <DashboardShell
      title="Dataset Upload"
      subtitle="Upload one or multiple CSV files for automatic encoding, schema, and quality validation."
    >
      <div className="space-y-6">
        <Card>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFilePick(e.dataTransfer.files);
            }}
            className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors ${
              dragActive
                ? "border-coral bg-blushBg"
                : "border-coral-peach bg-blushBg/30"
            }`}
          >
            <div className="w-12 h-12 rounded-2xl bg-blushBg text-coral flex items-center justify-center mx-auto mb-3">
              <UploadCloud className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-semibold text-ink">
              Drag and drop CSV files here
            </h3>
            <p className="text-xs text-ink-muted mt-1 mb-4">
              Supports single or multiple CSV files up to 50 MB each.
            </p>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-coral text-white text-xs font-medium cursor-pointer hover:bg-coral-hover transition-colors">
              Browse CSV files
              <input
                type="file"
                accept=".csv"
                multiple
                onChange={(e) => handleFilePick(e.target.files)}
                className="hidden"
              />
            </label>
          </div>

          {error && (
            <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                {successMsg}
              </span>
              <Link href="/workspace" className="font-semibold underline">
                Open AI Workspace
              </Link>
            </div>
          )}

          {files.length > 0 && (
            <div className="mt-5 space-y-2">
              <p className="text-xs font-semibold text-ink">
                Queued for upload ({files.length}):
              </p>
              {files.map((f, idx) => (
                <div
                  key={`${f.name}-${idx}`}
                  className="flex items-center justify-between px-3 py-2 rounded-lg border border-line bg-canvas text-xs"
                >
                  <div className="flex items-center gap-2">
                    <FileSpreadsheet className="w-4 h-4 text-coral" />
                    <span className="font-medium text-ink">{f.name}</span>
                    <span className="text-ink-muted font-mono">
                      ({(f.size / 1024).toFixed(1)} KB)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-ink-muted hover:text-red-600"
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="pt-2 flex justify-end">
                <Button onClick={handleUpload} disabled={uploading}>
                  {uploading ? "Validating & Profiling..." : "Upload & Profile"}
                </Button>
              </div>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-ink mb-4">Upload History</h2>
          {datasets.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">
              No datasets uploaded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-line text-ink-muted">
                    <th className="pb-2 font-medium">File Name</th>
                    <th className="pb-2 font-medium">Rows</th>
                    <th className="pb-2 font-medium">Columns</th>
                    <th className="pb-2 font-medium">Encoding</th>
                    <th className="pb-2 font-medium">Quality</th>
                    <th className="pb-2 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {datasets.map((ds) => (
                    <tr key={ds.id} className="border-b border-line last:border-0">
                      <td className="py-3 font-medium text-ink">{ds.original_filename}</td>
                      <td className="py-3 font-mono">{ds.row_count.toLocaleString()}</td>
                      <td className="py-3 font-mono">{ds.column_count}</td>
                      <td className="py-3 font-mono text-ink-muted">{ds.encoding}</td>
                      <td className="py-3">
                        <StatusBadge
                          label={`${ds.quality_score}%`}
                          tone={ds.quality_score >= 90 ? "success" : "warning"}
                        />
                      </td>
                      <td className="py-3 text-right space-x-2">
                        <Link
                          href={`/explorer?id=${ds.id}`}
                          className="text-coral hover:underline font-medium"
                        >
                          Inspect
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDelete(ds.id)}
                          className="inline-flex items-center text-ink-muted hover:text-red-600 ml-2"
                          title="Delete dataset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}
