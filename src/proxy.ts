import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, isLocale, type Locale } from "@/lib/i18n/config";
import { COOKIE_DOMAIN } from "@/lib/supabase/cookie-domain";
import { createAuthClient, type CookieAdapter } from "@/lib/auth/client-factory";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:3000/api";

/** Minimal /me/roles read — avoids pulling the full lib/api.ts client (and
 *  its Next.js `cookies()`-dependent admin-operator-id helper) into the Edge
 *  middleware bundle for one field. */
async function fetchIsOperatorOrAdmin(accessToken: string): Promise<{ isOperator: boolean; isAdmin: boolean }> {
  try {
    const res = await fetch(`${API_BASE}/me/roles`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return { isOperator: false, isAdmin: false };
    const body = await res.json();
    return { isOperator: !!body.isOperator, isAdmin: !!body.isAdmin };
  } catch {
    return { isOperator: false, isAdmin: false };
  }
}

// Passenger routes that live under app/[lang]/ and get a locale prefix.
// Everything else (operator, admin, auth, api, assets) stays un-prefixed.
const LOCALIZED_SEGMENTS = new Set([
  "search",
  "trips",
  "bookings",
  "tickets",
  "login",
  "signup",
  "profile",
  "delete-account",
  "forgot-password",
]);

// operator.busconnect.lk and admin.busconnect.lk serve the existing
// /operator and /admin route trees under the hood — the URL bar shows the
// clean subdomain path (e.g. operator.busconnect.lk/trips/1), Next.js
// internally rewrites to /operator/trips/1. busconnect.lk/www keep serving
// the passenger app exactly as before; the original /operator and /admin
// paths on the main domain also keep working unchanged.
const SUBDOMAIN_PREFIX: Record<string, string> = {
  operator: "/operator",
  admin: "/admin",
};

function detectPreferred(request: NextRequest): Locale {
  const cookie = request.cookies.get("NEXT_LOCALE")?.value;
  if (cookie && isLocale(cookie)) return cookie;
  const al = request.headers.get("accept-language") ?? "";
  if (/(^|,)\s*si\b/i.test(al)) return "si";
  if (/(^|,)\s*ta\b/i.test(al)) return "ta";
  return defaultLocale;
}

function resolveLocale(request: NextRequest): { locale: Locale; redirectTo?: string } {
  const { pathname, search } = request.nextUrl;
  const seg = pathname.split("/")[1] ?? "";

  // Already locale-prefixed → honour it, no redirect.
  if (isLocale(seg)) return { locale: seg };

  const preferred = detectPreferred(request);
  const isLocalizable = pathname === "/" || LOCALIZED_SEGMENTS.has(seg);
  if (isLocalizable) {
    const target = pathname === "/" ? `/${preferred}` : `/${preferred}${pathname}`;
    return { locale: preferred, redirectTo: `${target}${search}` };
  }
  // Non-localized routes (operator/admin/auth/…): no redirect; locale reflects
  // the visitor's preference only so <html lang> is sensible.
  return { locale: preferred };
}

/**
 * Three jobs on every request: (1) subdomain routing for the operator/admin
 * workspaces, (2) i18n locale routing for passenger pages, and (3)
 * refreshing the Supabase session cookie so sessions don't silently expire.
 *
 * This file (not a project-root proxy.ts) is the single source of truth.
 * An earlier setup split this across a root-level proxy.ts (the real logic)
 * plus this file as a supposedly-inert companion Next.js required to exist
 * for middleware discovery with a src/ app directory — that split was
 * "verified empirically" against Next.js 16.2.10. Bumping to 16.4.6 flipped
 * which file's exported proxy() actually runs: this one (the simple,
 * pre-subdomain-routing placeholder) started executing instead of the root
 * one, silently dropping all locale/subdomain routing — every un-prefixed
 * request (starting with "/") fell through to Next's own router with no
 * matching page and 404'd. Consolidating to one file removes the ambiguity
 * regardless of which file Next's discovery prefers in any given version.
 */
export async function proxy(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  const subdomain = host.split(".")[0];
  const workspacePrefix = SUBDOMAIN_PREFIX[subdomain];
  const isWorkspaceSubdomain = !!workspacePrefix;

  // On a workspace subdomain, rewrite to the matching route tree first —
  // locale routing below doesn't apply there (operator/admin are English-only
  // dashboards, not under app/[lang]/), so only run it on the main domain.
  let rewriteUrl: URL | undefined;
  if (isWorkspaceSubdomain && !request.nextUrl.pathname.startsWith(workspacePrefix)) {
    rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `${workspacePrefix}${rewriteUrl.pathname === "/" ? "" : rewriteUrl.pathname}`;
  }

  let locale: Locale = defaultLocale;
  if (!isWorkspaceSubdomain) {
    const resolved = resolveLocale(request);
    if (resolved.redirectTo) {
      return NextResponse.redirect(new URL(resolved.redirectTo, request.url));
    }
    locale = resolved.locale;
  }

  const effectivePath = rewriteUrl?.pathname ?? request.nextUrl.pathname;

  // Carry the resolved locale + effective (post-rewrite) path to the app.
  // The path matters because a rewrite is invisible to the browser — on a
  // workspace subdomain the address bar still shows "/login", not
  // "/operator/login", so any client component using usePathname() (e.g.
  // ConditionalHeader) would guess wrong; reading this header server-side
  // instead gets it right.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-locale", locale);
  requestHeaders.set("x-effective-path", effectivePath);

  function freshResponse() {
    return rewriteUrl
      ? NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } })
      : NextResponse.next({ request: { headers: requestHeaders } });
  }

  let response = freshResponse();

  // Session refresh + auth-gating is best-effort: if anything in this block
  // throws for any reason — bad env var, transient network failure, an Edge
  // Runtime incompatibility — core routing (the locale redirect and
  // subdomain rewrite already computed above) must still go out, rather
  // than the whole proxy invocation failing and Vercel's edge surfacing
  // that as a blanket 404 on every request site-wide.
  try {
    const cookieAdapter: CookieAdapter = {
      get(name) {
        return request.cookies.get(name)?.value;
      },
      set(name, value, maxAgeSeconds) {
        request.cookies.set(name, value);
        response = freshResponse();
        response.cookies.set(name, value, { maxAge: maxAgeSeconds, path: "/", domain: COOKIE_DOMAIN, sameSite: "lax" });
      },
      remove(name) {
        request.cookies.set(name, "");
        response = freshResponse();
        response.cookies.set(name, "", { maxAge: 0, path: "/", domain: COOKIE_DOMAIN });
      },
    };
    const supabase = createAuthClient(cookieAdapter);

    // getSession() transparently refreshes an expired access token.
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user ?? null;

    // Each workspace gets its own dedicated login page (/operator/login,
    // /admin/login) rather than bouncing to the passenger domain's /login —
    // reachable at e.g. operator.busconnect.lk/login via the same subdomain
    // rewrite as everything else on that workspace.
    const isOperatorLogin = effectivePath === "/operator/login";
    const isOperatorApply = effectivePath === "/operator/apply";
    const isAdminLogin = effectivePath === "/admin/login";
    const isAuthRoute = effectivePath.startsWith("/login") || isOperatorLogin || isAdminLogin;
    const isProtectedRoute =
      effectivePath.startsWith("/bookings") ||
      effectivePath.startsWith("/tickets") ||
      (effectivePath.startsWith("/operator") && !isOperatorLogin) ||
      (effectivePath.startsWith("/admin") && !isAdminLogin);

    if (!user && isProtectedRoute) {
      // Relative redirect — on a workspace subdomain this re-enters the
      // subdomain rewrite above on the next request, landing on that
      // workspace's own /login page automatically.
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", request.nextUrl.pathname);
      return NextResponse.redirect(url);
    }

    // Phone+password is the same login as the passenger app (shared via
    // COOKIE_DOMAIN across subdomains), so being authenticated here proves
    // nothing about operator/admin membership on its own — a passenger
    // already signed in on busconnect.lk who navigates straight to
    // operator.busconnect.lk/fleet would otherwise sail through this check
    // without ever touching /operator/login's own membership check (it's a
    // client-side check on that one page; this is the same rule enforced
    // for every request, including a session that arrived already signed
    // in). operator_users/admin_users' "own membership" RLS policy is what
    // makes this select work for the signed-in user's own row.
    //
    // Signs the session out before redirecting, not just redirecting while
    // still authenticated — otherwise landing on /operator/login with a
    // valid-but-unauthorized session immediately re-triggers the
    // `user && isAuthRoute` redirect-home rule below, straight back into
    // this same membership check: an infinite loop. The sign-out's cleared
    // cookies are applied via the same setAll callback above (it updates
    // `response`), so they're copied onto the actual redirect response
    // returned here rather than lost on a brand-new one.
    //
    // /operator/apply is explicitly exempt — a passenger applying to become
    // an operator has no operator_users row yet by definition, that's the
    // whole point of the page. Without this exemption every applicant got
    // signed out and bounced to /operator/login before ever seeing the form.
    if (user && effectivePath.startsWith("/operator") && !isOperatorLogin && !isOperatorApply) {
      const { isOperator } = await fetchIsOperatorOrAdmin(session!.access_token);
      if (!isOperator) {
        await supabase.auth.signOut();
        const url = request.nextUrl.clone();
        url.pathname = "/operator/login";
        const redirect = NextResponse.redirect(url);
        response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
        return redirect;
      }
    }
    if (user && effectivePath.startsWith("/admin") && !isAdminLogin) {
      const { isAdmin } = await fetchIsOperatorOrAdmin(session!.access_token);
      if (!isAdmin) {
        await supabase.auth.signOut();
        const url = request.nextUrl.clone();
        url.pathname = "/admin/login";
        const redirect = NextResponse.redirect(url);
        response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
        return redirect;
      }
    }

    if (user && isAuthRoute) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url);
    }
  } catch (error) {
    console.error("proxy: session refresh/auth-gating failed, falling back to unauthenticated routing —", error);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
