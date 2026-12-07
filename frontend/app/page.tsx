"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/services/api";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    api
      .getMe()
      .then(() => router.replace("/dashboard"))
      .catch(() => router.replace("/login"));
  }, [router]);

  return (
    <div className="min-h-screen bg-canvas flex items-center justify-center text-sm text-ink-muted">
      Redirecting to workspace...
    </div>
  );
}
