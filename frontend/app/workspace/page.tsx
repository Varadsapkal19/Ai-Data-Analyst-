"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronUp,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { InteractiveChart } from "@/components/charts/InteractiveChart";
import { Button, Card, CodeBlock, EmptyState, StatusBadge } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";
import type {
  ConversationMessage,
  ConversationSummary,
  DatasetSummary,
} from "@/types";

const SUGGESTED_QUESTIONS = [
  "Which region generated the highest revenue?",
  "Show monthly sales trends.",
  "Which products are underperforming?",
  "What are the top five customers?",
  "Detect anomalies in the dataset.",
];

export default function WorkspacePage() {
  const [datasets, setDatasets] = useState<DatasetSummary[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [compatNote, setCompatNote] = useState<string>("");

  const loadInitial = async () => {
    const [dsList, convList] = await Promise.all([
      api.listDatasets(),
      api.listConversations(),
    ]);
    setDatasets(dsList);
    setConversations(convList);
    if (dsList.length > 0 && selectedIds.length === 0) {
      setSelectedIds([dsList[0].id]);
    }
  };

  useEffect(() => {
    loadInitial().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedIds.length >= 2) {
      api
        .checkCompatibility(selectedIds)
        .then((res) => {
          if (res.compatible) {
            setCompatNote(
              `Multi-file join ready on: ${res.shared_columns.join(", ")}`
            );
          } else {
            setCompatNote(res.warning || "No common join keys detected.");
          }
        })
        .catch(() => setCompatNote(""));
    } else {
      setCompatNote("");
    }
  }, [selectedIds]);

  const toggleDataset = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const loadConversation = async (id: string) => {
    const conv = await api.getConversation(id);
    setConversationId(conv.id);
    setMessages(conv.messages);
    if (conv.active_dataset_ids?.length) {
      setSelectedIds(conv.active_dataset_ids);
    }
  };

  const startNewChat = () => {
    setConversationId(null);
    setMessages([]);
    setError("");
  };

  const handleAsk = async (qText?: string) => {
    const prompt = (qText ?? question).trim();
    if (!prompt || selectedIds.length === 0 || asking) return;
    setError("");
    setAsking(true);
    if (!qText) setQuestion("");

    const tempUserMsg: ConversationMessage = {
      id: `temp-${Date.now()}`,
      role: "user",
      content: prompt,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const res = await api.queryAnalytics({
        question: prompt,
        dataset_ids: selectedIds,
        conversation_id: conversationId,
      });
      setConversationId(res.conversation_id);
      const assistantMsg: ConversationMessage = {
        id: res.message_id,
        role: "assistant",
        content: res.answer,
        insights: res.insights,
        reasoning: res.reasoning,
        sql_query: res.sql_query,
        pandas_code: res.pandas_code,
        chart: res.chart,
        data_preview: res.data_preview,
        execution_time_ms: res.execution_time_ms,
        provider: res.provider,
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      api.listConversations().then(setConversations).catch(() => {});
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Query failed.");
    } finally {
      setAsking(false);
    }
  };

  if (datasets.length === 0) {
    return (
      <DashboardShell title="AI Analytics Workspace">
        <EmptyState
          icon={<Sparkles className="w-6 h-6" />}
          title="Upload a CSV dataset to start analyzing"
          description="Select one or more CSV files and ask questions in natural language to generate verified answers, SQL, and charts."
          action={
            <Link
              href="/upload"
              className="px-4 py-2 rounded-lg bg-coral text-white text-xs font-medium"
            >
              Upload Dataset
            </Link>
          }
        />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell
      title="AI Analytics Workspace"
      subtitle="Ask natural-language questions with full session context, verified DuckDB SQL, and interactive charts."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Control Column */}
        <div className="lg:col-span-3 space-y-4">
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Selected Datasets
              </h3>
              <span className="text-[11px] font-mono text-ink-muted">
                {selectedIds.length} active
              </span>
            </div>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {datasets.map((ds) => {
                const checked = selectedIds.includes(ds.id);
                return (
                  <label
                    key={ds.id}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      checked
                        ? "bg-blushBg border-coral-peach text-ink"
                        : "border-line text-ink-muted hover:bg-blushBg/40"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDataset(ds.id)}
                      className="accent-coral rounded"
                    />
                    <span className="truncate font-medium">{ds.original_filename}</span>
                  </label>
                );
              })}
            </div>
            {compatNote && (
              <p className="mt-2.5 text-[11px] p-2 rounded-lg bg-blushBg text-ink border border-coral-peach/60">
                {compatNote}
              </p>
            )}
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Conversations
              </h3>
              <button
                type="button"
                onClick={startNewChat}
                className="inline-flex items-center gap-1 text-xs font-medium text-coral hover:text-coral-hover"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                New
              </button>
            </div>
            <div className="space-y-1.5 max-h-64 overflow-y-auto">
              {conversations.length === 0 ? (
                <p className="text-xs text-ink-muted py-2">No saved sessions yet.</p>
              ) : (
                conversations.map((c) => (
                  <div
                    key={c.id}
                    className={`group flex items-center justify-between px-2.5 py-2 rounded-lg text-xs cursor-pointer ${
                      conversationId === c.id
                        ? "bg-blushBg text-ink font-medium"
                        : "text-ink-muted hover:bg-blushBg/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => loadConversation(c.id)}
                      className="truncate text-left flex-1 pr-2"
                    >
                      {c.title}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await api.deleteConversation(c.id);
                        if (conversationId === c.id) startNewChat();
                        api.listConversations().then(setConversations);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-ink-muted hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Main Chat & Results Column */}
        <div className="lg:col-span-9 flex flex-col gap-4">
          {messages.length === 0 ? (
            <Card className="py-10 px-6 text-center">
              <div className="w-11 h-11 rounded-2xl bg-blushBg text-coral flex items-center justify-center mx-auto mb-3">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="text-base font-semibold text-ink">
                Ask anything about your data
              </h3>
              <p className="text-xs text-ink-muted max-w-lg mx-auto mt-1 mb-5">
                Every answer is computed directly via DuckDB SQL and Pandas on your uploaded CSVs. Follow-up questions automatically remember prior context.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTED_QUESTIONS.map((sq) => (
                  <button
                    key={sq}
                    type="button"
                    onClick={() => handleAsk(sq)}
                    className="px-3 py-1.5 rounded-full text-xs border border-coral-peach bg-blushBg/60 text-ink hover:bg-blushBg transition-colors"
                  >
                    {sq}
                  </button>
                ))}
              </div>
            </Card>
          ) : (
            <div className="space-y-4">
              {messages.map((m) => {
                const isExpanded = !!expandedIds[m.id];
                if (m.role === "user") {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-2xl px-4 py-3 rounded-2xl rounded-tr-sm bg-coral text-white text-sm shadow-sm">
                        {m.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <Card key={m.id} className="space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2">
                          <StatusBadge
                            label={m.provider === "gemini" ? "Gemini AI" : "Verified Engine"}
                            tone="coral"
                          />
                          {m.execution_time_ms != null && (
                            <span className="text-[11px] font-mono text-ink-muted">
                              {m.execution_time_ms} ms
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium text-ink leading-relaxed">
                          {m.content}
                        </p>
                      </div>
                    </div>

                    {m.insights && m.insights.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-blushBg/60 border border-coral-peach/50 space-y-1">
                        <p className="text-xs font-semibold text-ink">Key Insights</p>
                        {m.insights.map((ins, i) => (
                          <p key={i} className="text-xs text-ink-muted">
                            • {ins}
                          </p>
                        ))}
                      </div>
                    )}

                    {m.chart && <InteractiveChart spec={m.chart} />}

                    <div>
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIds((prev) => ({
                            ...prev,
                            [m.id]: !prev[m.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink"
                      >
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                        {isExpanded ? "Hide" : "Show"} SQL, Pandas & Analytical Reasoning
                      </button>

                      {isExpanded && (
                        <div className="mt-3 space-y-3">
                          {m.reasoning && (
                            <div className="p-3 rounded-lg bg-gray-50 border border-line text-xs text-ink-muted">
                              <span className="font-semibold text-ink">Reasoning: </span>
                              {m.reasoning}
                            </div>
                          )}
                          {m.sql_query && (
                            <CodeBlock title="Generated DuckDB SQL" code={m.sql_query} language="sql" />
                          )}
                          {m.pandas_code && (
                            <CodeBlock
                              title="Equivalent Pandas Expression"
                              code={m.pandas_code}
                              language="python"
                            />
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Input Bar */}
          <Card className="p-3 sticky bottom-4 shadow-md">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAsk();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a question or follow-up (e.g., 'Show its monthly trend')..."
                className="flex-1 px-3.5 py-2.5 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral"
              />
              <Button type="submit" disabled={asking || !question.trim()}>
                <Send className="w-4 h-4" />
                {asking ? "Analyzing..." : "Ask"}
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
