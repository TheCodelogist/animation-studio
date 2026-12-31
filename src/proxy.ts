// Every request passes here first. There is no log-in: the app runs on this computer only, so:
// - the Host must be this computer (stops DNS rebinding: a website re-pointing its own domain to 127.0.0.1);
// - the API only answers the app's own pages. A sandboxed scene page has Origin "null", another website its own origin,
//   so neither can start jobs, change settings or delete anything. Non-browser local tools (no Origin, no Sec-Fetch-Site) pass.
// - /files is read cross-origin only by the app's sandboxed scene pages (their Referer is the app).
// - no other website may show the app in a frame, where it could trick the user into pressing its buttons.
import { NextRequest, NextResponse } from "next/server";

const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;
const deny = (why: string) => new NextResponse(why, { status: 403 });

export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  if (!LOCAL.test(host)) return deny("This app only answers on this computer.");
  const self = `http://${host}`,
    path = req.nextUrl.pathname;
  const origin = req.headers.get("origin"),
    site = req.headers.get("sec-fetch-site"),
    referer = req.headers.get("referer") ?? "";
  if (path.startsWith("/api/")) {
    if (origin && origin !== self) return deny("Not from this app.");
    if (site && site !== "same-origin" && !(site === "none" && req.method === "GET")) return deny("Not from this app.");
  } else if (path.startsWith("/files/")) {
    if ((site === "cross-site" || site === "same-site") && !referer.startsWith(self + "/"))
      return deny("Not from this app.");
  } else return NextResponse.next({ headers: { "content-security-policy": "frame-ancestors 'self'" } });
  return NextResponse.next();
}

export const config = { matcher: ["/api/:path*", "/files/:path*", "/((?!_next/static|_next/image).*)"] };
