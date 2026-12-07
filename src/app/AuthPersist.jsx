"use client";

import { useEffect } from "react";
import { AUTH_STORAGE_KEY } from "@/lib/auth-storage";

/** Keep logged-in user details in localStorage until logout. */
export function AuthPersist({ userId, name, role }) {
  useEffect(() => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ userId, name, role }),
    );
  }, [userId, name, role]);

  return null;
}
