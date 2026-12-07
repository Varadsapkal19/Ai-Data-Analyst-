"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const base =
    "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral disabled:opacity-50 disabled:pointer-events-none";
  const variants = {
    primary: "bg-coral text-white hover:bg-coral-hover shadow-sm",
    secondary:
      "bg-blushBg text-ink border border-coral-peach hover:bg-coral-blush",
    ghost: "bg-transparent text-ink hover:bg-blushBg border border-line",
    danger: "bg-red-50 text-red-700 border border-red-200 hover:bg-red-100",
  };
  const sizes = {
    sm: "text-xs px-3 py-1.5",
    md: "text-sm px-4 py-2",
    lg: "text-sm px-5 py-2.5",
  };
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-canvas border border-line rounded-xl p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ${className}`}
    >
      {children}
    </div>
  );
}

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "success" | "warning" | "error" | "coral" | "neutral";
}) {
  const styles = {
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border-amber-200",
    error: "bg-red-50 text-red-700 border-red-200",
    coral: "bg-blushBg text-[#C84E3E] border-coral-peach",
    neutral: "bg-gray-50 text-ink-muted border-line",
  };
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[tone]}`}
    >
      {label}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  subtext,
  icon,
}: {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col justify-between gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium uppercase tracking-wider text-ink-muted">
          {label}
        </span>
        {icon && (
          <div className="w-8 h-8 rounded-lg bg-blushBg text-coral flex items-center justify-center">
            {icon}
          </div>
        )}
      </div>
      <div>
        <div className="text-2xl font-bold text-ink tabular-nums">{value}</div>
        {subtext && <p className="text-xs text-ink-muted mt-1">{subtext}</p>}
      </div>
    </Card>
  );
}

export function CodeBlock({
  title,
  code,
  language = "sql",
}: {
  title: string;
  code: string;
  language?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-xl border border-line overflow-hidden bg-[#FAFAFA]">
      <div className="flex items-center justify-between px-4 py-2 bg-blushBg border-b border-line">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-ink">{title}</span>
          <span className="text-[11px] font-mono uppercase px-1.5 py-0.5 rounded bg-white border border-line text-ink-muted">
            {language}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="p-4 text-xs font-mono text-ink overflow-x-auto leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-12 h-12 rounded-2xl bg-blushBg text-coral flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="text-sm text-ink-muted max-w-md mt-1 mb-5">{description}</p>
      {action}
    </Card>
  );
}
