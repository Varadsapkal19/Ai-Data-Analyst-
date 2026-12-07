"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthSplitLayout } from "@/components/layout/AuthSplitLayout";
import { Button } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [devToken, setDevToken] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    setDevToken("");
    setLoading(true);
    try {
      const res = await api.forgotPassword(email);
      setMessage(res.message);
      if (res.dev_reset_token) {
        setDevToken(res.dev_reset_token);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to request reset.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Reset your password"
      subtitle="Enter your email address and we will issue a password reset token."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        {message && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 space-y-2">
            <p>{message}</p>
            {devToken && (
              <div className="pt-1">
                <p className="font-semibold">Development Reset Token:</p>
                <code className="block font-mono bg-white p-2 rounded border border-emerald-200 break-all mt-1">
                  {devToken}
                </code>
                <Link
                  href={`/reset-password?token=${encodeURIComponent(devToken)}`}
                  className="inline-block mt-2 text-coral font-semibold underline"
                >
                  Continue to Reset Password
                </Link>
              </div>
            )}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-ink mb-1.5">
            Email address
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="analyst@company.com"
            className="w-full px-3.5 py-2.5 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral"
          />
        </div>

        <Button type="submit" disabled={loading} className="w-full py-2.5">
          {loading ? "Sending..." : "Request reset token"}
        </Button>

        <p className="text-xs text-center text-ink-muted pt-2">
          Remembered your password?{" "}
          <Link href="/login" className="text-coral hover:text-coral-hover font-medium">
            Back to sign in
          </Link>
        </p>
      </form>
    </AuthSplitLayout>
  );
}
