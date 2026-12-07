import { createHmac, randomUUID, timingSafeEqual } from "crypto";

const SECRET = process.env.MANUAL_CHALLENGE_SECRET || "next-demo-manual-only-secret";

function sign(challenge) {
  return createHmac("sha256", SECRET).update(challenge).digest("base64url");
}

/** Create a signed challenge for the page (no cookie writes). */
export function issueTypingChallenge() {
  const challenge = randomUUID();
  const signature = sign(challenge);
  return `${challenge}.${signature}`;
}

/**
 * Returns true when human_verified is a valid signed challenge token
 * (only set by the manual-only guard after real keystrokes).
 */
export function verifyTypingChallenge(formData) {
  const provided = String(formData.get("human_verified") ?? "");
  const parts = provided.split(".");
  if (parts.length !== 2) return false;

  const [challenge, signature] = parts;
  if (!challenge || !signature) return false;

  const expected = sign(challenge);
  try {
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
