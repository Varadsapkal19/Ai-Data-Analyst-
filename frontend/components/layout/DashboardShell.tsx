"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Code2,
  Database,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  Settings,
  UploadCloud,
  X,
} from "lucide-react";
import { api } from "@/services/api";
import type { User } from "@/types";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/upload", label: "Dataset Upload", icon: UploadCloud },
  { href: "/explorer", label: "Dataset Explorer", icon: Database },
  { href: "/workspace", label: "AI Workspace", icon: MessageSquareText },
  { href: "/visualizations", label: "Visualization Studio", icon: BarChart3 },
  { href: "/anomalies", label: "Anomaly Detection", icon: AlertTriangle },
  { href: "/code", label: "SQL / Pandas Viewer", icon: Code2 },
  { href: "/reports", label: "Reports & Exports", icon: FileSpreadsheet },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function DashboardShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getMe()
      .then((u) => {
        if (active) {
          setUser(u);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          router.replace("/login");
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      router.replace("/login");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-ink-muted">
          <span className="w-2.5 h-2.5 rounded-full bg-coral animate-pulse" />
          Loading workspace...
        </div>
      </div>
    );
  }

  const SidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center gap-2.5 border-b border-line">
        <div className="w-7 h-7 rounded-lg bg-coral flex items-center justify-center text-white text-xs font-bold">
          DA
        </div>
        <span className="text-sm font-semibold tracking-tight text-ink">
          Analytics Console
        </span>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-blushBg text-ink border border-coral-peach/70"
                  : "text-ink-muted hover:text-ink hover:bg-blushBg/50"
              }`}
            >
              <Icon
                className={`w-4 h-4 ${active ? "text-coral" : "text-ink-muted"}`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-line">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-ink truncate">
              {user?.full_name}
            </p>
            <p className="text-[11px] text-ink-muted truncate">{user?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-blushBg transition-colors"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 border-r border-line bg-canvas sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/20"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 bg-canvas h-full border-r border-line z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-ink-muted hover:bg-blushBg"
            >
              <X className="w-4 h-4" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b border-line bg-canvas px-4 lg:px-8 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-line text-ink"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h1 className="text-base lg:text-lg font-semibold text-ink">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-ink-muted hidden sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/upload"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-coral text-white text-xs font-medium hover:bg-coral-hover transition-colors"
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Upload CSV
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
