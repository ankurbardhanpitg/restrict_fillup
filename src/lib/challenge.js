import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { getSession, setSession } from "@/lib/session";

const SECRET = process.env.MANUAL_CHALLENGE_SECRET || "next-demo-manual-only-secret";

/** Page must be open long enough that instant CDP dump logins fail. */
const MIN_AGE_MS = 700;
/** Challenges expire so stolen tokens cannot be replayed later. */
const MAX_AGE_MS = 15 * 60 * 1000;

function sign(payload) {
  return createHmac("sha256", SECRET).update(payload).digest("base64url");
}

function safeEqual(a, b) {
  try {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

function sessionBind(session) {
  return String(session.pending_user || session.user || "anon");
}

/**
 * Create a signed typing challenge during page render.
 * Does NOT write cookies (Next.js forbids that outside actions/route handlers).
 * Token format: challengeId.issuedAtMs.bind.signature
 */
export async function issueTypingChallenge() {
  const session = await getSession();
  const challenge = randomUUID();
  const issuedAt = Date.now();
  const bind = sessionBind(session);
  const payload = `${challenge}.${issuedAt}.${bind}`;
  return `${payload}.${sign(payload)}`;
}

/**
 * Validates human_verified inside a Server Action, then marks the challenge
 * used in the session cookie (cookie writes are allowed here).
 */
export async function verifyTypingChallenge(formData) {
  const provided = String(formData.get("human_verified") ?? "");
  const parts = provided.split(".");
  if (parts.length !== 4) return false;

  const [challenge, issuedAtRaw, bind, signature] = parts;
  if (!challenge || !issuedAtRaw || !bind || !signature) return false;

  const issuedAt = Number(issuedAtRaw);
  if (!Number.isFinite(issuedAt)) return false;

  const age = Date.now() - issuedAt;
  if (age < MIN_AGE_MS || age > MAX_AGE_MS) return false;

  const session = await getSession();
  if (bind !== sessionBind(session)) return false;

  const expected = sign(`${challenge}.${issuedAt}.${bind}`);
  if (!safeEqual(signature, expected)) return false;

  const used = Array.isArray(session.typing_used) ? session.typing_used : [];
  if (used.includes(challenge)) return false;

  await setSession({
    ...session,
    typing_used: [...used.slice(-20), challenge],
  });

  return true;
}
