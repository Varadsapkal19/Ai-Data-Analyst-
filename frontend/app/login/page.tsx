"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { AuthSplitLayout } from "@/components/layout/AuthSplitLayout";
import { Button } from "@/components/ui/Primitives";
import { api, ApiError } from "@/services/api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("DigitalBackOffice@gmail.com");
  const [password, setPassword] = useState("DigitalBack@11");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    router.prefetch("/dashboard");
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await api.login({ email, password, remember_me: rememberMe });
      router.replace("/dashboard");
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Unable to sign in. Please try again."
      );
      setLoading(false);
    }
  };

  return (
    <AuthSplitLayout
      title="Welcome back"
      subtitle="Sign in to access your datasets, analyses, and reports."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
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

        <div>
          <label className="block text-xs font-medium text-ink mb-1.5">
            Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 pr-10 rounded-lg border border-line bg-canvas text-sm text-ink focus:outline-none focus:ring-2 focus:ring-coral"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="rounded border-line accent-coral"
            />
            Remember me
          </label>
          <Link
            href="/forgot-password"
            className="text-coral hover:text-coral-hover font-medium"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" disabled={loading} className="w-full py-2.5">
          {loading ? "Signing in..." : "Sign in"}
        </Button>

        <p className="text-xs text-center text-ink-muted pt-2">
          Don&apos;t have an account?{" "}
          <Link href="/register" className="text-coral hover:text-coral-hover font-medium">
            Create an account
          </Link>
        </p>

        <p className="text-[11px] text-center text-ink-muted pt-4 border-t border-line">
          By continuing, you agree to our Terms of Service and Privacy Policy.
        </p>
      </form>
    </AuthSplitLayout>
  );
}
