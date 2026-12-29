"use server";

import { revalidatePath, updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireActionAccess } from "@/lib/auth";
import { saveSiteSetting } from "@/lib/site-settings";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";

export type WhatsAppSettingsState = {
  error?: string;
  success?: string;
  number?: string;
};

export async function updateWhatsAppSettings(
  _prev: WhatsAppSettingsState,
  formData: FormData
): Promise<WhatsAppSettingsState> {
  // Admins only: this number receives customer orders, so nobody else may
  // redirect them.
  await requireActionAccess("ADMIN");

  const raw = String(formData.get("whatsappNumber") ?? "").trim();
  let number = "";

  if (raw) {
    const normalized = normalizeWhatsAppNumber(raw);
    if (!normalized) {
      return {
        error:
          "That doesn't look like a valid number. Use a format like 0700 796 794 or +256 700 796 794.",
        number: raw,
      };
    }
    number = normalized;
  }

  try {
    await saveSiteSetting("whatsappNumber", number);
  } catch (error) {
    console.error("Saving WhatsApp setting failed:", error);
    return { error: "Could not save. Please try again.", number: raw };
  }

  // The number is rendered on every public page.
  updateTag(CACHE_TAGS.settings);
  revalidatePath("/", "layout");

  return {
    success: number
      ? "WhatsApp number saved. Buttons are now live on the website."
      : "WhatsApp number removed. WhatsApp buttons are hidden on the website.",
    number,
  };
}
