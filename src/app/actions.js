"use server";

import { redirect } from "next/navigation";
import { verifyTypingChallenge } from "@/lib/challenge";
import { clearSession, getSession, setSession } from "@/lib/session";
import { loadUsers } from "@/lib/users";

const BLOCKED =
  "Automatic fill blocked. Type the user ID and password manually.";

export async function submitUserId(_prev, formData) {
  if (!(await verifyTypingChallenge(formData))) {
    return { error: BLOCKED };
  }

  const userId = String(formData.get("user_id") ?? "").trim();
  const users = loadUsers();

  if (userId in users) {
    await setSession({ pending_user: userId });
    redirect("/password");
  }

  return { error: "Unknown user ID" };
}

export async function submitPassword(_prev, formData) {
  if (!(await verifyTypingChallenge(formData))) {
    return { error: BLOCKED };
  }

  const session = await getSession();
  const pendingUser = session.pending_user;

  if (!pendingUser) {
    redirect("/");
  }

  const password = String(formData.get("password") ?? "");
  const users = loadUsers();
  const user = users[pendingUser];

  if (user && user.password === password) {
    await setSession({ user: pendingUser });
    redirect("/dashboard");
  }

  return { error: "Wrong password" };
}

export async function logout() {
  await clearSession();
  redirect("/");
}
