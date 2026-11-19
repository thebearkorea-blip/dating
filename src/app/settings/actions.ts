"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser, signOut } from "@/auth/index";
import { getDb } from "@/db/client";
import { getBillingProvider } from "@/billing/index";
import { deleteAccountCore, saveProfileCore, saveSettingsCore } from "@/engine/app-core";
import { deleteAllConversations as wipeConversations } from "@/engine/data-deletion";
import { pushSubscriptions } from "@/db/schema/index";

export async function saveSettings(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  await saveSettingsCore(getDb(), user.id, { start: String(formData.get("start") ?? ""), end: String(formData.get("end") ?? ""), max: Number(formData.get("pushMax")) });
  revalidatePath("/settings");
}

export async function saveProfile(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  await saveProfileCore(getDb(), user, { name: formData.get("displayName"), city: formData.get("city"), tz: formData.get("tz") });
  revalidatePath("/settings");
}

export async function savePushSubscription(sub: { endpoint: string; keys: { p256dh: string; auth: string } }): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user || !sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false };
  await getDb()
    .insert(pushSubscriptions)
    .values({ userId: user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth })
    .onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: { userId: user.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
  return { ok: true };
}

export async function removePushSubscription(endpoint: string): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  await getDb().delete(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, user.id)));
  return { ok: true };
}

export async function startCheckout(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  const { url } = await getBillingProvider(getDb()).createCheckout(user.id);
  redirect(url);
}

export async function cancelSubscription(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  await getBillingProvider(getDb()).cancel(user.id);
  revalidatePath("/settings");
}

export async function deleteAllConversations(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  await wipeConversations(getDb(), user.id);
  revalidatePath("/chat");
  revalidatePath("/me");
  revalidatePath("/settings");
}

export async function deleteAccount(): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  // 구독을 먼저 끊는다. 실패하면 삭제를 중단한다(과금이 계속되는 쪽이 더 나쁨).
  if ((await deleteAccountCore(getDb(), user)) === "billing_failed") redirect("/settings?error=billing");
  await signOut();
  redirect("/");
}
