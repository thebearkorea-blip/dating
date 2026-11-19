// 앱용 REST 공통. 인증은 getCurrentUser()(Clerk 세션 — Authorization: Bearer 토큰도 Clerk 미들웨어가 읽는다. 개발 환경은 dev_session 쿠키도 된다).
// 모든 경로가 이 파일의 appAuth를 거친다: 401(미인증) → 403 underage(가입된 사용자가 18+가 아님) → (필요하면) 409 onboarding_required.
import { getCurrentUser, type CurrentUser } from "@/auth/index";
import { getDb } from "@/db/client";
import { isUnderageUser } from "@/engine/app-core";
import { findOwnedRelationship } from "@/engine/chat-view";

export const dynamic = "force-dynamic";

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
export const fail = (error: string, status: number): Response => json({ error }, status);

export async function appAuth(opts: { needRel?: boolean } = {}): Promise<{ user: CurrentUser } | { res: Response }> {
  const user = await getCurrentUser();
  if (!user) return { res: fail("unauthorized", 401) };
  if (isUnderageUser(user)) return { res: fail("underage", 403) };
  if (opts.needRel && !(await findOwnedRelationship(getDb(), user.id))) return { res: fail("onboarding_required", 409) };
  return { user };
}

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b: unknown = await req.json();
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
