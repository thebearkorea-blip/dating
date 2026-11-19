import { and, eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/auth/index";
import { getDb } from "@/db/client";
import { relationships } from "@/db/schema/index";
import { devOnlyEnabled } from "@/dev-only";
import { recordEvent } from "@/engine/events";
import { getCharacterId } from "@/product";
import { CAMPAIGN_CODE_RE, CAMPAIGN_COOKIE } from "../../onboarding/campaign-cookie";

// SNS 영상·게시물별 공용 링크. 소개 페이지 없이 바로 가입/채팅으로 보낸다. 이동 경로는 고정 내부 경로만.
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!CAMPAIGN_CODE_RE.test(code)) return new NextResponse("Not Found", { status: 404 });

  const user = await getCurrentUser();
  const db = getDb();
  await recordEvent(db, user?.id ?? null, "campaign_open", { meta: { code } });

  let path = devOnlyEnabled() ? "/dev-login" : "/sign-up";
  if (user) {
    const [rel] = await db
      .select({ id: relationships.id })
      .from(relationships)
      .where(and(eq(relationships.userId, user.id), eq(relationships.characterId, getCharacterId())))
      .limit(1);
    path = rel ? "/chat" : "/onboarding";
  }
  // 마지막 클릭이 이긴다(덮어쓴다).
  (await cookies()).set(CAMPAIGN_COOKIE, code, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return NextResponse.redirect(new URL(path, req.url));
}
