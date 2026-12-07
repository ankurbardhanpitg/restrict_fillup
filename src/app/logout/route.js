import { NextResponse } from "next/server";
import { clearSession } from "@/lib/session";

function redirectHome(request) {
  // Use the Host the browser actually requested (e.g. 192.168.29.191:5556),
  // not the bind address 0.0.0.0.
  const host =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const proto = request.headers.get("x-forwarded-proto") ?? "http";

  if (host && !host.startsWith("0.0.0.0")) {
    return NextResponse.redirect(`${proto}://${host}/`);
  }

  // Relative Location keeps the browser on its current origin
  return new NextResponse(null, {
    status: 303,
    headers: { Location: "/" },
  });
}

export async function GET(request) {
  await clearSession();
  return redirectHome(request);
}
