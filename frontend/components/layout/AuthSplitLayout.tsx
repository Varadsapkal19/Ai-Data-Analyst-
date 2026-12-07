"use client";

import React from "react";

export function AuthSplitLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-canvas">
      {/* Left Editorial Panel (~55%) */}
      <div className="lg:w-[55%] bg-blushBg relative overflow-hidden flex flex-col justify-between p-8 lg:p-16 border-b lg:border-b-0 lg:border-r border-line">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/80 border border-coral-peach text-xs font-medium text-ink">
            <span className="w-2 h-2 rounded-full bg-coral" />
            AI Data Analytics Workspace
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 max-w-lg">
          <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-ink leading-tight">
            Turn raw CSV files into verified insights, SQL, and clear decisions.
          </h1>
          <p className="mt-4 text-base text-ink-muted leading-relaxed">
            Upload multiple datasets, ask questions in plain language, inspect
            generated DuckDB SQL and Pandas code, and detect statistical anomalies
            with transparent explanations.
          </p>
        </div>

        {/* Minimalist Warm Peach & Coral Editorial Landscape Art */}
        <div className="relative z-10 rounded-2xl overflow-hidden border border-coral-peach/60 bg-white/60 backdrop-blur-sm">
          <svg
            viewBox="0 0 800 260"
            className="w-full h-44 lg:h-52 object-cover"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="skyWarm" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF5F1" />
                <stop offset="100%" stopColor="#F8C8BA" />
              </linearGradient>
            </defs>
            <rect width="800" height="260" fill="url(#skyWarm)" />
            <circle cx="620" cy="78" r="36" fill="#FF8B7B" opacity="0.85" />
            <path
              d="M0 190 Q160 120 340 175 T700 150 L800 165 L800 260 L0 260 Z"
              fill="#F4A89A"
              opacity="0.65"
            />
            <path
              d="M0 215 Q220 155 460 205 T800 190 L800 260 L0 260 Z"
              fill="#FF8B7B"
              opacity="0.75"
            />
            <path
              d="M0 238 Q280 205 560 235 T800 225 L800 260 L0 260 Z"
              fill="#292929"
              opacity="0.12"
            />
          </svg>
        </div>
      </div>

      {/* Right White Form Panel (~45%) */}
      <div className="lg:w-[45%] bg-canvas flex items-center justify-center p-8 lg:p-16">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold tracking-tight text-ink">
              {title}
            </h2>
            <p className="text-sm text-ink-muted mt-1.5">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
