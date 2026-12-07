import { redirect } from "next/navigation";
import { clearSession, getSession } from "@/lib/session";
import { loadUsers } from "@/lib/users";
import { AuthPersist } from "../AuthPersist";
import { LogoutLink } from "../LogoutLink";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  const userId = session.user;

  if (!userId) {
    redirect("/");
  }

  const users = loadUsers();
  const user = users[userId];

  if (!user) {
    await clearSession();
    redirect("/");
  }

  return (
    <>
      <AuthPersist userId={userId} name={user.name} role={user.role} />
      <h1>Dashboard</h1>
      <p>
        Welcome, {user.name} ({user.role}).
      </p>
      <p>
        <LogoutLink />
      </p>
    </>
  );
}
