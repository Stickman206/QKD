"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { UserProfile } from "@/types";

export function useAuth() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      try {
        await api.auth.ensureAuth();
        const profile = await api.auth.me().catch(() => null);
        setUser(profile);
      } catch {
        // Auth not available, continue without
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  return { user, loading, setUser };
}
