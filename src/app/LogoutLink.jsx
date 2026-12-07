"use client";

import { AUTH_STORAGE_KEY } from "@/lib/auth-storage";

export function LogoutLink() {
  function handleClick(event) {
    event.preventDefault();
    localStorage.removeItem(AUTH_STORAGE_KEY);
    window.location.assign("/logout");
  }

  return (
    <a href="/logout" id="logout" onClick={handleClick}>
      Logout
    </a>
  );
}
