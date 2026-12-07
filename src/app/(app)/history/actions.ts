"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

/**
 * Spoiler protection: record (or undo) that the signed-in user has watched a
 * race and wants to see its results. Stored per user, so it follows them
 * across devices.
 */
export async function setRaceRevealed(
  raceWeekendId: string,
  revealed: boolean
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not signed in." };

  const { error } = revealed
    ? await supabase
        .from("race_reveals")
        .upsert(
          { user_id: user.id, race_weekend_id: raceWeekendId },
          { onConflict: "user_id,race_weekend_id", ignoreDuplicates: true }
        )
    : await supabase
        .from("race_reveals")
        .delete()
        .eq("user_id", user.id)
        .eq("race_weekend_id", raceWeekendId);

  if (error) return { error: error.message };
  revalidatePath(`/history/${raceWeekendId}`);
  revalidatePath("/history");
  revalidatePath("/");
  return {};
}
