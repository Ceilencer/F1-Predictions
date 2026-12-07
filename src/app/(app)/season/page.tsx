import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { computeSeasonSummary, isSeasonOver, latestSeason } from "@/lib/season";
import SeasonView from "./SeasonView";

// ── page ─────────────────────────────────────────────────────────────────────

export default async function SeasonPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profiles }, { data: races }, { data: scores }, { data: predictions }] = await Promise.all([
    supabase.from("profiles").select("*"),
    supabase.from("race_weekends").select("*"),
    supabase.from("scores").select("*"),
    supabase.from("predictions").select("user_id, race_weekend_id"),
  ]);

  const season = latestSeason(races ?? []);
  if (season === null) redirect("/");

  const over = isSeasonOver(races ?? [], season);
  const summary = computeSeasonSummary({
    season,
    profiles: profiles ?? [],
    races: races ?? [],
    scores: scores ?? [],
    predictions: predictions ?? [],
  });

  return <SeasonView summary={summary} over={over} userId={user.id} />;
}
