import { redirect } from "next/navigation";
import { issueTypingChallenge } from "@/lib/challenge";
import { getSession } from "@/lib/session";
import { Step1Form } from "./Step1Form";

export const dynamic = "force-dynamic";

export default async function Step1Page() {
  const session = await getSession();
  if (session.user) {
    redirect("/dashboard");
  }

  const challenge = await issueTypingChallenge();

  return (
    <>
      <h1>Sign in</h1>
      <p>Enter your user ID to continue.</p>
      <Step1Form challenge={challenge} />
    </>
  );
}
