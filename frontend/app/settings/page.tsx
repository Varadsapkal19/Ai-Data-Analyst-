"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { Button, Card, StatusBadge } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";
import type { User, UserSessionItem } from "@/types";

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [fullName, setFullName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadData = async () => {
    const [u, sess] = await Promise.all([api.getMe(), api.getSessions()]);
    setUser(u);
    setFullName(u.full_name);
    setSessions(sess);
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      const updated = await api.updateMe({ full_name: fullName });
      setUser(updated);
      setMessage("Profile updated.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update profile.");
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage("");
    setError("");
    try {
      await api.updateMe({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setMessage("Password updated successfully.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Password update failed.");
    }
  };

  const handleRevoke = async (id: string) => {
    await api.revokeSession(id);
    api.getSessions().then(setSessions);
  };

  const handleLogout = async () => {
    await api.logout();
    router.replace("/login");
  };

  return (
    <DashboardShell
      title="Account & Security Settings"
      subtitle="Manage your profile, password, and active authentication sessions."
    >
      <div className="max-w-3xl space-y-6">
        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {message}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <Card>
          <h2 className="text-sm font-semibold text-ink mb-4">Profile Details</h2>
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ""}
                className="w-full px-3 py-2 rounded-lg border border-line bg-gray-50 text-xs text-ink-muted"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-xs text-ink"
              />
            </div>
            <Button type="submit" size="sm">
              Save Profile
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-sm font-semibold text-ink mb-4">Change Password</h2>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-ink mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-line bg-canvas text-xs"
              />
            </div>
            <Button type="submit" size="sm">
              Update Password
            </Button>
          </form>
        </Card>

        <Card>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-ink">Active Sessions</h2>
            <Button variant="danger" size="sm" onClick={handleLogout}>
              Sign Out Everywhere
            </Button>
          </div>
          <div className="space-y-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between p-3 rounded-lg border border-line text-xs"
              >
                <div className="min-w-0 pr-3">
                  <p className="font-medium text-ink truncate">{s.user_agent}</p>
                  <p className="text-[11px] font-mono text-ink-muted">
                    IP: {s.ip_address} · {new Date(s.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusBadge
                    label={s.revoked ? "Revoked" : "Active"}
                    tone={s.revoked ? "neutral" : "success"}
                  />
                  {!s.revoked && (
                    <button
                      type="button"
                      onClick={() => handleRevoke(s.id)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}
