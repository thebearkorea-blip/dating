"use server";
import { devOnlyEnabled } from "@/dev-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/auth/index";
import { getDb } from "@/db/client";
import { completeOnboardingCore } from "@/engine/app-core";
import { recordEvent } from "@/engine/events";
import { CAMPAIGN_CODE_RE, CAMPAIGN_COOKIE } from "./campaign-cookie";
import { INVITE_COOKIE } from "./invite-cookie";

export async function completeOnboarding(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect(devOnlyEnabled() ? "/dev-login" : "/sign-in");

  const jar = await cookies();
  const token = jar.get(INVITE_COOKIE)?.value;
  const { result, consumedInvite } = await completeOnboardingCore(
    getDb(),
    user,
    {
      displayName: formData.get("displayName"),
      city: formData.get("city"),
      tz: formData.get("tz"),
      birthYear: formData.get("birthYear"),
      aiNotice: formData.get("aiNotice") === "on",
      terms: formData.get("terms") === "on",
    },
    { inviteToken: token },
  );
  if (result === "invalid") redirect("/onboarding?error=invalid");
  if (result === "underage") redirect("/onboarding?error=underage");
  if (result === "preparing") redirect("/onboarding/preparing");
  if (result === "no_content") redirect("/onboarding?error=no_content");
  if (consumedInvite) jar.delete(INVITE_COOKIE);
  const campaign = jar.get(CAMPAIGN_COOKIE)?.value;
  if (campaign) {
    if (CAMPAIGN_CODE_RE.test(campaign)) await recordEvent(getDb(), user.id, "campaign_signup", { once: "ever", meta: { code: campaign } });
    jar.delete(CAMPAIGN_COOKIE);
  }
  redirect("/chat");
}
