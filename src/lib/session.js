import { cookies } from "next/headers";

const COOKIE_NAME = "demo_session";

function encode(data) {
  return Buffer.from(JSON.stringify(data), "utf-8").toString("base64url");
}

function decode(raw) {
  try {
    return JSON.parse(Buffer.from(raw, "base64url").toString("utf-8"));
  } catch {
    return {};
  }
}

export async function getSession() {
  const store = await cookies();
  const raw = store.get(COOKIE_NAME)?.value;
  if (!raw) return {};
  return decode(raw);
}

export async function setSession(data) {
  const store = await cookies();
  store.set(COOKIE_NAME, encode(data), {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
  });
}

export async function clearSession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
