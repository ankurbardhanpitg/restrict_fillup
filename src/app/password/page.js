import { redirect } from "next/navigation";
import { issueTypingChallenge } from "@/lib/challenge";
import { getSession } from "@/lib/session";
import { PasswordForm } from "./PasswordForm";

export const dynamic = "force-dynamic";

export default async function PasswordPage() {
  const session = await getSession();

  if (session.user) {
    redirect("/dashboard");
  }

  const pendingUser = session.pending_user;

  if (!pendingUser) {
    redirect("/");
  }

  const challenge = await issueTypingChallenge();

  return (
    <>
      <h1>Enter password</h1>
      <p>
        Logging in as <strong>{pendingUser}</strong>.
      </p>
      <PasswordForm challenge={challenge} />
    </>
  );
}
