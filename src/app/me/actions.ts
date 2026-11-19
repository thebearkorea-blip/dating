"use server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/auth/index";
import { getDb } from "@/db/client";
import { deleteMemoryCore } from "@/engine/app-core";

export async function deleteMemory(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("unauthorized");
  await deleteMemoryCore(getDb(), user.id, String(formData.get("id") ?? ""));
  revalidatePath("/me");
}
